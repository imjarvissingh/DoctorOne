/** The operator scripts, run against the test database with made-up files. */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { auth, enrol, OWNER_URL, PASSWORD, resetDatabase, startApp } from './helpers';

const root = path.resolve(__dirname, '../../..');
const run = (script: string, args: string[], env: Record<string, string> = {}) =>
  execFileSync(process.execPath, [path.join(root, 'scripts', script), ...args], {
    env: { ...process.env, MIGRATION_DATABASE_URL: OWNER_URL, ...env },
    encoding: 'utf8',
    stdio: 'pipe',
  });
const fixture = (name: string) => path.join(root, 'scripts/test/fixtures', name);

let app: NestExpressApplication;
beforeAll(async () => {
  await resetDatabase();
  app = await startApp({ showUnverifiedSources: true, allowSynthetic: false });
});
afterAll(() => app.close());

it('imports hospitals as unverified, repeatably', async () => {
  const args = ['--file', fixture('hospitals.csv'), '--as-of', '2026-11-26'];
  run('import-hospitals.mjs', args);
  run('import-hospitals.mjs', args);
  const { body } = await request(app.getHttpServer())
    .post('/v1/providers/search')
    .send({ includeUnverified: true })
    .expect(200);
  expect(body.items).toHaveLength(2);
  expect(body.items[0].site.verification).toBe('unverified');
});

it('keeps imported condition text as a draft until approved', async () => {
  run('import-conditions.mjs', [
    '--medlineplus',
    fixture('medlineplus.xml'),
    '--as-of',
    '2026-12-24',
  ]);
  const server = app.getHttpServer();
  expect((await request(server).get('/v1/conditions?locale=en').expect(200)).body).toEqual([]);
  run('publish-condition.mjs', [
    '--slug',
    'sample-topic',
    '--locale',
    'en',
    '--approval-ref',
    'T-1',
  ]);
  const page = await request(server).get('/v1/conditions/sample-topic?locale=en').expect(200);
  expect(page.body.attribution).toContain('MedlinePlus');
});

it('creates a reviewer who can sign in', async () => {
  const email = 'operator-reviewer@example.test';
  run('create-reviewer.mjs', [], { REVIEWER_EMAIL: email, REVIEWER_PASSWORD: PASSWORD });
  const server = app.getHttpServer();
  const session = await request(server)
    .post('/v1/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  expect(session.body).toMatchObject({ role: 'reviewer', secondFactor: 'set_up' });
  await request(server).get('/v1/admin/verifications').set(auth(session.body)).expect(403);
  await enrol(app, session.body);
  await request(server).get('/v1/admin/verifications').set(auth(session.body)).expect(200);

  run('reset-second-factor.mjs', [], { REVIEWER_EMAIL: email });
  await request(server).get('/v1/admin/verifications').set(auth(session.body)).expect(401);
});
