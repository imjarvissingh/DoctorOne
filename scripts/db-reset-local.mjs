// Empties a LOCAL database, then rebuilds it from the migrations and sample data. For tests.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { connect, requireEnv, requireLocal } from './lib/db.mjs';

const client = await connect(requireLocal(requireEnv('MIGRATION_DATABASE_URL')));
await client.query(`drop schema if exists directory, moderation, identity, history, verification,
  knowledge, supabase_migrations cascade`);
await client.end();
for (const script of ['db-migrate.mjs', 'db-local-setup.mjs', 'db-seed-synthetic.mjs']) {
  execFileSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url))], {
    stdio: 'inherit',
  });
}
