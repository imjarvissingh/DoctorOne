/** The steps between a correct password and a fully signed-in account. */
import { Body, Controller, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CodeSchema, SecondFactorSchema } from '@doctorone/contracts';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import {
  AllowBeforeSecondFactor,
  AllowUnverified,
  AuthGuard,
  CurrentActor,
  Roles,
  type SignedIn,
} from '../common/auth';
import { hashRecoveryCode, newRecoveryCodes } from '../common/codes';
import { ApiException } from '../common/errors';
import { open, seal } from '../common/seal';
import { base32, matchStep, newSecret, otpauthUri } from '../common/totp';
import { Zod, ZodDoc } from '../common/validation';
import { CONFIG, type Config } from '../config';
import { Database } from '../db/database';
import { EmailCodes } from './email-codes';

interface Factor {
  secret: Buffer;
  confirmed: boolean;
  last_step: string;
  locked: boolean;
}

type Outcome<T> = { ok: true; value: T } | { ok: false; error: 'CODE_INVALID' | 'RATE_LIMITED' };

@Controller('auth')
@UseGuards(AuthGuard)
@Throttle({ default: { limit: 10, ttl: 60_000 } })
export class SignInController {
  constructor(
    private readonly db: Database,
    private readonly codes: EmailCodes,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Post('email/code')
  @HttpCode(204)
  @AllowUnverified()
  async resend(@CurrentActor() actor: SignedIn) {
    if (actor.emailVerified || actor.role === 'reviewer') return;
    if (!(await this.codes.send(actor, actor.email, 'verify_email'))) {
      throw new ApiException('RATE_LIMITED');
    }
  }

  @Post('email/verify')
  @HttpCode(204)
  @AllowUnverified()
  @ZodDoc(CodeSchema)
  async verifyEmail(
    @CurrentActor() actor: SignedIn,
    @Body(new Zod(CodeSchema)) body: z.output<typeof CodeSchema>,
  ) {
    if (actor.emailVerified) return;
    if (!(await this.codes.use(actor, 'verify_email', body.code))) {
      throw new ApiException('CODE_INVALID');
    }
  }

  /** Setting up an authenticator takes the password and a code from the reviewer's inbox. */
  @Post('second-factor/email-code')
  @HttpCode(204)
  @Roles('reviewer')
  @AllowBeforeSecondFactor()
  async setUpCode(@CurrentActor() actor: SignedIn) {
    if (actor.secondFactorEnrolled) throw new ApiException('CONFLICT');
    if (!(await this.codes.send(actor, actor.email, 'set_up_second_factor'))) {
      throw new ApiException('RATE_LIMITED');
    }
  }

  @Post('second-factor/setup')
  @HttpCode(200)
  @Roles('reviewer')
  @AllowBeforeSecondFactor()
  @ZodDoc(CodeSchema)
  async setUp(
    @CurrentActor() actor: SignedIn,
    @Body(new Zod(CodeSchema)) body: z.output<typeof CodeSchema>,
  ) {
    if (actor.secondFactorEnrolled) throw new ApiException('CONFLICT');
    if (!(await this.codes.use(actor, 'set_up_second_factor', body.code))) {
      throw new ApiException('CODE_INVALID');
    }
    const secret = newSecret();
    const sealed = seal(this.config.mfaKey, secret, actor.accountId);
    const saved = await this.db.tx(
      async (db) =>
        (await db.query('select identity.start_second_factor($1) as ok', [sealed])).rows[0].ok,
      { actor },
    );
    if (!saved) throw new ApiException('CONFLICT');
    return { secret: base32(secret), uri: otpauthUri(secret, actor.email) };
  }

  /**
   * Runs `check` with the factor row locked. The transaction commits whether or not the check
   * passed, so failed tries are counted.
   */
  private async attempt<T>(
    actor: SignedIn,
    check: (db: PoolClient, factor: Factor) => Promise<T | null>,
  ): Promise<T> {
    const outcome = await this.db.tx(
      async (db): Promise<Outcome<T>> => {
        const factor = (await db.query('select * from identity.lock_second_factor()')).rows[0] as
          Factor | undefined;
        if (!factor) return { ok: false, error: 'CODE_INVALID' };
        if (factor.locked) return { ok: false, error: 'RATE_LIMITED' };
        const value = await check(db, factor);
        if (value !== null) return { ok: true, value };
        await db.query('select identity.fail_second_factor()');
        return { ok: false, error: 'CODE_INVALID' };
      },
      { actor },
    );
    if (!outcome.ok) throw new ApiException(outcome.error);
    return outcome.value;
  }

  private step(actor: SignedIn, factor: Factor, code: string): number | null {
    const secret = open(this.config.mfaKey, factor.secret, actor.accountId);
    return matchStep(secret, code, Number(factor.last_step));
  }

  @Post('second-factor/confirm')
  @HttpCode(200)
  @Roles('reviewer')
  @AllowBeforeSecondFactor()
  @ZodDoc(CodeSchema)
  async confirm(
    @CurrentActor() actor: SignedIn,
    @Body(new Zod(CodeSchema)) body: z.output<typeof CodeSchema>,
  ) {
    const recoveryCodes = newRecoveryCodes();
    return this.attempt(actor, async (db, factor) => {
      if (factor.confirmed) return null;
      const step = this.step(actor, factor, body.code);
      if (step === null) return null;
      const done = await db.query('select identity.confirm_second_factor($1, $2, $3) as ok', [
        actor.tokenHash,
        step,
        recoveryCodes.map(hashRecoveryCode),
      ]);
      return done.rows[0].ok ? { recoveryCodes } : null;
    });
  }

  @Post('second-factor/verify')
  @HttpCode(204)
  @Roles('reviewer')
  @AllowBeforeSecondFactor()
  @ZodDoc(SecondFactorSchema)
  async verify(
    @CurrentActor() actor: SignedIn,
    @Body(new Zod(SecondFactorSchema)) body: z.output<typeof SecondFactorSchema>,
  ) {
    await this.attempt(actor, async (db, factor) => {
      if (!factor.confirmed) return null;
      if ('recoveryCode' in body) {
        const used = await db.query('select identity.use_recovery_code($1, $2) as ok', [
          actor.tokenHash,
          hashRecoveryCode(body.recoveryCode),
        ]);
        return used.rows[0].ok ? true : null;
      }
      const step = this.step(actor, factor, body.code);
      if (step === null) return null;
      const passed = await db.query('select identity.pass_second_factor($1, $2) as ok', [
        actor.tokenHash,
        step,
      ]);
      return passed.rows[0].ok ? true : null;
    });
  }
}
