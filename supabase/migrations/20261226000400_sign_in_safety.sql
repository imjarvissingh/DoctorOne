-- Email verification for new accounts and a second sign-in step for reviewers.
-- app_user has no direct access to the new tables. Every function below acts only on the account
-- the API has bound to the transaction, so one person can never touch another person's codes.

alter table identity.account add column email_verified_at timestamptz;
-- Set when this session passed the second step. Rotating the token keeps the original time.
alter table identity.session add column second_factor_at timestamptz;

-- One short-lived emailed code per account and purpose. Only a hash is kept.
create table identity.email_code (
  account_id uuid not null references identity.account (id) on delete cascade,
  purpose text not null check (purpose in ('verify_email', 'set_up_second_factor')),
  code_hash bytea not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  sent_at timestamptz not null default now(),
  window_start timestamptz not null default now(),
  sent_in_window integer not null default 1,
  primary key (account_id, purpose)
);

-- Authenticator-app secret, encrypted by the API with a key the database never sees.
create table identity.second_factor (
  account_id uuid primary key references identity.account (id) on delete cascade,
  secret bytea not null,
  confirmed_at timestamptz,
  -- The last accepted 30-second step, so a code cannot be used twice.
  last_step bigint not null default 0,
  failed integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table identity.recovery_code (
  account_id uuid not null references identity.second_factor (account_id) on delete cascade,
  code_hash bytea not null,
  used_at timestamptz,
  primary key (account_id, code_hash)
);

do $$
declare
  t text;
begin
  foreach t in array array['identity.email_code', 'identity.second_factor', 'identity.recovery_code']
  loop
    execute format('alter table %s enable row level security', t);
    execute format('alter table %s force row level security', t);
    execute format(
      'create policy owner_all on %s to %I using (true) with check (true)', t, current_user);
  end loop;
end
$$;

-- A role only counts once the account is fully signed in: reviewers need the second step, everyone
-- else needs a verified email address.
create or replace function identity.actor_role() returns text
  language sql stable security definer set search_path = identity, pg_temp as
$$
  select role from identity.account
  where id = identity.actor_id() and disabled_at is null
    and case
      when role = 'reviewer' then current_setting('app.second_factor', true) = 'on'
      else email_verified_at is not null
    end
$$;

-- An address nobody verified within a day is free again, so it cannot be held against its owner.
create or replace function identity.create_account(p_id uuid, p_email text, p_hash text, p_role text)
  returns boolean
  language plpgsql security definer set search_path = identity, pg_temp as
$$
begin
  if p_role = 'reviewer' then
    raise exception 'reviewers are created by an operator';
  end if;
  delete from identity.account a
  where a.email = p_email and a.email_verified_at is null and a.role <> 'reviewer'
    and a.disabled_at is null and a.created_at < now() - interval '24 hours'
    and not exists (select 1 from verification.claim c where c.account_id = a.id)
    and not exists (select 1 from verification.provider_owner o where o.account_id = a.id);
  insert into identity.account (id, email, password_hash, role, adult_confirmed_at)
  values (p_id, p_email, p_hash, p_role, now())
  on conflict (email) do nothing;
  return found;
end
$$;

drop function identity.find_login(text);
create function identity.find_login(p_email text)
  returns table (id uuid, password_hash text, role text, email_verified boolean,
                 second_factor_enrolled boolean)
  language sql stable security definer set search_path = identity, pg_temp as
$$
  select a.id, a.password_hash, a.role, a.email_verified_at is not null,
         exists (select 1 from identity.second_factor f
                 where f.account_id = a.id and f.confirmed_at is not null)
  from identity.account a where a.email = p_email and a.disabled_at is null
$$;

drop function identity.create_session(uuid, uuid, uuid, bytea, timestamptz);
create function identity.create_session(p_id uuid, p_account uuid, p_family uuid, p_hash bytea,
                                        p_expires timestamptz, p_second_factor_at timestamptz)
  returns void
  language sql security definer set search_path = identity, pg_temp as
$$
  insert into identity.session (id, account_id, family_id, token_hash, expires_at, second_factor_at)
  values (p_id, p_account, p_family, p_hash, p_expires, p_second_factor_at)
$$;

-- The second step is good for 12 hours, however often the token is rotated.
drop function identity.resolve_session(bytea);
create function identity.resolve_session(p_hash bytea)
  returns table (account_id uuid, role text, email text, family_id uuid, usable boolean,
                 revoked boolean, email_verified boolean, second_factor_enrolled boolean,
                 second_factor_at timestamptz, second_factor_passed boolean)
  language sql stable security definer set search_path = identity, pg_temp as
$$
  select a.id, a.role, a.email, s.family_id,
         (s.revoked_at is null and s.expires_at > now() and a.disabled_at is null),
         s.revoked_at is not null,
         a.email_verified_at is not null,
         exists (select 1 from identity.second_factor f
                 where f.account_id = a.id and f.confirmed_at is not null),
         s.second_factor_at,
         coalesce(s.second_factor_at > now() - interval '12 hours', false)
  from identity.session s join identity.account a on a.id = s.account_id
  where s.token_hash = p_hash
$$;

-- Access is only ever given to an address its owner has proved.
create or replace function identity.find_delegate(p_email text) returns uuid
  language sql stable security definer set search_path = identity, pg_temp as
$$
  select id from identity.account
  where email = p_email and disabled_at is null and role in ('patient', 'caregiver')
    and email_verified_at is not null
    and identity.actor_id() is not null and id <> identity.actor_id()
$$;

-- Stores a new emailed code. False when one was sent in the last minute, or five in the last day.
-- With five tries a code, that is at most 25 guesses a day at one account.
create function identity.issue_email_code(p_purpose text, p_hash bytea) returns boolean
  language plpgsql security definer set search_path = identity, pg_temp as
$$
declare
  v_id uuid := identity.actor_id();
begin
  if v_id is null then
    raise exception 'no actor' using errcode = '42501';
  end if;
  insert into identity.email_code as c (account_id, purpose, code_hash, expires_at)
  values (v_id, p_purpose, p_hash, now() + interval '30 minutes')
  on conflict (account_id, purpose) do update set
    code_hash = excluded.code_hash,
    expires_at = excluded.expires_at,
    attempts = 0,
    sent_at = now(),
    window_start = case when c.window_start <= now() - interval '1 day'
                        then now() else c.window_start end,
    sent_in_window = case when c.window_start <= now() - interval '1 day'
                          then 1 else c.sent_in_window + 1 end
  where c.sent_at <= now() - interval '1 minute'
    and (c.window_start <= now() - interval '1 day' or c.sent_in_window < 5);
  return found;
end
$$;

-- Checks a code and uses it up. Each code allows five tries. The caller must commit on false, or
-- the try is not counted.
create function identity.use_email_code(p_purpose text, p_hash bytea) returns boolean
  language plpgsql security definer set search_path = identity, pg_temp as
$$
declare
  v_code identity.email_code%rowtype;
begin
  select * into v_code from identity.email_code
  where account_id = identity.actor_id() and purpose = p_purpose for update;
  if not found or v_code.expires_at <= now() or v_code.attempts >= 5 then
    return false;
  end if;
  if v_code.code_hash <> p_hash then
    update identity.email_code set attempts = attempts + 1
    where account_id = v_code.account_id and purpose = p_purpose;
    return false;
  end if;
  -- Kept, expired, so the daily send limit still applies.
  update identity.email_code set expires_at = now()
  where account_id = v_code.account_id and purpose = p_purpose;
  update identity.account set email_verified_at = coalesce(email_verified_at, now())
  where id = v_code.account_id;
  return true;
end
$$;

-- Saves an unconfirmed secret for a reviewer. A confirmed one is replaced only by an operator.
create function identity.start_second_factor(p_secret bytea) returns boolean
  language plpgsql security definer set search_path = identity, pg_temp as
$$
declare
  v_id uuid := identity.actor_id();
begin
  if not exists (select 1 from identity.account
                 where id = v_id and role = 'reviewer' and disabled_at is null) then
    raise exception 'reviewer required' using errcode = '42501';
  end if;
  insert into identity.second_factor as f (account_id, secret) values (v_id, p_secret)
  on conflict (account_id) do update set secret = excluded.secret
  where f.confirmed_at is null;
  return found;
end
$$;

-- Locks the row until the transaction ends, so parallel guesses are counted one at a time.
create function identity.lock_second_factor()
  returns table (secret bytea, confirmed boolean, last_step bigint, locked boolean)
  language sql security definer set search_path = identity, pg_temp as
$$
  select secret, confirmed_at is not null, last_step, coalesce(locked_until > now(), false)
  from identity.second_factor where account_id = identity.actor_id() for update
$$;

-- Every fifth wrong code in a row locks the second step: 15 minutes, then twice as long each time,
-- up to a day. Only a right code resets the count.
create function identity.fail_second_factor() returns void
  language sql security definer set search_path = identity, pg_temp as
$$
  update identity.second_factor set
    failed = failed + 1,
    locked_until = case
      when (failed + 1) % 5 = 0 then
        now() + least(interval '15 minutes' * power(2, least((failed + 1) / 5 - 1, 10)),
                      interval '24 hours')
      else locked_until
    end
  where account_id = identity.actor_id()
$$;

create function identity.mark_session(p_token_hash bytea) returns void
  language sql security definer set search_path = identity, pg_temp as
$$
  update identity.session set second_factor_at = now()
  where token_hash = p_token_hash and account_id = identity.actor_id() and revoked_at is null
$$;
revoke all on function identity.mark_session(bytea) from public;

-- The API has checked the code against the secret before calling this.
create function identity.pass_second_factor(p_token_hash bytea, p_step bigint) returns boolean
  language plpgsql security definer set search_path = identity, pg_temp as
$$
begin
  update identity.second_factor set last_step = p_step, failed = 0
  where account_id = identity.actor_id() and confirmed_at is not null and last_step < p_step;
  if not found then
    return false;
  end if;
  perform identity.mark_session(p_token_hash);
  return true;
end
$$;

create function identity.confirm_second_factor(p_token_hash bytea, p_step bigint,
                                               p_recovery bytea[]) returns boolean
  language plpgsql security definer set search_path = identity, pg_temp as
$$
declare
  v_id uuid := identity.actor_id();
begin
  update identity.second_factor set confirmed_at = now(), last_step = p_step, failed = 0
  where account_id = v_id and confirmed_at is null;
  if not found then
    return false;
  end if;
  insert into identity.recovery_code (account_id, code_hash) select v_id, unnest(p_recovery);
  perform identity.mark_session(p_token_hash);
  insert into identity.audit_event (actor_id, action, target_id)
  values (v_id, 'second_factor.enrol', v_id);
  return true;
end
$$;

create function identity.use_recovery_code(p_token_hash bytea, p_hash bytea) returns boolean
  language plpgsql security definer set search_path = identity, pg_temp as
$$
declare
  v_id uuid := identity.actor_id();
begin
  update identity.recovery_code set used_at = now()
  where account_id = v_id and code_hash = p_hash and used_at is null;
  if not found then
    return false;
  end if;
  update identity.second_factor set failed = 0 where account_id = v_id;
  perform identity.mark_session(p_token_hash);
  insert into identity.audit_event (actor_id, action, target_id)
  values (v_id, 'second_factor.recovery_code', v_id);
  return true;
end
$$;
