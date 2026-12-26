// Imports condition text from a file you downloaded, as drafts only.
import { readFileSync } from 'node:fs';
import { args, isDate } from './lib/args.mjs';
import { parseDiseaseOntology, parseMedlinePlus } from './lib/conditions.mjs';
import { connect, requireEnv } from './lib/db.mjs';

const values = args(
  { medlineplus: { type: 'string' }, doid: { type: 'string' }, 'as-of': { type: 'string' } },
  ['as-of'],
);
const asOf = values['as-of'];
if (!isDate(asOf)) throw new Error('--as-of is the date of the source file, as YYYY-MM-DD.');
if (Boolean(values.medlineplus) === Boolean(values.doid)) {
  throw new Error('Give one of --medlineplus <file.xml> or --doid <file.obo>.');
}
const topics = values.medlineplus
  ? parseMedlinePlus(readFileSync(values.medlineplus, 'utf8'))
  : parseDiseaseOntology(readFileSync(values.doid, 'utf8'));

const client = await connect(requireEnv('MIGRATION_DATABASE_URL'));
let written = 0;
try {
  await client.query('begin');
  for (const t of topics) {
    // A published or withdrawn page is never replaced by an import.
    const result = await client.query(
      `insert into knowledge.condition
         (slug, locale, title, body, licence_ref, attribution, source_url, source_as_of, status)
       values ($1, 'en', $2, $3, $4, $5, $6, $7, 'draft')
       on conflict (slug, locale) do update set title = excluded.title, body = excluded.body,
         source_url = excluded.source_url, source_as_of = excluded.source_as_of, updated_at = now()
       where knowledge.condition.status = 'draft'`,
      [t.slug, t.title, t.body, t.licence, t.attribution, t.sourceUrl, asOf],
    );
    written += result.rowCount;
  }
  await client.query('commit');
  console.log(`${written} of ${topics.length} topics saved as drafts`);
} catch (error) {
  await client.query('rollback');
  throw error;
} finally {
  await client.end();
}
