// Keeps deleted accounts deleted across restores: export the tombstones somewhere safe, and apply
// them to a restored database before it serves traffic.
import { readFileSync, writeFileSync } from 'node:fs';
import { args } from './lib/args.mjs';
import { connect, requireEnv } from './lib/db.mjs';

const values = args({ export: { type: 'string' }, apply: { type: 'string' } });
if (Boolean(values.export) === Boolean(values.apply)) {
  throw new Error('Give one of --export <file> or --apply <file>.');
}
const client = await connect(requireEnv('MIGRATION_DATABASE_URL'));
try {
  if (values.export) {
    const { rows } = await client.query('select account_id from identity.erasure_tombstone');
    writeFileSync(values.export, JSON.stringify(rows.map((r) => r.account_id)), { mode: 0o600 });
    console.log(`${rows.length} tombstones written`);
  } else {
    const ids = JSON.parse(readFileSync(values.apply, 'utf8'));
    await client.query('begin');
    await client.query(
      `insert into identity.erasure_tombstone (account_id)
       select unnest($1::uuid[]) on conflict do nothing`,
      [ids],
    );
    // Before the delete, which also removes the record of who owned each listing.
    await client.query(
      'select identity.hide_doctor_listings(id) from unnest($1::uuid[]) as erased(id)',
      [ids],
    );
    const removed = await client.query('delete from identity.account where id = any($1::uuid[])', [
      ids,
    ]);
    await client.query('commit');
    console.log(`${removed.rowCount} restored account(s) erased again`);
  }
} finally {
  await client.end();
}
