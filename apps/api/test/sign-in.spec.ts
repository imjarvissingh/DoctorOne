import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { matchStep, stepAt, totp } from '../src/common/totp';
import { loadConfig } from '../src/config';
import {
  APP_URL,
  auth,
  authenticatorCode,
  createReviewer,
  lastCode,
  outbox,
  owner,
  PASSWORD,
  resetDatabase,
  signUp,
  startApp,
} from './helpers';

let app: NestExpressApplication;
const server = () => app.getHttpServer();
type Who = { token: string };
const get = (path: string, who: Who) => request(server()).get(path).set(auth(who));
const post = (path: string, who: Who, body: object = {}) =>
  request(server()).post(path).set(auth(who)).send(body);
const logIn = async (email: string) =>
  (await request(server()).post('/v1/auth/login').send({ email, password: PASSWORD }).expect(200))
    .body as Who & { emailVerified: boolean; secondFactor: string };
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');
const later = (email: string) =>
  owner((db) =>
    db.query(
      `update identity.email_code c set sent_at = sent_at - interval '2 minutes'
       from identity.account a where a.id = c.account_id and a.email = $1`,
      [email],
    ),
  );

beforeAll(async () => {
  await resetDatabase();
  app = await startApp();
});
afterAll(() => app.close());

describe('authenticator codes', () => {
  // RFC 6238 appendix B, SHA-1, last six digits.
  const secret = Buffer.from('12345678901234567890');

  it('matches the published examples', () => {
    expect(totp(secret, stepAt(59_000))).toBe('287082');
    expect(totp(secret, stepAt(1_111_111_109_000))).toBe('081804');
    expect(totp(secret, stepAt(2_000_000_000_000))).toBe('279037');
  });

  it('allows one step of drift and never the same step twice', () => {
    const now = 1_111_111_109_000;
    const step = stepAt(now);
    expect(matchStep(secret, totp(secret, step - 1), 0, now)).toBe(step - 1);
    expect(matchStep(secret, totp(secret, step - 2), 0, now)).toBeNull();
    expect(matchStep(secret, totp(secret, step), step, now)).toBeNull();
  });
});

describe('email verification', () => {
  it('holds an account back until the emailed code is entered', async () => {
    const session = await signUp(app, 'patient', 'new@example.test', { verify: false });
    const me = await get('/v1/account', session).expect(200);
    expect(me.body).toMatchObject({ emailVerified: false, secondFactor: 'not_required' });
    const blocked = await get('/v1/history/sessions', session).expect(403);
    expect(blocked.body.code).toBe('EMAIL_UNVERIFIED');

    const code = lastCode('new@example.test');
    const refused = await post('/v1/auth/email/verify', session, { code: wrong(code) }).expect(400);
    expect(refused.body.code).toBe('CODE_INVALID');
    await post('/v1/auth/email/verify', session, { code }).expect(204);
    await get('/v1/history/sessions', session).expect(200);
    expect((await logIn('new@example.test')).emailVerified).toBe(true);
  });

  it('stops a code after five wrong tries', async () => {
    const session = await signUp(app, 'patient', 'guess@example.test', { verify: false });
    const code = lastCode('guess@example.test');
    for (let i = 0; i < 5; i += 1) {
      await post('/v1/auth/email/verify', session, { code: wrong(code) }).expect(400);
    }
    await post('/v1/auth/email/verify', session, { code }).expect(400);
  });

  it('sends one code a minute and five a day', async () => {
    const session = await signUp(app, 'patient', 'resend@example.test', { verify: false });
    await post('/v1/auth/email/code', session).expect(429);
    for (let i = 0; i < 4; i += 1) {
      await later('resend@example.test');
      await post('/v1/auth/email/code', session).expect(204);
    }
    await later('resend@example.test');
    await post('/v1/auth/email/code', session).expect(429);
    expect(outbox.filter((m) => m.to === 'resend@example.test')).toHaveLength(5);
  });

  it('refuses an expired code', async () => {
    const session = await signUp(app, 'patient', 'late@example.test', { verify: false });
    await owner((db) => db.query('update identity.email_code set expires_at = now()'));
    const code = lastCode('late@example.test');
    await post('/v1/auth/email/verify', session, { code }).expect(400);
  });

  it('gives no access to an address nobody has proved, and frees it after a day', async () => {
    const owned = await signUp(app, 'patient');
    const squatter = await signUp(app, 'caregiver', 'carer@example.test', { verify: false });
    const grant = {
      delegateEmail: 'carer@example.test',
      purpose: 'family_support',
      legalBasis: 'consent',
      days: 7,
    };
    await post('/v1/delegations', owned, grant).expect(409);

    const body = { email: 'carer@example.test', password: PASSWORD, adult: true };
    const again = () =>
      request(server())
        .post('/v1/auth/signup')
        .send({ ...body, role: 'caregiver' });
    await again().expect(409);
    await owner((db) =>
      db.query(
        `update identity.account set created_at = now() - interval '25 hours' where email = $1`,
        [body.email],
      ),
    );
    await again().expect(201);
    await get('/v1/account', squatter).expect(401);
  });

  it('lets an unverified account download and delete itself', async () => {
    const session = await signUp(app, 'patient', undefined, { verify: false });
    await get('/v1/account/export', session).expect(200);
    await request(server()).delete('/v1/account').set(auth(session)).expect(204);
  });
});

