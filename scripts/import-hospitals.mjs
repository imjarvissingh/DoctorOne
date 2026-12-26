// Imports a National Hospital Directory CSV you downloaded from data.gov.in. Records stay
// unverified and are hidden unless SHOW_UNVERIFIED_SOURCES is on. Never commit the file.
import { readFileSync } from 'node:fs';
import { args, isDate } from './lib/args.mjs';
import { connect, requireEnv } from './lib/db.mjs';
import { parseHospitals, RIGHTS, SOURCE_NAME } from './lib/hospitals.mjs';

const {
  file,
  'as-of': asOf,
  'dry-run': dryRun,
} = args(
  { file: { type: 'string' }, 'as-of': { type: 'string' }, 'dry-run': { type: 'boolean' } },
  ['file', 'as-of'],
);
if (!isDate(asOf)) throw new Error('--as-of is the date of the source file, as YYYY-MM-DD.');

const { records, skipped } = parseHospitals(readFileSync(file));
console.log(`${records.length} usable rows, ${skipped} skipped`);
if (dryRun) process.exit(0);

const client = await connect(requireEnv('MIGRATION_DATABASE_URL'));
let written = 0;
try {
  await client.query('begin');
  for (const r of records) {
    await client.query(
      `insert into directory.provider (id, type, name_en, name_hi, languages)
       values ($1, $2, $3, $3, '{}')
       on conflict (id) do nothing`,
      [r.providerId, r.type, r.name],
    );
    // A record a reviewer has verified or revoked is never overwritten.
    const result = await client.query(
      `insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi,
         city_code, city_en, city_hi, location, government, phone, verification_state,
         source_name, source_as_of, source_key)
       values ($1, $2, $3, $3, $4, $4, $5, $6, $6,
         st_setsrid(st_makepoint($7, $8), 4326)::geography, $9, $10, 'self_reported', $11, $12, $13)
       on conflict (source_key) do update set name_en = excluded.name_en,
         address_en = excluded.address_en, address_hi = excluded.address_hi,
         location = excluded.location, phone = excluded.phone, source_as_of = excluded.source_as_of
       where directory.site.verification_state = 'self_reported'`,
      [
        r.siteId,
        r.providerId,
        r.name,
        r.address,
        r.cityCode,
        r.city,
        r.lng,
        r.lat,
        r.government,
        r.phone,
        SOURCE_NAME,
        asOf,
        r.sourceKey,
      ],
    );
    if (result.rowCount) {
      written += 1;
      await client.query(
        `insert into directory.field_provenance
           (entity_type, entity_id, field, source, authority, rights, version, retrieved_at)
         select 'site', $1, f, $2, 'Government of India open data', $3, $4, now()
         from unnest(array['name', 'address', 'location', 'phone']) as f
         on conflict do nothing`,
        [r.siteId, SOURCE_NAME, RIGHTS, asOf],
      );
    }
  }
  await client.query('commit');
  console.log(`${written} records written as unverified`);
} catch (error) {
  await client.query('rollback');
  throw error;
} finally {
  await client.end();
}
