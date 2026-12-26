import { randomUUID } from 'node:crypto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ConsentSchema, DelegationRequestSchema } from '@doctorone/contracts';
import { z } from 'zod';
import { AuthGuard, CurrentActor, type SignedIn } from '../common/auth';
import { ApiException } from '../common/errors';
import { Uuid, Zod, ZodDoc } from '../common/validation';
import { Database } from '../db/database';

@Controller()
@UseGuards(AuthGuard)
export class HistoryController {
  constructor(private readonly db: Database) {}

  @Post('history/consent')
  @HttpCode(204)
  @ZodDoc(ConsentSchema)
  async consent(
    @CurrentActor() actor: SignedIn,
    @Body(new Zod(ConsentSchema)) body: z.output<typeof ConsentSchema>,
  ) {
    await this.db.tx(
      async (db) => {
        if (body.optIn) {
          await db.query(
            `insert into history.consent (account_id) values ($1)
             on conflict (account_id) do update set granted_at = now(), withdrawn_at = null`,
            [actor.accountId],
          );
        } else {
          // Withdrawal also deletes what was saved.
          await db.query(
            'update history.consent set withdrawn_at = now() where account_id = $1',
            [actor.accountId],
          );
          await db.query('delete from history.session where account_id = $1', [actor.accountId]);
        }
      },
      { actor },
    );
  }

  @Get('history/sessions')
  sessions(@CurrentActor() actor: SignedIn, @Query('subjectId') subject?: string) {
    const subjectId = subject ? Uuid.transform(subject) : actor.accountId;
    return this.db.tx(
      async (db) => {
        const own = subjectId === actor.accountId;
        if (!own) {
          const lock = await db.query('select history.lock_delegation($1) as ok', [subjectId]);
          if (!lock.rows[0].ok) throw new ApiException('FORBIDDEN');
        }
        const consent = own
          ? (
              await db.query(
                'select 1 from history.consent where account_id = $1 and withdrawn_at is null',
                [subjectId],
              )
            ).rowCount === 1
          : true;
        const items = await db.query(
          `select id, kind, created_at from history.session where account_id = $1
           order by created_at desc limit 100`,
          [subjectId],
        );
        return {
          consent,
          items: items.rows.map((r) => ({
            id: r.id,
            kind: r.kind,
            createdAt: r.created_at.toISOString(),
          })),
        };
      },
      { actor },
    );
  }

  @Get('delegations')
  delegations(@CurrentActor() actor: SignedIn) {
    return this.db.tx(
      async (db) => {
        const result = await db.query(
          'select * from history.delegation order by created_at desc limit 100',
        );
        return result.rows.map((d) => {
          const given = d.subject_id === actor.accountId;
          return {
            id: d.id,
            direction: given ? 'given' : 'received',
            subjectId: d.subject_id,
            otherEmail: given ? d.delegate_email : d.subject_email,
            purpose: d.purpose,
            legalBasis: d.legal_basis,
            expiresAt: d.expires_at.toISOString(),
            revokedAt: d.revoked_at?.toISOString() ?? null,
          };
        });
      },
      { actor },
    );
  }

  @Post('delegations')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ZodDoc(DelegationRequestSchema)
  async delegate(
    @CurrentActor() actor: SignedIn,
    @Body(new Zod(DelegationRequestSchema)) body: z.output<typeof DelegationRequestSchema>,
  ) {
    const id = randomUUID();
    await this.db.tx(
      async (db) => {
        const found = await db.query('select identity.find_delegate($1) as id', [
          body.delegateEmail,
        ]);
        if (!found.rows[0].id) throw new ApiException('CONFLICT');
        await db.query(
          `insert into history.delegation (id, subject_id, delegate_id, subject_email,
             delegate_email, scope, purpose, legal_basis, expires_at)
           values ($1, $2, $3, $4, $5, 'history:read', $6, $7, now() + make_interval(days => $8))`,
          [
            id,
            actor.accountId,
            found.rows[0].id,
            actor.email,
            body.delegateEmail,
            body.purpose,
            body.legalBasis,
            body.days,
          ],
        );
      },
      { actor },
    );
    return { id };
  }

  @Delete('delegations/:id')
  @HttpCode(204)
  async revoke(@CurrentActor() actor: SignedIn, @Param('id', Uuid) id: string) {
    const revoked = await this.db.tx(
      async (db) =>
        (
          await db.query(
            `update history.delegation set revoked_at = now()
             where id = $1 and revoked_at is null`,
            [id],
          )
        ).rowCount,
      { actor },
    );
    if (!revoked) throw new ApiException('NOT_FOUND');
  }
}
