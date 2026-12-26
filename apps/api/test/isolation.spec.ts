/** Database isolation cases D1 to D7 from docs/TESTING.md, run as the runtime role. */
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { APP_URL, owner, resetDatabase } from './helpers';

const [alice, bob, carer, reviewer] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
let db: Client;

async function as<T>(
  actor: string,
  work: () => Promise<T>,
  end = 'commit',
  secondFactor = 'on',
): Promise<T> {
  await db.query('begin');
  try {
    await db.query(
      `select set_config('app.actor_id', $1, true), set_config('app.second_factor', $2, true)`,
      [actor, secondFactor],
    );
    const result = await work();
    await db.query(end);
    return result;
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
}
const history = async (of?: string) =>
  (
    await db.query(
      `select account_id from history.session ${of ? 'where account_id = $1' : ''}`,
      of ? [of] : [],
    )
  ).rows;

beforeAll(async () => {
  await resetDatabase();
  await owner(async (admin) => {
    for (const [id, role] of [
      [alice, 'patient'],
      [bob, 'patient'],
      [carer, 'caregiver'],
      [reviewer, 'reviewer'],
    ]) {
      await admin.query(
        `insert into identity.account
           (id, email, password_hash, role, adult_confirmed_at, email_verified_at)
         values ($1, $2, 'unused', $3, now(), now())`,
        [id, `${id}@example.test`, role],
      );
    }
    for (const id of [alice, bob]) {
      await admin.query('insert into history.consent (account_id) values ($1)', [id]);
      await admin.query(
        `insert into history.session (id, account_id, kind) values ($1, $2, 'test')`,
        [randomUUID(), id],
      );
    }
  });
  db = new Client({ connectionString: APP_URL });
  await db.connect();
});
afterAll(() => db.end());

const grant = (days: number) =>
  as(alice, () =>
    db.query(
      `insert into history.delegation (id, subject_id, delegate_id, subject_email, delegate_email,
         scope, purpose, legal_basis, expires_at)
       values ($1, $2, $3, 'a@example.test', 'c@example.test', 'history:read', 'family_support',
         'consent', clock_timestamp() + make_interval(secs => $4))`,
      [randomUUID(), alice, carer, days],
    ),
  );

it('D1: another person sees no history rows', async () => {
  expect(await as(bob, () => history(alice))).toEqual([]);
  expect(await as(alice, () => history())).toEqual([{ account_id: alice }]);
});

it('D2: foreign inserts and ownership transfers are denied', async () => {
  await expect(
    as(bob, () =>
      db.query(`insert into history.session (id, account_id, kind) values ($1, $2, 'x')`, [
        randomUUID(),
        alice,
      ]),
    ),
  ).rejects.toThrow(/row-level security/);
  await expect(
    as(alice, () => db.query('update history.session set account_id = $1', [bob])),
  ).rejects.toThrow(/permission denied/);
});

it('D3: nothing leaks to the next transaction on the same connection', async () => {
  await as(alice, () => history());
  expect(await history()).toEqual([]);
  await as(alice, () => history(), 'rollback');
  expect(await history()).toEqual([]);
});

it('D4: anonymous, malformed and absent actors see nothing', async () => {
  for (const actor of ['', 'not-a-uuid', randomUUID()]) {
    expect(await as(actor, () => history())).toEqual([]);
    const accounts = await as(actor, () => db.query('select id from identity.account'));
    expect(accounts.rows).toEqual([]);
  }
});

it('D5: delegation is scoped, and expiry and revocation end it', async () => {
  await grant(60);
  expect(await as(carer, () => history())).toEqual([{ account_id: alice }]);
  await as(alice, () => db.query('update history.delegation set revoked_at = now()'));
  expect(await as(carer, () => history())).toEqual([]);
  await grant(1);
  await new Promise((resolve) => setTimeout(resolve, 1200));
  expect(await as(carer, () => history())).toEqual([]);
});

it('D5: a revocation waits for a delegated read already running', async () => {
  await grant(60);
  const second = new Client({ connectionString: APP_URL });
  await second.connect();
  await db.query('begin');
  await db.query(`select set_config('app.actor_id', $1, true)`, [carer]);
  expect((await db.query('select history.lock_delegation($1) as ok', [alice])).rows[0].ok).toBe(
    true,
  );
  await second.query('begin');
  await second.query(`select set_config('app.actor_id', $1, true)`, [alice]);
  await second.query(`set local lock_timeout = '300ms'`);
  await expect(
    second.query('update history.delegation set revoked_at = now() where revoked_at is null'),
  ).rejects.toThrow(/lock timeout/);
  await second.query('rollback');
  await db.query('commit');
  await second.end();
});

it('D6: only a live reviewer can use review functions and read documents', async () => {
  const decide = () => db.query('select verification.decide_claim($1, true)', [randomUUID()]);
  await expect(as(bob, decide)).rejects.toThrow(/reviewer required/);
  // A reviewer who has given only the password is not yet a reviewer.
  await expect(as(reviewer, decide, 'commit', 'off')).rejects.toThrow(/reviewer required/);
  await as(reviewer, decide);
  await owner((admin) =>
    admin.query('update identity.account set disabled_at = now() where id = $1', [reviewer]),
  );
  await expect(as(reviewer, decide)).rejects.toThrow(/reviewer required/);
});

it('D7: the runtime role cannot take over, change policies or write listings', async () => {
  for (const sql of [
    'set role doctorone_owner',
    'alter table history.session disable row level security',
    'drop policy own_claims on verification.claim',
    `update directory.site set verification_state = 'verified'`,
    'delete from identity.audit_event',
    'select * from identity.second_factor',
    'select * from identity.email_code',
    'update identity.account set email_verified_at = now()',
    `select identity.mark_session('\\x00')`,
    `select verification.apply_listing(null, null, '{}'::jsonb, true, null)`,
  ]) {
    await expect(db.query(sql)).rejects.toThrow(/permission denied|must be owner/);
  }
  const role = await db.query(
    `select rolsuper, rolbypassrls, rolinherit from pg_roles where rolname = current_user`,
  );
  expect(role.rows[0]).toEqual({ rolsuper: false, rolbypassrls: false, rolinherit: false });
});
