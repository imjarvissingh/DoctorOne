import { randomUUID } from 'node:crypto';
import { Body, Controller, HttpCode, Inject, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LoginSchema, SignupSchema, type Role, type Session } from '@doctorone/contracts';
import type { Request } from 'express';
import type { z } from 'zod';
import { Attempts } from '../common/attempts';
import { bearer, hashPassword, hashToken, newToken, verifyPassword } from '../common/auth';
import { ApiException } from '../common/errors';
import { Zod, ZodDoc } from '../common/validation';
import { CONFIG, type Config } from '../config';
import { Database } from '../db/database';
import type { PoolClient } from 'pg';

const SESSION_DAYS = 30;
// Compared against when no account exists, so both cases take the same time.
const DUMMY_HASH = hashPassword(newToken());

interface Account {
  accountId: string;
  email: string;
  role: Role;
}

@Controller('auth')
@Throttle({ default: { limit: 10, ttl: 60_000 } })
export class AuthController {
  private readonly attempts = new Attempts();

  constructor(
    private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private async open(db: PoolClient, account: Account, family = randomUUID()): Promise<Session> {
    const token = newToken();
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
    await db.query('select identity.create_session($1, $2, $3, $4, $5)', [
      randomUUID(),
      account.accountId,
      family,
      hashToken(token),
      expiresAt,
    ]);
    return { ...account, token, expiresAt: expiresAt.toISOString() };
  }

  @Post('signup')
  @ZodDoc(SignupSchema)
  async signup(@Body(new Zod(SignupSchema)) body: z.output<typeof SignupSchema>) {
    const id = randomUUID();
    const hash = await hashPassword(body.password);
    return this.db.tx(async (db) => {
      const created = await db.query('select identity.create_account($1, $2, $3, $4) as ok', [
        id,
        body.email,
        hash,
        body.role,
      ]);
      if (!created.rows[0].ok) throw new ApiException('SIGNUP_FAILED');
      return this.open(db, { accountId: id, email: body.email, role: body.role });
    });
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
      this.open(db, { accountId: found.id, email: body.email, role: found.role }),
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
      const row = (await db.query('select * from identity.resolve_session($1)', [hash])).rows[0];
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
        { accountId: row.account_id, email: row.email, role: row.role },
        row.family_id,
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
