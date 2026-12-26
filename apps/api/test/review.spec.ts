import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Client } from 'pg';
import request from 'supertest';
import {
  APP_URL,
  auth,
  createReviewer,
  owner,
  OWNER_URL,
  PROVIDER,
  resetDatabase,
  SITE,
  signUp,
  startApp,
} from './helpers';

let app: NestExpressApplication;
const server = () => app.getHttpServer();
type Session = { token: string; accountId: string; email: string };
let doctor: Session;
let other: Session;
let reviewer: Session;
let providerId: string;

const listing = {
  provider: { type: 'doctor', nameEn: 'Test Doctor', nameHi: 'परीक्षण डॉक्टर', languages: ['hi'] },
  site: {
    nameEn: 'Test Clinic',
    nameHi: 'परीक्षण क्लिनिक',
    addressEn: '1 Test Street',
    addressHi: '1 परीक्षण मार्ग',
    cityCode: 'varanasi',
    cityEn: 'Varanasi',
    cityHi: 'वाराणसी',
    lat: 25.31,
    lng: 82.97,
    government: false,
    phone: null,
  },
  specialties: ['ent'],
  treatments: [] as string[],
};
const pdf = Buffer.from('%PDF-1.4 sample').toString('base64');
const found = async () =>
  (await request(server()).post('/v1/providers/search').send({ specialty: 'ent' }).expect(200)).body
    .items;
const get = (path: string, who: Session) => request(server()).get(path).set(auth(who));
const post = (path: string, who: Session, body: object = {}) =>
  request(server()).post(path).set(auth(who)).send(body);

beforeAll(async () => {
  await resetDatabase();
  app = await startApp();
  doctor = await signUp(app, 'doctor');
  other = await signUp(app, 'doctor');
  reviewer = await createReviewer(app);
});
afterAll(() => app.close());

