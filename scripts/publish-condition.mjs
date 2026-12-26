// Publishes one reviewed condition page. Use only with a clinician's recorded approval.
import { args } from './lib/args.mjs';
import { connect, requireEnv } from './lib/db.mjs';

const values = args(
  { slug: { type: 'string' }, locale: { type: 'string' }, 'approval-ref': { type: 'string' } },
  ['slug', 'locale', 'approval-ref'],
);
const client = await connect(requireEnv('MIGRATION_DATABASE_URL'));
try {
  const result = await client.query(
    `update knowledge.condition
     set status = 'published', clinical_approval_ref = $3, updated_at = now()
     where slug = $1 and locale = $2 and status = 'draft'`,
    [values.slug, values.locale, values['approval-ref']],
  );
  if (!result.rowCount) throw new Error('No draft with that slug and locale.');
  console.log('published');
} finally {
  await client.end();
}
