// Local development only: lets app_user log in with the password in DATABASE_URL.
import { connect, requireEnv, requireLocal } from './lib/db.mjs';

const admin = requireLocal(requireEnv('MIGRATION_DATABASE_URL'));
const password = new URL(requireLocal(requireEnv('DATABASE_URL'))).password;
if (!password) throw new Error('DATABASE_URL needs a password for app_user.');

const client = await connect(admin);
try {
  const { rows } = await client.query('select quote_literal($1) as p', [
    decodeURIComponent(password),
  ]);
  await client.query(`alter role app_user login password ${rows[0].p}`);
  console.log('app_user can now log in locally');
} finally {
  await client.end();
}