describe('provider sign-up and review', () => {
  let claimId: string;
  let documentId: string;

  it('takes a request that changes nothing public', async () => {
    const patient = await signUp(app, 'patient');
    await post('/v1/provider-claims', patient, { kind: 'new_listing', ...listing }).expect(403);
    await post('/v1/provider-claims', doctor, {
      kind: 'new_listing',
      ...listing,
      specialties: ['made_up'],
    }).expect(400);
    claimId = (
      await post('/v1/provider-claims', doctor, { kind: 'new_listing', ...listing }).expect(201)
    ).body.id;
    expect(await found()).toEqual([]);
  });

  it('accepts only real document types and keeps them private', async () => {
    const path = `/v1/provider-claims/${claimId}/documents`;
    await post(path, doctor, {
      mediaType: 'application/pdf',
      contentBase64: Buffer.from('<html>').toString('base64'),
    }).expect(400);
    await post(path, other, { mediaType: 'application/pdf', contentBase64: pdf }).expect(404);
    documentId = (
      await post(path, doctor, { mediaType: 'application/pdf', contentBase64: pdf }).expect(201)
    ).body.id;
    const download = `/v1/admin/verifications/${claimId}/documents/${documentId}/download`;
    await post(download, doctor).expect(403);
    await post(download, other).expect(403);
    const file = await post(download, reviewer).expect(200);
    expect(file.body.contentBase64).toBe(pdf);
    const mine = await get('/v1/account/export', doctor).expect(200);
    expect(mine.body.documents).toEqual([
      expect.objectContaining({ claim_id: claimId, media_type: 'application/pdf' }),
    ]);
  });

  it('publishes only on a reviewer decision', async () => {
    await get('/v1/admin/verifications', doctor).expect(403);
    const queue = await get('/v1/admin/verifications', reviewer).expect(200);
    expect(queue.body[0]).toMatchObject({ id: claimId, documents: [{ id: documentId }] });
    const decision = `/v1/admin/verifications/${claimId}/decision`;
    await post(decision, doctor, { approve: true }).expect(403);
    await post(decision, reviewer, { approve: true }).expect(204);
    await post(decision, reviewer, { approve: true }).expect(404);
    const items = await found();
    expect(items).toHaveLength(1);
    expect(items[0].synthetic).toBe(false);
    providerId = items[0].providerId;
  });

  it('holds edits for review and refuses edits to someone else', async () => {
    const siteId = (await found())[0].site.siteId;
    const edit = { siteId, ...listing, site: { ...listing.site, addressEn: '2 Test Street' } };
    await request(server())
      .patch(`/v1/provider-profiles/${providerId}`)
      .set(auth(other))
      .send(edit)
      .expect(403);
    const pending = await request(server())
      .patch(`/v1/provider-profiles/${providerId}`)
      .set(auth(doctor))
      .send(edit)
      .expect(202);
    expect((await found())[0].site.address.en).toBe('1 Test Street');
    await post(`/v1/admin/verifications/${pending.body.id}/decision`, reviewer, {
      approve: true,
    }).expect(204);
    expect((await found())[0].site.address.en).toBe('2 Test Street');
  });

  it('never lets a second account take a listing over', async () => {
    await post('/v1/provider-claims', other, { kind: 'claim', providerId }).expect(404);
    // Two people may ask for a listing nobody owns yet. Only one of them can get it.
    const claim = { kind: 'claim', providerId: PROVIDER(1) };
    const first = (await post('/v1/provider-claims', doctor, claim).expect(201)).body.id;
    const second = (await post('/v1/provider-claims', other, claim).expect(201)).body.id;
    const queue = await get('/v1/admin/verifications', reviewer).expect(200);
    expect(queue.body[0].details).toEqual({ listingName: 'Sample Doctor Alpha' });
    const decide = (id: string, approve: boolean) =>
      post(`/v1/admin/verifications/${id}/decision`, reviewer, { approve });
    await decide(first, true).expect(204);
    await decide(second, true).expect(404);
    const { rows } = await owner((db) =>
      db.query('select account_id from verification.provider_owner where provider_id = $1', [
        PROVIDER(1),
      ]),
    );
    expect(rows).toEqual([{ account_id: doctor.accountId }]);
    await decide(second, false).expect(204);
  });

  it('lets a reviewer handle reports and remove a listing', async () => {
    const siteId = (await found())[0].site.siteId;
    await request(server())
      .post('/v1/listing-reports')
      .set('idempotency-key', randomUUID())
      .send({ siteId, reason: 'closed_or_moved' })
      .expect(202);
    const reports = await get('/v1/admin/reports', reviewer).expect(200);
    expect(reports.body[0]).toMatchObject({ siteId, reason: 'closed_or_moved' });
    await post(`/v1/admin/sites/${siteId}/state`, doctor, { state: 'revoked' }).expect(403);
    await post(`/v1/admin/sites/${siteId}/state`, reviewer, { state: 'revoked' }).expect(204);
    await post(`/v1/admin/reports/${reports.body[0].id}/decision`, reviewer, {
      status: 'reviewed',
    }).expect(204);
    expect(await found()).toEqual([]);
    await post(`/v1/admin/sites/${SITE(99)}/state`, reviewer, { state: 'stale' }).expect(404);
  });

  it('hides a doctor listing when its owner erases the account', async () => {
    await request(server()).delete('/v1/account').set(auth(doctor)).expect(204);
    const { rows } = await owner((db) =>
      db.query('select verification_state from directory.site where provider_id = $1', [
        PROVIDER(1),
      ]),
    );
    expect(rows).toEqual([{ verification_state: 'revoked' }]);
  });

  it('hides the listing again when an erasure is replayed on a restored copy', async () => {
    const state = async () =>
      (
        await owner((db) =>
          db.query('select verification_state from directory.site where provider_id = $1', [
            PROVIDER(2),
          ]),
        )
      ).rows[0].verification_state;
    await owner((db) =>
      db.query(
        'insert into verification.provider_owner (provider_id, account_id) values ($1, $2)',
        [PROVIDER(2), other.accountId],
      ),
    );
    // The API's own database role must not be able to hide listings.
    const apiRole = new Client({ connectionString: APP_URL });
    await apiRole.connect();
    await expect(
      apiRole.query('select identity.hide_doctor_listings($1)', [other.accountId]),
    ).rejects.toThrow(/permission denied/);
    await apiRole.end();
    expect(await state()).toBe('verified');

    const file = path.join(tmpdir(), `tombstones-${randomUUID()}.json`);
    writeFileSync(file, JSON.stringify([other.accountId]));
    execFileSync(
      process.execPath,
      [path.resolve(__dirname, '../../../scripts/erasures.mjs'), '--apply', file],
      { env: { ...process.env, MIGRATION_DATABASE_URL: OWNER_URL }, stdio: 'pipe' },
    );
    rmSync(file);
    expect(await state()).toBe('revoked');
  });

  it('records an audit trail and drops a removed reviewer at once', async () => {
    const { rows } = await owner((db) =>
      db.query('select action from identity.audit_event order by id'),
    );
    expect(rows.map((r) => r.action)).toEqual(
      expect.arrayContaining(['document.download', 'claim.approve', 'site.revoked']),
    );
    await owner((db) =>
      db.query(`update identity.account set role = 'patient' where id = $1`, [reviewer.accountId]),
    );
    await get('/v1/admin/verifications', reviewer).expect(403);
  });
});
