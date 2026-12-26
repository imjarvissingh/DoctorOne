// Creates a reviewer account. Set REVIEWER_EMAIL and REVIEWER_PASSWORD in your shell.
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { connect, requireEnv } from './lib/db.mjs';

const email = requireEnv('REVIEWER_EMAIL').trim().toLowerCase();
const password = requireEnv('REVIEWER_PASSWORD');
if (password.length < 12) throw new Error('Use at least 12 characters for a reviewer.');

// Same format as the API's password hashing.
const salt = randomBytes(16);
const derived = scryptSync(password.normalize('NFKC'), salt, 32, {
  N: 2 ** 15,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
});
const hash = `scrypt$${salt.toString('base64')}$${derived.toString('base64')}`;

const client = await connect(requireEnv('MIGRATION_DATABASE_URL'));
try {
  await client.query(
    `insert into identity.account (id, email, password_hash, role, adult_confirmed_at)
     values ($1, $2, $3, 'reviewer', now())`,
    [randomUUID(), email, hash],
  );
  console.log('reviewer created');
} finally {
  await client.end();
}
