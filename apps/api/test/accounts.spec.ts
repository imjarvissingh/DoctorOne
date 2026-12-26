import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { auth, owner, PASSWORD, resetDatabase, signUp, startApp } from './helpers';

let app: NestExpressApplication;
const server = () => app.getHttpServer();

beforeAll(async () => {
  await resetDatabase();
  app = await startApp();
});
afterAll(() => app.close());

describe('accounts', () => {
  it('signs up, signs in, and signs out', async () => {
    const session = await signUp(app, 'patient', 'person@example.test');
    await request(server()).get('/v1/account').set(auth(session)).expect(200);
    await request(server())
      .post('/v1/auth/login')
      .send({ email: 'PERSON@example.test', password: PASSWORD })
      .expect(200);
    await request(server())
      .post('/v1/auth/login')
      .send({ email: 'person@example.test', password: 'not-the-password' })
      .expect(401);
    await request(server()).post('/v1/auth/logout').set(auth(session)).expect(204);
    await request(server()).get('/v1/account').set(auth(session)).expect(401);
  });

  it('refuses self-made reviewers, children and duplicate emails', async () => {
    const body = { email: 'x@example.test', password: PASSWORD, role: 'patient', adult: true };
    await request(server())
      .post('/v1/auth/signup')
      .send({ ...body, role: 'reviewer' })
      .expect(400);
    await request(server())
      .post('/v1/auth/signup')
      .send({ ...body, adult: false })
      .expect(400);
    await request(server()).post('/v1/auth/signup').send(body).expect(201);
    const again = await request(server()).post('/v1/auth/signup').send(body).expect(409);
    expect(again.body.code).toBe('SIGNUP_FAILED');
  });

  it('stops password guessing on one account even as the address changes', async () => {
    const limited = await startApp({ rateLimit: true, trustProxyHops: 1 });
    const statuses: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      const response = await request(limited.getHttpServer())
        .post('/v1/auth/login')
        .set('x-forwarded-for', `203.0.113.${i}`)
        .send({ email: 'target@example.test', password: 'wrong-guess' });
      statuses.push(response.status);
    }
    expect(statuses).toEqual([...Array<number>(10).fill(401), 429, 429]);
    await limited.close();
  });

  it('stores no plain password or token', async () => {
    const session = await signUp(app, 'patient');
    const dump = await owner(async (db) => {
      const accounts = await db.query('select password_hash from identity.account');
      const sessions = await db.query('select encode(token_hash, $1) as h from identity.session', [
        'base64',
      ]);
      return JSON.stringify([accounts.rows, sessions.rows]);
    });
    expect(dump).not.toContain(PASSWORD);
    expect(dump).not.toContain(session.token);
  });

  it('rotates tokens and ends the whole family when an old one is replayed', async () => {
    const first = await signUp(app, 'patient');
    const second = (await request(server()).post('/v1/auth/refresh').set(auth(first)).expect(200))
      .body;
    await request(server()).get('/v1/account').set(auth(first)).expect(401);
    await request(server()).get('/v1/account').set(auth(second)).expect(200);
    await request(server()).post('/v1/auth/refresh').set(auth(first)).expect(401);
    await request(server()).get('/v1/account').set(auth(second)).expect(401);
  });

  it('exports and erases, leaving only a tombstone', async () => {
    const session = await signUp(app, 'patient');
    const data = await request(server()).get('/v1/account/export').set(auth(session)).expect(200);
    expect(data.body.account.email).toBe(session.email);
    expect(JSON.stringify(data.body)).not.toContain('scrypt');
    await request(server()).delete('/v1/account').set(auth(session)).expect(204);
    await request(server()).get('/v1/account').set(auth(session)).expect(401);
    const left = await owner(async (db) => ({
      account: (await db.query('select 1 from identity.account where id = $1', [session.accountId]))
        .rowCount,
      tombstone: (
        await db.query('select 1 from identity.erasure_tombstone where account_id = $1', [
          session.accountId,
        ])
      ).rowCount,
    }));
    expect(left).toEqual({ account: 0, tombstone: 1 });
  });
});

describe('history and delegation', () => {
  it('keeps history opt-in, and access scoped, expiring and revocable', async () => {
    const subject = await signUp(app, 'patient');
    const carer = await signUp(app, 'caregiver');
    const history = (who: { token: string }, of?: string) =>
      request(server())
        .get(`/v1/history/sessions${of ? `?subjectId=${of}` : ''}`)
        .set(auth(who));

    expect((await history(subject).expect(200)).body).toEqual({ consent: false, items: [] });
    await request(server())
      .post('/v1/history/consent')
      .set(auth(subject))
      .send({ optIn: true })
      .expect(204);
    await history(carer, subject.accountId).expect(403);

    const grant = await request(server())
      .post('/v1/delegations')
      .set(auth(subject))
      .send({
        delegateEmail: carer.email,
        purpose: 'family_support',
        legalBasis: 'consent',
        days: 7,
      })
      .expect(201);
    await history(carer, subject.accountId).expect(200);
    const received = await request(server()).get('/v1/delegations').set(auth(carer)).expect(200);
    expect(received.body[0]).toMatchObject({ direction: 'received', otherEmail: subject.email });

    // Only the person who gave access can end it.
    await request(server()).delete(`/v1/delegations/${grant.body.id}`).set(auth(carer)).expect(404);
    await request(server())
      .delete(`/v1/delegations/${grant.body.id}`)
      .set(auth(subject))
      .expect(204);
    await history(carer, subject.accountId).expect(403);
  });
});
