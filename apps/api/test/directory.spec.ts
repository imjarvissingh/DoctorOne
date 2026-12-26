import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { loadConfig } from '../src/config';
import { APP_URL, owner, PROVIDER, resetDatabase, SITE, startApp } from './helpers';

let app: NestExpressApplication;
const logs: string[] = [];
const search = (body: object, target = app) =>
  request(target.getHttpServer()).post('/v1/providers/search').send(body);
const names = (body: { items: { name: { en: string } }[] }) => body.items.map((i) => i.name.en);

beforeAll(async () => {
  await resetDatabase();
  app = await startApp({}, logs);
});
afterAll(() => app.close());

describe('search', () => {
  it('returns only active, verified listings to a guest', async () => {
    const { body } = await search({ limit: 50 }).expect(200);
    expect(body.items).toHaveLength(10);
    expect(names(body)).not.toContain('Sample Unverified Doctor');
    expect(names(body)).not.toContain('Sample Revoked Clinic');
    expect(body.items[0].synthetic).toBe(true);
    expect(body.items[0].site.availability).toBe('not_confirmed');
  });

  it('filters by city, specialty, treatment, type, government and language', async () => {
    const cases: [object, number][] = [
      [{ city: 'varanasi' }, 5],
      [{ specialty: 'cardiology' }, 1],
      [{ treatment: 'dialysis' }, 2],
      [{ facilityType: 'jan_aushadhi' }, 1],
      [{ governmentOnly: true, city: 'varanasi' }, 3],
      [{ language: 'ur' }, 1],
    ];
    for (const [filters, count] of cases) {
      const { body } = await search(filters).expect(200);
      expect([filters, body.items.length]).toEqual([filters, count]);
    }
  });

  it('matches names in English and Hindi', async () => {
    expect(names((await search({ query: 'Heart Hospital' })).body)[0]).toBe(
      'Sample Heart Hospital',
    );
    expect(names((await search({ query: 'नमूना हृदय' })).body)).toContain('Sample Heart Hospital');
    expect((await search({ query: '%%' })).body.items).toEqual([]);
  });

  it('limits and orders by distance only when a consented location is sent', async () => {
    const location = { lat: 25.32, lng: 82.98, radiusKm: 30, consent: true };
    const { body } = await search({ location }).expect(200);
    expect(body.items).toHaveLength(5);
    expect(
      body.items.every(
        (i: { site: { city: { code: string } } }) => i.site.city.code === 'varanasi',
      ),
    ).toBe(true);
    await search({ location: { lat: 25.32, lng: 82.98, radiusKm: 30 } }).expect(400);
  });

  it('pages through every listing exactly once', async () => {
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const { body } = await search({ limit: 3, ...(cursor ? { cursor } : {}) }).expect(200);
      seen.push(...names(body));
      cursor = body.nextCursor ?? undefined;
    } while (cursor);
    expect(seen).toHaveLength(10);
    expect(new Set(seen).size).toBe(10);
  });

  it('refuses a tampered cursor instead of failing', async () => {
    const { body } = await search({ limit: 3 }).expect(200);
    const cursor = JSON.parse(Buffer.from(body.nextCursor, 'base64url').toString('utf8'));
    cursor.k[3] = '9'.repeat(19);
    const tampered = Buffer.from(JSON.stringify(cursor)).toString('base64url');
    await search({ limit: 3, cursor: tampered }).expect(400);
  });

  it('refuses a cursor after the filters or the directory change', async () => {
    const { body } = await search({ limit: 3 }).expect(200);
    await search({ limit: 3, city: 'pune', cursor: body.nextCursor }).expect(400);
    await owner((db) =>
      db.query('update directory.site set phone = null where id = $1', [SITE(1)]),
    );
    const stale = await search({ limit: 3, cursor: body.nextCursor }).expect(409);
    expect(stale.body.code).toBe('CURSOR_STALE');
  });

  it('never takes search terms from a URL', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/providers/search?query=heart')
      .expect(405);
    expect(response.body.code).toBe('METHOD_NOT_ALLOWED');
  });

  it('sends no-store headers and keeps search terms out of logs and errors', async () => {
    const sentinel = `sentinel${randomUUID().slice(0, 8)}`;
    const ok = await search({ query: sentinel }).expect(200);
    expect(ok.headers['cache-control']).toBe('no-store');
    expect(ok.headers['referrer-policy']).toBe('no-referrer');
    const bad = await search({ query: sentinel, sponsored: true }).expect(400);
    expect(JSON.stringify(bad.body)).not.toContain(sentinel);
    expect(logs.join('\n')).not.toContain(sentinel);
    expect(logs.some((l) => l.includes('/v1/providers/search'))).toBe(true);
  });

  it('has no column that could carry paid ranking', async () => {
    const { rows } = await owner((db) =>
      db.query(`select column_name from information_schema.columns
        where table_schema = 'directory' and column_name ~* 'sponsor|paid|boost|rank|promot|price'`),
    );
    expect(rows).toEqual([]);
  });
});

