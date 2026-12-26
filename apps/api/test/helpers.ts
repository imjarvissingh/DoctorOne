import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Client } from 'pg';
import request from 'supertest';
import { createApp } from '../src/app';
import { hashPassword } from '../src/common/auth';
import { totp, stepAt } from '../src/common/totp';
import type { Config } from '../src/config';
import type { Mail } from '../src/mail/mailer';

const root = path.resolve(__dirname, '../../..');
export const OWNER_URL =
  process.env.TEST_MIGRATION_DATABASE_URL ??
  'postgres://doctorone_owner:local-only@127.0.0.1:5432/doctorone_test';
export const APP_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://app_user:local-only@127.0.0.1:5432/doctorone_test';

export async function owner<T>(work: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: OWNER_URL });
  await db.connect();
  try {
    return await work(db);
  } finally {
    await db.end();
  }
}

function script(name: string): void {
  execFileSync(process.execPath, [path.join(root, 'scripts', name)], {
    env: { ...process.env, MIGRATION_DATABASE_URL: OWNER_URL, DATABASE_URL: APP_URL },
    stdio: 'pipe',
  });
}

/** Empties the local test database, then rebuilds it from the migrations and sample data. */
export async function resetDatabase(): Promise<void> {
  const host = new URL(OWNER_URL).hostname;
  if (!['127.0.0.1', 'localhost'].includes(host)) throw new Error('Tests need a local database.');
  await owner((db) =>
    db.query(`drop schema if exists directory, moderation, identity, history, verification,
      knowledge, supabase_migrations cascade`),
  );
  script('db-migrate.mjs');
  script('db-local-setup.mjs');
  await owner((db) =>
    db.query(readFileSync(path.join(root, 'supabase/seed/synthetic.sql'), 'utf8')),
  );
}

export const config = (overrides: Partial<Config> = {}): Config => ({
  databaseUrl: APP_URL,
  port: 0,
  allowSynthetic: true,
  showUnverifiedSources: false,
  trustProxyHops: 0,
  rateLimit: false,
  mail: { transport: 'sink', dir: '/nonexistent' },
  mfaKey: Buffer.alloc(32, 7),
  ...overrides,
});

/** Mail the apps under test would have sent. */
export const outbox: Mail[] = [];
export function lastCode(to: string): string {
  const mail = outbox.filter((m) => m.to === to).at(-1);
  const code = /code is (\d{6})/.exec(mail?.text ?? '')?.[1];
  if (!code) throw new Error('No code was sent to that address.');
  return code;
}

export async function startApp(
  overrides: Partial<Config> = {},
  logs: string[] = [],
): Promise<NestExpressApplication> {
  const app = await createApp(config(overrides), (line) => logs.push(line), {
    send: async (mail) => void outbox.push(mail),
  });
  await app.init();
  return app;
}

export const PASSWORD = `test-only-${randomUUID()}`;

export async function signUp(
  app: NestExpressApplication,
  role: string,
  email?: string,
  { verify = true } = {},
) {
  const address = email ?? `${role}-${randomUUID()}@example.test`;
  const response = await request(app.getHttpServer())
    .post('/v1/auth/signup')
    .send({ email: address, password: PASSWORD, role, adult: true })
    .expect(201);
  const session = response.body as { token: string; accountId: string; email: string };
  if (verify) {
    await request(app.getHttpServer())
      .post('/v1/auth/email/verify')
      .set(auth(session))
      .send({ code: lastCode(session.email) })
      .expect(204);
  }
  return session;
}

/** A current authenticator code for the base32 secret the API handed out. */
export function authenticatorCode(secret: string, offset = 0): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret].map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0')).join('');
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2)));
  return totp(bytes, stepAt() + offset);
}

/** Sets up the second step the way a reviewer does, and returns what they would keep. */
export async function enrol(
  app: NestExpressApplication,
  session: { token: string; email: string },
) {
  const call = (path: string, body: object = {}) =>
    request(app.getHttpServer())
      .post(`/v1/auth/second-factor/${path}`)
      .set(auth(session))
      .send(body);
  await call('email-code').expect(204);
  const setup = await call('setup', { code: lastCode(session.email) }).expect(200);
  const secret = setup.body.secret as string;
  const done = await call('confirm', { code: authenticatorCode(secret) }).expect(200);
  return { secret, recoveryCodes: done.body.recoveryCodes as string[] };
}

/** Reviewers cannot self-register, so tests create one the way an operator would. */
export async function createReviewer(app: NestExpressApplication) {
  const email = `reviewer-${randomUUID()}@example.test`;
  const hash = await hashPassword(PASSWORD);
  await owner((db) =>
    db.query(
      `insert into identity.account (id, email, password_hash, role, adult_confirmed_at)
       values ($1, $2, $3, 'reviewer', now())`,
      [randomUUID(), email, hash],
    ),
  );
  const response = await request(app.getHttpServer())
    .post('/v1/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  const session = response.body as { token: string; accountId: string; email: string };
  return { ...session, ...(await enrol(app, session)) };
}

export const auth = (session: { token: string }) => ({ authorization: `Bearer ${session.token}` });
export const SITE = (n: number) => `00000000-0000-4000-8000-${String(2000 + n).padStart(12, '0')}`;
export const PROVIDER = (n: number) =>
  `00000000-0000-4000-8000-${String(1000 + n).padStart(12, '0')}`;
