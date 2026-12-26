import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Claim, ClaimRequestSchema } from '@doctorone/contracts';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import type { SignedIn } from '../common/auth';
import { ApiException } from '../common/errors';
import { Database } from '../db/database';

export type ClaimInput = z.output<typeof ClaimRequestSchema>;
const MAX_PENDING = 10;

export async function listClaims(
  db: PoolClient,
  where: string,
  params: unknown[],
): Promise<Claim[]> {
  const result = await db.query(
    `select c.id, c.kind, c.status, c.provider_id, c.created_at, c.payload,
       (select p.name_en from directory.provider p where p.id = c.provider_id) as listing_name,
       coalesce((select json_agg(json_build_object('id', d.id, 'mediaType', d.media_type,
           'sizeBytes', d.size_bytes) order by d.created_at)
         from verification.document d where d.claim_id = c.id), '[]') as documents
     from verification.claim c where ${where} order by c.created_at limit 100`,
    params,
  );
  return result.rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    status: r.status,
    providerId: r.provider_id,
    createdAt: r.created_at.toISOString(),
    // A claim carries no details of its own: show which listing is being asked for.
    details: r.kind === 'claim' ? { listingName: r.listing_name } : r.payload,
    documents: r.documents,
  }));
}

@Injectable()
export class ClaimsService {
  constructor(private readonly db: Database) {}

  mine(actor: SignedIn) {
    return this.db.tx((db) => listClaims(db, 'c.account_id = $1', [actor.accountId]), { actor });
  }

  /** Nothing changes in the public directory until a reviewer approves the request. */
  async submit(actor: SignedIn, input: ClaimInput) {
    const id = randomUUID();
    await this.db.tx(
      async (db) => {
        // One submission at a time per account, so the limit below holds.
        await db.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [actor.accountId]);
        const pending = await db.query(
          `select count(*)::int as n from verification.claim
           where account_id = $1 and status = 'pending'`,
          [actor.accountId],
        );
        if (pending.rows[0].n >= MAX_PENDING) throw new ApiException('CONFLICT');

        const { kind, ...rest } = input;
        const providerId = 'providerId' in input ? input.providerId : null;
        let payload: Record<string, unknown> = {};
        if (kind !== 'claim') {
          await this.checkCodes(db, 'specialty', input.specialties);
          await this.checkCodes(db, 'treatment', input.treatments);
          const { providerId: _providerId, ...details } = rest as Record<string, unknown>;
          payload = details;
        } else {
          const open = await db.query(
            `select 1 from directory.provider p
             where p.id = $1 and not verification.has_owner(p.id)`,
            [providerId],
          );
          if (!open.rowCount) throw new ApiException('NOT_FOUND');
        }
        await db.query(
          `insert into verification.claim (id, account_id, kind, provider_id, payload)
           values ($1, $2, $3, $4, $5)`,
          [id, actor.accountId, kind, providerId, JSON.stringify(payload)],
        );
      },
      { actor },
    );
    return { id };
  }

  private async checkCodes(db: PoolClient, table: 'specialty' | 'treatment', codes: string[]) {
    const unique = [...new Set(codes)];
    const found = await db.query(
      `select count(*)::int as n from directory.${table} where code = any($1)`,
      [unique],
    );
    if (found.rows[0].n !== codes.length) throw new ApiException('VALIDATION_FAILED');
  }
}
