-- Optional accounts, opt-in history, delegation, provider claims, review and condition pages.
-- The API binds the verified actor per transaction with set_config('app.actor_id', ..., true).

create schema identity;
create schema history;
create schema verification;
create schema knowledge;

create table identity.account (
  id uuid primary key,
  email text not null unique check (email = lower(email) and length(email) between 3 and 254),
  password_hash text not null,
  role text not null check (role in ('patient', 'caregiver', 'doctor', 'hospital', 'reviewer')),
  adult_confirmed_at timestamptz not null,
  disabled_at timestamptz,
  created_at timestamptz not null default now()
);

create table identity.session (
  id uuid primary key,
  account_id uuid not null references identity.account (id) on delete cascade,
  family_id uuid not null,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index session_family_idx on identity.session (family_id);

-- Kept after erasure so a restored backup can be cleaned again before it serves traffic.
create table identity.erasure_tombstone (
  account_id uuid primary key,
  erased_at timestamptz not null default now()
);

-- Append-only for the application: it can insert, never change or remove.
create table identity.audit_event (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid not null,
  action text not null,
  target_id uuid
);

create function identity.actor_id() returns uuid
  language sql stable as
$$
  select case
    when current_setting('app.actor_id', true) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then current_setting('app.actor_id', true)::uuid
  end
$$;

-- Live check: the role comes from the account row, never from anything the request sent.
create function identity.actor_role() returns text
  language sql stable security definer set search_path = identity, pg_temp as
$$
  select role from identity.account where id = identity.actor_id() and disabled_at is null
$$;

create function identity.create_account(p_id uuid, p_email text, p_hash text, p_role text)
  returns boolean
  language plpgsql security definer set search_path = identity, pg_temp as
$$
begin
  if p_role = 'reviewer' then
    raise exception 'reviewers are created by an operator';
  end if;
  insert into identity.account (id, email, password_hash, role, adult_confirmed_at)
  values (p_id, p_email, p_hash, p_role, now())
  on conflict (email) do nothing;
  return found;
end
$$;

create function identity.find_login(p_email text)
  returns table (id uuid, password_hash text, role text)
  language sql stable security definer set search_path = identity, pg_temp as
$$
  select id, password_hash, role from identity.account where email = p_email and disabled_at is null
$$;

create function identity.create_session(p_id uuid, p_account uuid, p_family uuid, p_hash bytea, p_expires timestamptz)
  returns void
  language sql security definer set search_path = identity, pg_temp as
$$
  insert into identity.session (id, account_id, family_id, token_hash, expires_at)
  values (p_id, p_account, p_family, p_hash, p_expires)
$$;

create function identity.resolve_session(p_hash bytea)
  returns table (account_id uuid, role text, email text, family_id uuid, usable boolean, revoked boolean)
  language sql stable security definer set search_path = identity, pg_temp as
$$
  select a.id, a.role, a.email, s.family_id,
         (s.revoked_at is null and s.expires_at > now() and a.disabled_at is null),
         s.revoked_at is not null
  from identity.session s join identity.account a on a.id = s.account_id
  where s.token_hash = p_hash
$$;

create function identity.revoke_token(p_hash bytea) returns boolean
  language plpgsql security definer set search_path = identity, pg_temp as
$$
begin
  update identity.session set revoked_at = now() where token_hash = p_hash and revoked_at is null;
  return found;
end
$$;

create function identity.revoke_family(p_family uuid) returns void
  language sql security definer set search_path = identity, pg_temp as
$$
  update identity.session set revoked_at = now() where family_id = p_family and revoked_at is null
$$;

-- Used only to address a delegation to another person's account.
create function identity.find_delegate(p_email text) returns uuid
  language sql stable security definer set search_path = identity, pg_temp as
$$
  select id from identity.account
  where email = p_email and disabled_at is null and role in ('patient', 'caregiver')
    and identity.actor_id() is not null and id <> identity.actor_id()
$$;

create table history.consent (
  account_id uuid primary key references identity.account (id) on delete cascade,
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz
);

create table history.session (
  id uuid primary key,
  account_id uuid not null references identity.account (id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);
create index history_account_idx on history.session (account_id, created_at desc);

create table history.delegation (
  id uuid primary key,
  subject_id uuid not null references identity.account (id) on delete cascade,
  delegate_id uuid not null references identity.account (id) on delete cascade,
  subject_email text not null,
  delegate_email text not null,
  scope text not null check (scope = 'history:read'),
  purpose text not null check (purpose in ('care_coordination', 'family_support')),
  legal_basis text not null check (legal_basis in ('consent', 'guardian', 'legal_authority')),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (subject_id <> delegate_id)
);

-- Holds the grant row so a revocation waits for a delegated read that is already running.
create function history.lock_delegation(p_subject uuid) returns boolean
  language plpgsql security definer set search_path = history, pg_temp as
$$
begin
  perform 1 from history.delegation
  where subject_id = p_subject and delegate_id = identity.actor_id() and scope = 'history:read'
    and revoked_at is null and expires_at > clock_timestamp()
  for share;
  return found;
end
$$;

create table verification.claim (
  id uuid primary key,
  account_id uuid not null references identity.account (id) on delete cascade,
  kind text not null check (kind in ('new_listing', 'claim', 'edit')),
  provider_id uuid references directory.provider (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create index claim_pending_idx on verification.claim (created_at) where status = 'pending';

-- Private credential files. Never exposed by URL; only a live reviewer can read them.
create table verification.document (
  id uuid primary key,
  claim_id uuid not null references verification.claim (id) on delete cascade,
  media_type text not null check (media_type in ('application/pdf', 'image/png', 'image/jpeg')),
  size_bytes integer not null check (size_bytes between 1 and 1048576),
  content bytea not null,
  created_at timestamptz not null default now()
);

create table verification.provider_owner (
  provider_id uuid primary key references directory.provider (id) on delete cascade,
  account_id uuid not null references identity.account (id) on delete cascade,
  granted_at timestamptz not null default now()
);

-- Condition pages stay unpublished without a licence and a clinical approval (PRD P02).
create table knowledge.condition (
  slug text not null check (slug ~ '^[a-z][a-z0-9-]{1,79}$'),
  locale text not null check (locale in ('en', 'hi')),
  title text not null,
  body text not null,
  licence_ref text,
  attribution text,
  source_url text,
  source_as_of date,
  clinical_approval_ref text,
  is_synthetic boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published', 'withdrawn')),
  updated_at timestamptz not null default now(),
  primary key (slug, locale),
  check (status <> 'published' or (
    licence_ref is not null and clinical_approval_ref is not null and not is_synthetic))
);

-- Applicants cannot read other people's ownership rows, so this answers only yes or no.
create function verification.has_owner(p_provider uuid) returns boolean
  language sql stable security definer set search_path = verification, pg_temp as
$$
  select exists (select 1 from verification.provider_owner where provider_id = p_provider)
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'identity.account', 'identity.session', 'identity.erasure_tombstone', 'identity.audit_event',
    'history.consent', 'history.session', 'history.delegation', 'verification.claim',
    'verification.document', 'verification.provider_owner', 'knowledge.condition']
  loop
    execute format('alter table %s enable row level security', t);
    execute format('alter table %s force row level security', t);
    execute format(
      'create policy owner_all on %s to %I using (true) with check (true)', t, current_user);
  end loop;
end
$$;

create policy own_account on identity.account for select to app_user
  using (id = identity.actor_id());

create policy write_audit on identity.audit_event for insert to app_user
  with check (actor_id = identity.actor_id());

create policy own_consent on history.consent to app_user
  using (account_id = identity.actor_id()) with check (account_id = identity.actor_id());

create policy read_history on history.session for select to app_user
  using (
    account_id = identity.actor_id()
    or exists (
      select 1 from history.delegation d
      where d.subject_id = session.account_id
        and d.delegate_id = identity.actor_id()
        and d.scope = 'history:read'
        and d.revoked_at is null
        and d.expires_at > clock_timestamp()
    )
  );
create policy add_history on history.session for insert to app_user
  with check (
    account_id = identity.actor_id()
    and exists (
      select 1 from history.consent c
      where c.account_id = identity.actor_id() and c.withdrawn_at is null
    )
  );
create policy remove_history on history.session for delete to app_user
  using (account_id = identity.actor_id());

create policy see_delegation on history.delegation for select to app_user
  using (subject_id = identity.actor_id() or delegate_id = identity.actor_id());
create policy grant_delegation on history.delegation for insert to app_user
  with check (subject_id = identity.actor_id() and revoked_at is null);
create policy revoke_delegation on history.delegation for update to app_user
  using (subject_id = identity.actor_id()) with check (subject_id = identity.actor_id());

create policy own_claims on verification.claim for select to app_user
  using (account_id = identity.actor_id() or identity.actor_role() = 'reviewer');
create policy submit_claim on verification.claim for insert to app_user
  with check (
    account_id = identity.actor_id()
    and identity.actor_role() in ('doctor', 'hospital')
    and status = 'pending'
    and (kind <> 'claim' or not verification.has_owner(claim.provider_id))
    and (kind <> 'edit' or exists (
      select 1 from verification.provider_owner o
      where o.provider_id = claim.provider_id and o.account_id = identity.actor_id()))
  );

create policy add_document on verification.document for insert to app_user
  with check (exists (
    select 1 from verification.claim c
    where c.id = document.claim_id and c.account_id = identity.actor_id() and c.status = 'pending'));
create policy review_document on verification.document for select to app_user
  using (identity.actor_role() = 'reviewer');
-- Owners may count their own uploads (never needed by reviewers-only download).
create policy own_document on verification.document for select to app_user
  using (exists (
    select 1 from verification.claim c
    where c.id = document.claim_id and c.account_id = identity.actor_id()));

create policy own_providers on verification.provider_owner for select to app_user
  using (account_id = identity.actor_id() or identity.actor_role() = 'reviewer');

create policy published_condition on knowledge.condition for select to app_user
  using (status = 'published' and not is_synthetic);
-- Unreviewed imports are visible to reviewers only.
create policy review_condition on knowledge.condition for select to app_user
  using (identity.actor_role() = 'reviewer');

-- Reviewers and listing owners can read listings in any state.
create policy review_site on directory.site for select to app_user
  using (identity.actor_role() = 'reviewer' or exists (
    select 1 from verification.provider_owner o
    where o.provider_id = site.provider_id and o.account_id = identity.actor_id()));
create policy review_provider on directory.provider for select to app_user
  using (identity.actor_role() = 'reviewer' or exists (
    select 1 from verification.provider_owner o
    where o.provider_id = provider.id and o.account_id = identity.actor_id()));
create policy review_reports on moderation.listing_report for select to app_user
  using (identity.actor_role() = 'reviewer');

-- Writes to published listings happen only inside these reviewer-checked functions.
create function verification.require_reviewer() returns uuid
  language plpgsql stable security definer set search_path = identity, pg_temp as
$$
begin
  if identity.actor_role() is distinct from 'reviewer' then
    raise exception 'reviewer required' using errcode = '42501';
  end if;
  return identity.actor_id();
end
$$;

create function verification.apply_listing(p_provider uuid, p_site uuid, p jsonb, p_new boolean, p_reviewer uuid)
  returns void
  language plpgsql security definer
  set search_path = directory, public, pg_temp as
$$
declare
  v_provider jsonb := p -> 'provider';
  v_site jsonb := p -> 'site';
  v_point geography := st_setsrid(st_makepoint(
    (p -> 'site' ->> 'lng')::float8, (p -> 'site' ->> 'lat')::float8), 4326)::geography;
begin
  if p_new then
    insert into directory.provider (id, type, name_en, name_hi, languages)
    values (p_provider, v_provider ->> 'type', v_provider ->> 'nameEn', v_provider ->> 'nameHi',
            array(select jsonb_array_elements_text(v_provider -> 'languages')));
    insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi,
      city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at)
    values (p_site, p_provider, v_site ->> 'nameEn', v_site ->> 'nameHi', v_site ->> 'addressEn',
      v_site ->> 'addressHi', v_site ->> 'cityCode', v_site ->> 'cityEn', v_site ->> 'cityHi',
      v_point, (v_site ->> 'government')::boolean, v_site ->> 'phone', 'verified', now());
  else
    update directory.provider set name_en = v_provider ->> 'nameEn', name_hi = v_provider ->> 'nameHi',
      languages = array(select jsonb_array_elements_text(v_provider -> 'languages'))
    where id = p_provider;
    update directory.site set name_en = v_site ->> 'nameEn', name_hi = v_site ->> 'nameHi',
      address_en = v_site ->> 'addressEn', address_hi = v_site ->> 'addressHi',
      city_code = v_site ->> 'cityCode', city_en = v_site ->> 'cityEn', city_hi = v_site ->> 'cityHi',
      location = v_point, government = (v_site ->> 'government')::boolean, phone = v_site ->> 'phone',
      verification_state = 'verified', last_verified_at = now()
    where id = p_site and provider_id = p_provider;
    delete from directory.service where site_id = p_site;
    delete from directory.site_treatment where site_id = p_site;
  end if;

  insert into directory.service (site_id, specialty_code)
  select p_site, jsonb_array_elements_text(p -> 'specialties');
  insert into directory.site_treatment (site_id, treatment_code)
  select p_site, jsonb_array_elements_text(p -> 'treatments');

  insert into directory.verification_event (site_id, state, reviewer)
  values (p_site, 'verified', p_reviewer::text);
  insert into directory.field_provenance
    (entity_type, entity_id, field, source, authority, rights, version, retrieved_at, reviewer)
  select 'site', p_site, f, 'provider submission', 'manual review', 'submitted by the account holder',
         clock_timestamp()::text, now(), p_reviewer::text
  from jsonb_object_keys(v_site) as f;
end
$$;
revoke all on function verification.apply_listing(uuid, uuid, jsonb, boolean, uuid) from public;

create function verification.decide_claim(p_claim uuid, p_approve boolean) returns boolean
  language plpgsql security definer set search_path = verification, pg_temp as
$$
declare
  v_reviewer uuid := verification.require_reviewer();
  v_claim verification.claim%rowtype;
  v_provider uuid;
  v_site uuid;
begin
  select * into v_claim from verification.claim where id = p_claim and status = 'pending' for update;
  if not found then
    return false;
  end if;
  if v_claim.account_id = v_reviewer then
    raise exception 'reviewers cannot decide their own claim' using errcode = '42501';
  end if;
  v_provider := v_claim.provider_id;

  if p_approve then
    if v_claim.kind = 'new_listing' then
      v_provider := gen_random_uuid();
      perform verification.apply_listing(v_provider, gen_random_uuid(), v_claim.payload, true, v_reviewer);
    elsif v_claim.kind = 'edit' then
      if not exists (select 1 from verification.provider_owner
                     where provider_id = v_provider and account_id = v_claim.account_id) then
        return false;
      end if;
      v_site := (v_claim.payload ->> 'siteId')::uuid;
      if not exists (select 1 from directory.site where id = v_site and provider_id = v_provider) then
        return false;
      end if;
      perform verification.apply_listing(v_provider, v_site, v_claim.payload, false, v_reviewer);
    end if;
    -- A listing has one owner, and an approval never moves it to someone else.
    insert into verification.provider_owner (provider_id, account_id)
    values (v_provider, v_claim.account_id)
    on conflict (provider_id) do nothing;
    if not exists (select 1 from verification.provider_owner
                   where provider_id = v_provider and account_id = v_claim.account_id) then
      return false;
    end if;
  end if;

  update verification.claim
  set status = case when p_approve then 'approved' else 'rejected' end,
      provider_id = v_provider, decided_at = now(), decided_by = v_reviewer
  where id = p_claim;
  insert into identity.audit_event (actor_id, action, target_id)
  values (v_reviewer, case when p_approve then 'claim.approve' else 'claim.reject' end, p_claim);
  return true;
end
$$;

create function verification.set_site_state(p_site uuid, p_state text) returns boolean
  language plpgsql security definer set search_path = directory, pg_temp as
$$
declare
  v_reviewer uuid := verification.require_reviewer();
begin
  if p_state not in ('verified', 'stale', 'revoked') then
    raise exception 'unsupported state';
  end if;
  update directory.site
  set verification_state = p_state,
      last_verified_at = case when p_state = 'verified' then now() else last_verified_at end
  where id = p_site;
  if not found then
    return false;
  end if;
  insert into directory.verification_event (site_id, state, reviewer)
  values (p_site, p_state, v_reviewer::text);
  insert into identity.audit_event (actor_id, action, target_id)
  values (v_reviewer, 'site.' || p_state, p_site);
  return true;
end
$$;

create function moderation.decide_report(p_report uuid, p_status text) returns boolean
  language plpgsql security definer set search_path = moderation, pg_temp as
$$
declare
  v_reviewer uuid := verification.require_reviewer();
begin
  update moderation.listing_report set status = p_status where id = p_report and status = 'pending';
  if not found then
    return false;
  end if;
  insert into identity.audit_event (actor_id, action, target_id)
  values (v_reviewer, 'report.' || p_status, p_report);
  return true;
end
$$;

-- A doctor's own listing is personal data, so it stops being public with the account. Used on
-- erasure, and again when erasures are replayed on a restored database. Not callable by the API.
create function identity.hide_doctor_listings(p_account uuid) returns void
  language sql security definer set search_path = identity, pg_temp as
$$
  with hidden as (
    update directory.site s set verification_state = 'revoked'
    from directory.provider p, verification.provider_owner o
    where s.provider_id = p.id and p.type = 'doctor'
      and o.provider_id = p.id and o.account_id = p_account
    returning s.id
  )
  insert into directory.verification_event (site_id, state) select id, 'revoked' from hidden
$$;
revoke all on function identity.hide_doctor_listings(uuid) from public;

create function identity.erase_self() returns void
  language plpgsql security definer set search_path = identity, pg_temp as
$$
declare
  v_id uuid := identity.actor_id();
begin
  if v_id is null then
    raise exception 'no actor' using errcode = '42501';
  end if;
  insert into identity.erasure_tombstone (account_id) values (v_id) on conflict do nothing;
  perform identity.hide_doctor_listings(v_id);
  delete from identity.account where id = v_id;
end
$$;

grant usage on schema identity, history, verification, knowledge to app_user;
grant select on identity.account to app_user;
grant insert on identity.audit_event to app_user;
grant select, insert, update on history.consent to app_user;
grant select, insert, delete on history.session to app_user;
grant select, insert on history.delegation to app_user;
grant update (revoked_at) on history.delegation to app_user;
grant select, insert on verification.claim, verification.document to app_user;
grant select on verification.provider_owner to app_user;
grant select on knowledge.condition to app_user;
-- Row-level security lets only a live reviewer read reports.
grant select on moderation.listing_report to app_user;
