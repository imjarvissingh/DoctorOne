import { Inject, Injectable } from '@nestjs/common';
import { hashEmailCode, newEmailCode } from '../common/codes';
import { Database, type Actor } from '../db/database';
import { MAILER, type Mailer } from '../mail/mailer';
import { codeMail } from '../mail/messages';

export type CodePurpose = 'verify_email' | 'set_up_second_factor';

@Injectable()
export class EmailCodes {
  constructor(
    private readonly db: Database,
    @Inject(MAILER) private readonly mailer: Mailer,
  ) {}

  /**
   * Sends a new code. False when one went out too recently. A delivery failure is logged without
   * the address or code; the person can ask again after a minute.
   */
  async send(actor: Actor, email: string, purpose: CodePurpose): Promise<boolean> {
    const code = newEmailCode();
    const issued = await this.db.tx(
      async (db) =>
        (
          await db.query('select identity.issue_email_code($1, $2) as ok', [
            purpose,
            hashEmailCode(actor.accountId, purpose, code),
          ])
        ).rows[0].ok as boolean,
      { actor },
    );
    if (!issued) return false;
    try {
      await this.mailer.send(codeMail(email, purpose, code));
    } catch (error) {
      console.error(`mail send failed: ${(error as Error).name}`);
    }
    return true;
  }

  /** Uses a code up. The try is committed either way. */
  use(actor: Actor, purpose: CodePurpose, code: string): Promise<boolean> {
    return this.db.tx(
      async (db) =>
        (
          await db.query('select identity.use_email_code($1, $2) as ok', [
            purpose,
            hashEmailCode(actor.accountId, purpose, code),
          ])
        ).rows[0].ok as boolean,
      { actor },
    );
  }
}
