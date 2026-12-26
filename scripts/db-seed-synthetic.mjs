// Loads made-up listings into a local database. Refuses any other host.
import { readFileSync } from 'node:fs';
import { connect, requireEnv, requireLocal } from './lib/db.mjs';

const client = await connect(requireLocal(requireEnv('MIGRATION_DATABASE_URL')));
try {
  await client.query('begin');
  await client.query(
    readFileSync(new URL('../supabase/seed/synthetic.sql', import.meta.url), 'utf8'),
  );
  await client.query('commit');
  console.log('synthetic listings loaded');
} finally {
  await client.end();
}
