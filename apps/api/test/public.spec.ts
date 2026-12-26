import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { owner, resetDatabase, SITE, startApp } from './helpers';

let app: NestExpressApplication;
const logs: string[] = [];
const server = () => app.getHttpServer();
const report = (body: object, key: string = randomUUID()) =>
  request(server()).post('/v1/listing-reports').set('idempotency-key', key).send(body);

beforeAll(async () => {
  await resetDatabase();
  app = await startApp({}, logs);
});
afterAll(() => app.close());

describe('symptom assessment', () => {
  it('is off, reads nothing and still shows 112', async () => {
    const sentinel = `symptom-${randomUUID()}`;
    const response = await request(server())
      .post('/v1/symptoms/search')
      .send({ symptoms: [sentinel] })
      .expect(503);
    expect(response.body.code).toBe('CLINICAL_ENGINE_INACTIVE');
    expect(response.body.message).toContain('112');
    expect(JSON.stringify(response.body)).not.toContain(sentinel);
    expect(logs.join('\n')).not.toContain(sentinel);
    await request(server()).get('/v1/symptoms/search').expect(405);
  });
});

describe('listing reports', () => {
  it('accepts a guest report once per key', async () => {
    const key = randomUUID();
    await report({ siteId: SITE(1), reason: 'wrong_phone' }, key).expect(202);
    await report({ siteId: SITE(1), reason: 'wrong_phone' }, key).expect(202);
    const { rows } = await owner((db) =>
      db.query('select count(*)::int as n from moderation.listing_report'),
    );
    expect(rows[0].n).toBe(1);
  });

  it('refuses hidden listings, free text and a missing key', async () => {
    await report({ siteId: SITE(11), reason: 'other' }).expect(404);
    await report({ siteId: randomUUID(), reason: 'other' }).expect(404);
    await report({ siteId: SITE(1), reason: 'other', details: 'text' }).expect(400);
    await request(server())
      .post('/v1/listing-reports')
      .send({ siteId: SITE(1), reason: 'other' })
      .expect(400);
  });

  it('rate limits reports', async () => {
    const limited = await startApp({ rateLimit: true });
    const statuses: number[] = [];
    for (let i = 0; i < 7; i += 1) {
      const response = await request(limited.getHttpServer())
        .post('/v1/listing-reports')
        .set('idempotency-key', randomUUID())
        .send({ siteId: SITE(2), reason: 'other' });
      statuses.push(response.status);
    }
    expect(statuses).toEqual([202, 202, 202, 202, 202, 429, 429]);
    await limited.close();
  });

  it('limits the body size', async () => {
    const response = await request(server())
      .post('/v1/providers/search')
      .send({ query: 'x'.repeat(20_000) })
      .expect(413);
    expect(response.body.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('condition pages', () => {
  const insert = (slug: string, status: string, approval: string | null, synthetic = false) =>
    owner((db) =>
      db.query(
        `insert into knowledge.condition
           (slug, locale, title, body, licence_ref, clinical_approval_ref, is_synthetic, status)
         values ($1, 'en', 'Sample title', 'Sample body', 'CC0', $2, $3, $4)`,
        [slug, approval, synthetic, status],
      ),
    );

  it('cannot be published without clinical approval, or from sample data', async () => {
    await expect(insert('a-page', 'published', null)).rejects.toThrow(/check constraint/);
    await expect(insert('b-page', 'published', 'REF-1', true)).rejects.toThrow(/check constraint/);
  });

  it('hides drafts and returns published pages', async () => {
    await insert('draft-page', 'draft', null);
    await insert('approved-page', 'published', 'TEST-APPROVAL');
    const list = await request(server()).get('/v1/conditions?locale=en').expect(200);
    expect(list.body.map((c: { slug: string }) => c.slug)).toEqual(['approved-page']);
    await request(server()).get('/v1/conditions/draft-page?locale=en').expect(404);
    await request(server()).get('/v1/conditions/approved-page?locale=en').expect(200);
  });
});