describe('profile and facets', () => {
  it('shows a verified provider and hides others', async () => {
    const server = app.getHttpServer();
    const { body } = await request(server)
      .get(`/v1/providers/${PROVIDER(3)}`)
      .expect(200);
    expect(body.sites[0].specialties.map((s: { code: string }) => s.code)).toContain('gynaecology');
    await request(server)
      .get(`/v1/providers/${PROVIDER(12)}`)
      .expect(404);
    await request(server).get('/v1/providers/not-an-id').expect(400);
  });

  it('lists filter values', async () => {
    const { body } = await request(app.getHttpServer()).get('/v1/facets').expect(200);
    expect(body.cities.map((c: { code: string }) => c.code).sort()).toEqual([
      'lucknow',
      'pune',
      'varanasi',
    ]);
    expect(body.specialties.length).toBeGreaterThanOrEqual(12);
  });

  it('publishes an OpenAPI description', async () => {
    const { body } = await request(app.getHttpServer()).get('/v1/openapi.json').expect(200);
    expect(body.paths['/v1/providers/search'].post.requestBody).toBeDefined();
  });
});

describe('sample and unverified data', () => {
  it('hides sample data unless it is switched on, and forbids it in production', async () => {
    const plain = await startApp({ allowSynthetic: false });
    expect((await search({}, plain).expect(200)).body.items).toEqual([]);
    await plain.close();
    expect(() =>
      loadConfig({ DATABASE_URL: APP_URL, NODE_ENV: 'production', ALLOW_SYNTHETIC: 'true' }),
    ).toThrow();
    const production = {
      DATABASE_URL: APP_URL,
      NODE_ENV: 'production',
      MAIL_TRANSPORT: 'http',
      MAIL_HTTP_URL: 'https://mail.example.test/send',
      MAIL_HTTP_TOKEN: 'not-a-real-token',
      MAIL_FROM: 'no-reply@example.test',
      MFA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
    };
    expect(() => loadConfig(production)).toThrow(/TRUST_PROXY_HOPS/);
    expect(() => loadConfig({ ...production, TRUST_PROXY_HOPS: 'yes' })).toThrow();
    expect(loadConfig({ ...production, TRUST_PROXY_HOPS: '1' }).trustProxyHops).toBe(1);
  });

  it('shows open-directory records only when the server and the person both ask', async () => {
    await owner((db) =>
      db.query(
        `update directory.site set verification_state = 'self_reported', last_verified_at = null,
         source_name = 'Sample open directory', source_as_of = '2026-11-26' where id = $1`,
        [SITE(11)],
      ),
    );
    const ask = { includeUnverified: true, limit: 50 };
    expect((await search(ask)).body.items).toHaveLength(10);
    const open = await startApp({ showUnverifiedSources: true });
    expect((await search({ limit: 50 }, open)).body.items).toHaveLength(10);
    const { body } = await search(ask, open).expect(200);
    expect(body.items).toHaveLength(11);
    const last = body.items.at(-1);
    expect(last.site.verification).toBe('unverified');
    expect(last.site.lastVerifiedAt).toBeNull();
    expect(last.site.source).toEqual({ name: 'Sample open directory', asOf: '2026-11-26' });
    await open.close();
  });
});
