// For a reviewer who has lost the authenticator and the recovery codes. Removes both and signs the
// account out, so the reviewer sets the step up again. Set REVIEWER_EMAIL in your shell.
import { connect, requireEnv } from './lib/db.mjs';

const email = requireEnv('REVIEWER_EMAIL').trim().toLowerCase();
const client = await connect(requireEnv('MIGRATION_DATABASE_URL'));
try {
  await client.query('begin');
  const found = await client.query(
    `select id from identity.account where email = $1 and role = 'reviewer'`,
    [email],
  );
  if (!found.rows[0]) throw new Error('No reviewer has that email address.');
  const { id } = found.rows[0];
  await client.query('delete from identity.second_factor where account_id = $1', [id]);
  await client.query('delete from identity.session where account_id = $1', [id]);
  await client.query(
    `insert into identity.audit_event (actor_id, action, target_id)
     values ($1, 'second_factor.reset', $1)`,
    [id],
  );
  await client.query('commit');
  console.log('second sign-in step removed');
} finally {
  await client.end();
}
