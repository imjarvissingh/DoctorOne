import { randomUUID } from 'node:crypto';
import { Body, Controller, HttpCode, Inject, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  LoginSchema,
  SignupSchema,
  type Role,
  type SecondFactorState,
  type Session,
} from '@doctorone/contracts';
import type { Request } from 'express';
import type { z } from 'zod';
import { Attempts } from '../common/attempts';
import {
  bearer,
  hashPassword,
  hashToken,
  newToken,
  secondFactorState,
  verifyPassword,
  type SessionRow,
} from '../common/auth';
import { ApiException } from '../common/errors';
import { Zod, ZodDoc } from '../common/validation';
import { CONFIG, type Config } from '../config';
import { Database } from '../db/database';
import { EmailCodes } from './email-codes';
import type { PoolClient } from 'pg';

const SESSION_DAYS = 30;
// Compared against when no account exists, so both cases take the same time.
const DUMMY_HASH = hashPassword(newToken());

interface Account {
  accountId: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  secondFactor: SecondFactorState;
}

@Controller('auth')
@Throttle({ default: { limit: 10, ttl: 60_000 } })
export class AuthController {
  private readonly attempts = new Attempts();

  constructor(
    private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
    private readonly codes: EmailCodes,
  ) {}

  private async open(
    db: PoolClient,
    account: Account,
    family: string = randomUUID(),
    secondFactorAt: Date | null = null,
  ): Promise<Session> {
    const token = newToken();
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
    await db.query('select identity.create_session($1, $2, $3, $4, $5, $6)', [
      randomUUID(),
      account.accountId,
      family,
      hashToken(token),
      expiresAt,
      secondFactorAt,
    ]);
    return { ...account, token, expiresAt: expiresAt.toISOString() };
  }

  @Post('signup')
  @ZodDoc(SignupSchema)
  async signup(@Body(new Zod(SignupSchema)) body: z.output<typeof SignupSchema>) {
    const id = randomUUID();
    const hash = await hashPassword(body.password);
    const session = await this.db.tx(async (db) => {
      const created = await db.query('select identity.create_account($1, $2, $3, $4) as ok', [
        id,
        body.email,
        hash,
        body.role,
      ]);
      if (!created.rows[0].ok) throw new ApiException('SIGNUP_FAILED');
      return this.open(db, {
        accountId: id,
        email: body.email,
        role: body.role,
        emailVerified: false,
        secondFactor: 'not_required',
      });
    });
    await this.codes.send({ accountId: id, role: body.role }, body.email, 'verify_email');
    return session;
  }

  @Post('login')
  @HttpCode(200)
  @ZodDoc(LoginSchema)
  async login(@Body(new Zod(LoginSchema)) body: z.output<typeof LoginSchema>) {
    // Counted before the password check, so parallel guesses cannot slip through.
    if (this.config.rateLimit && !this.attempts.take(body.email)) {
      throw new ApiException('RATE_LIMITED');
    }
    const found = await this.db.tx(
      async (db) => (await db.query('select * from identity.find_login($1)', [body.email])).rows[0],
    );
    const ok = await verifyPassword(body.password, found?.password_hash ?? (await DUMMY_HASH));
    if (!found || !ok) throw new ApiException('UNAUTHENTICATED');
    this.attempts.clear(body.email);
    return this.db.tx((db) =>
      this.open(db, {
        accountId: found.id,
        email: body.email,
        role: found.role,
        emailVerified: found.email_verified,
        secondFactor: secondFactorState(found.role, found.second_factor_enrolled, false),
      }),
    );
  }

  /** Rotates the token. Presenting an already rotated token ends every session in its family. */
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() request: Request) {
    const token = bearer(request);
    if (!token) throw new ApiException('UNAUTHENTICATED');
    const hash = hashToken(token);
    const session = await this.db.tx(async (db) => {
      const row = (await db.query('select * from identity.resolve_session($1)', [hash])).rows[0] as
        SessionRow | undefined;
      if (!row) return null;
      const rotated =
        row.usable && (await db.query('select identity.revoke_token($1) as ok', [hash])).rows[0].ok;
      if (!rotated) {
        if (row.revoked || row.usable) {
          await db.query('select identity.revoke_family($1)', [row.family_id]);
        }
        return null;
      }
      return this.open(
        db,
        {
          accountId: row.account_id,
          email: row.email,
          role: row.role,
          emailVerified: row.email_verified,
          secondFactor: secondFactorState(
            row.role,
            row.second_factor_enrolled,
            row.second_factor_passed,
          ),
        },
        row.family_id,
        row.second_factor_at,
      );
    });
    // Thrown after commit so the family revocation is kept.
    if (!session) throw new ApiException('UNAUTHENTICATED');
    return session;
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request) {
    const token = bearer(request);
    if (token) {
      await this.db.tx((db) => db.query('select identity.revoke_token($1)', [hashToken(token)]));
    }
  }
}