describe('the second sign-in step', () => {
  it('keeps a reviewer out until both steps are passed', async () => {
    const reviewer = await createReviewer(app);
    const session = await logIn(reviewer.email);
    expect(session.secondFactor).toBe('needed');
    const blocked = await get('/v1/admin/verifications', session).expect(403);
    expect(blocked.body.code).toBe('SECOND_FACTOR_REQUIRED');
    await get('/v1/account/export', session).expect(403);
    await request(server()).delete('/v1/account').set(auth(session)).expect(403);
    // A password alone cannot replace the authenticator.
    await post('/v1/auth/second-factor/email-code', session).expect(409);

    // The code used to set up cannot be used again; the next one can.
    const code = authenticatorCode(reviewer.secret, 1);
    await post('/v1/auth/second-factor/verify', session, { code }).expect(204);
    await get('/v1/admin/verifications', session).expect(200);
    const second = await logIn(reviewer.email);
    await post('/v1/auth/second-factor/verify', second, { code }).expect(400);
  });

  it('keeps the step through a token rotation, for twelve hours', async () => {
    const reviewer = await createReviewer(app);
    const rotated = (await post('/v1/auth/refresh', reviewer).expect(200)).body;
    expect(rotated.secondFactor).toBe('done');
    await get('/v1/admin/verifications', rotated).expect(200);
    await owner((db) =>
      db.query(`update identity.session set second_factor_at = now() - interval '13 hours'`),
    );
    await get('/v1/admin/verifications', rotated).expect(403);
  });

  it('accepts each recovery code once', async () => {
    const reviewer = await createReviewer(app);
    const recoveryCode = reviewer.recoveryCodes[0]!;
    const first = await logIn(reviewer.email);
    await post('/v1/auth/second-factor/verify', first, { recoveryCode }).expect(204);
    await get('/v1/admin/verifications', first).expect(200);
    const second = await logIn(reviewer.email);
    await post('/v1/auth/second-factor/verify', second, { recoveryCode }).expect(400);
  });

  it('locks after five wrong codes', async () => {
    const reviewer = await createReviewer(app);
    const session = await logIn(reviewer.email);
    for (let i = 0; i < 5; i += 1) {
      await post('/v1/auth/second-factor/verify', session, {
        recoveryCode: 'AAAA-AAAA-AAAA-AAAA',
      }).expect(400);
    }
    const recoveryCode = reviewer.recoveryCodes[1]!;
    await post('/v1/auth/second-factor/verify', session, { recoveryCode }).expect(429);
  });

  it('is only for reviewers', async () => {
    const patient = await signUp(app, 'patient');
    await post('/v1/auth/second-factor/email-code', patient).expect(403);
  });

  it('stores no plain secret or recovery code', async () => {
    const reviewer = await createReviewer(app);
    const dump = await owner(async (db) =>
      JSON.stringify([
        (await db.query(`select encode(secret, 'escape') from identity.second_factor`)).rows,
        (await db.query(`select encode(code_hash, 'base64') from identity.recovery_code`)).rows,
      ]),
    );
    expect(dump).not.toContain(reviewer.secret);
    expect(dump).not.toContain(reviewer.recoveryCodes[0]);
  });
});

describe('production settings', () => {
  const env = {
    NODE_ENV: 'production',
    DATABASE_URL: APP_URL,
    TRUST_PROXY_HOPS: '1',
    MFA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
    MAIL_TRANSPORT: 'http',
    MAIL_HTTP_URL: 'https://mail.example.test/send',
    MAIL_HTTP_TOKEN: 'not-a-real-token',
    MAIL_FROM: 'no-reply@example.test',
  };

  it('needs a real mail endpoint and an encryption key', () => {
    expect(() => loadConfig(env)).not.toThrow();
    expect(() => loadConfig({ ...env, MAIL_TRANSPORT: 'sink' })).toThrow(/sink/);
    expect(() => loadConfig({ ...env, MAIL_TRANSPORT: undefined })).toThrow(/MAIL_TRANSPORT/);
    expect(() => loadConfig({ ...env, MAIL_HTTP_URL: 'http://mail.example.test' })).toThrow(
      /https/,
    );
    expect(() => loadConfig({ ...env, MFA_ENCRYPTION_KEY: '' })).toThrow(/MFA_ENCRYPTION_KEY/);
  });
});
