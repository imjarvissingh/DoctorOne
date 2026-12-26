import { Controller, Delete, Get, HttpCode, UseGuards } from '@nestjs/common';
import {
  AllowBeforeSecondFactor,
  AllowUnverified,
  AuthGuard,
  CurrentActor,
  secondFactorState,
  type SignedIn,
} from '../common/auth';
import { Database } from '../db/database';

@Controller('account')
@UseGuards(AuthGuard)
export class AccountController {
  constructor(private readonly db: Database) {}

  @Get()
  @AllowUnverified()
  @AllowBeforeSecondFactor()
  me(@CurrentActor() actor: SignedIn) {
    return {
      accountId: actor.accountId,
      email: actor.email,
      role: actor.role,
      emailVerified: actor.emailVerified,
      secondFactor: secondFactorState(
        actor.role,
        actor.secondFactorEnrolled,
        actor.secondFactor === true,
      ),
    };
  }

  /** Everything held about the signed-in person. Credential files are listed, not included. */
  // An unverified account can still take its data away or erase itself.
  @Get('export')
  @AllowUnverified()
  export(@CurrentActor() actor: SignedIn) {
    return this.db.tx(
      async (db) => {
        const rows = async (sql: string) => (await db.query(sql, [actor.accountId])).rows;
        return {
          account: (
            await rows(`select id, email, role, created_at, email_verified_at from identity.account
               where id = $1`)
          )[0],
          consent: await rows('select * from history.consent where account_id = $1'),
          history: await rows('select * from history.session where account_id = $1'),
          delegations: await rows(
            'select * from history.delegation where subject_id = $1 or delegate_id = $1',
          ),
          listingRequests: await rows(
            `select id, kind, status, payload, created_at from verification.claim
             where account_id = $1`,
          ),
          documents: await rows(
            `select d.claim_id, d.media_type, d.size_bytes, d.created_at
             from verification.document d join verification.claim c on c.id = d.claim_id
             where c.account_id = $1`,
          ),
          listings: await rows(
            'select provider_id from verification.provider_owner where account_id = $1',
          ),
        };
      },
      { actor },
    );
  }

  /** Erases the account and keeps only a tombstone ID for restored backups. */
  @Delete()
  @HttpCode(204)
  @AllowUnverified()
  async erase(@CurrentActor() actor: SignedIn) {
    await this.db.tx((db) => db.query('select identity.erase_self()'), { actor });
  }
}
