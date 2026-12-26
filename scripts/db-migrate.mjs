// The single migration executor. Applies supabase/migrations/*.sql in name order, each in one
// transaction, and records them in the same history table the Supabase CLI uses.
import { readdirSync, readFileSync } from 'node:fs';
import { connect, requireEnv } from './lib/db.mjs';

const dir = new URL('../supabase/migrations/', import.meta.url);
const client = await connect(requireEnv('MIGRATION_DATABASE_URL'));

try {
  await client.query('select pg_advisory_lock(727274)');
  await client.query(`
    create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (
      version text primary key, statements text[], name text);
  `);
  const history = await client.query('select version from supabase_migrations.schema_migrations');
  const done = new Set(history.rows.map((r) => r.version));
  let applied = 0;
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    const match = /^(\d{14})_(.+)\.sql$/.exec(file);
    if (!match) throw new Error(`Unexpected migration file name: ${file}`);
    const [, version, name] = match;
    if (done.has(version)) continue;
    const sql = readFileSync(new URL(file, dir), 'utf8');
    await client.query('begin');
    try {
      await client.query(sql);
      await client.query(
        'insert into supabase_migrations.schema_migrations (version, statements, name) values ($1, $2, $3)',
        [version, [sql], name],
      );
      await client.query('commit');
    } catch (error) {
      await client.query('rollback');
      throw error;
    }
    applied += 1;
    console.log(`applied ${file}`);
  }
  console.log(applied === 0 ? 'no pending migrations' : `${applied} migration(s) applied`);
} finally {
  await client.end();
}
