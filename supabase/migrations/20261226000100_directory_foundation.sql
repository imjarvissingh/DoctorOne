-- Directory foundation (OWN-001: this folder is the only reviewed SQL history).
-- Apply with one executor (`pnpm db:migrate`) as the migration owner. No runtime DDL.

create extension if not exists postgis;
create extension if not exists pg_trgm;

-- The API connects as app_user. Login and password are granted outside migrations.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_user') then
    create role app_user nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
  end if;
end
$$;

create schema directory;
create schema moderation;

create table directory.specialty (
  code text primary key check (code ~ '^[a-z][a-z0-9_-]{1,39}$'),
  name_en text not null,
  name_hi text not null
);

create table directory.treatment (
  code text primary key check (code ~ '^[a-z][a-z0-9_-]{1,39}$'),
  name_en text not null,
  name_hi text not null
);

-- No paid, sponsored or ranking-weight columns, by design (ADR-011).
create table directory.provider (
  id uuid primary key,
  type text not null check (type in ('doctor', 'hospital', 'clinic', 'phc', 'chc', 'jan_aushadhi')),
  name_en text not null check (length(name_en) between 2 and 160),
  name_hi text not null check (length(name_hi) between 2 and 160),
  languages text[] not null default '{}',
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create table directory.site (
  id uuid primary key,
  provider_id uuid not null references directory.provider (id) on delete cascade,
  name_en text not null,
  name_hi text not null,
  address_en text not null,
  address_hi text not null,
  city_code text not null check (city_code ~ '^[a-z][a-z0-9_-]{1,39}$'),
  city_en text not null,
  city_hi text not null,
  location geography (point, 4326) not null,
  government boolean not null default false,
  phone text,
  active boolean not null default true,
  verification_state text not null default 'self_reported'
    check (verification_state in ('self_reported', 'pending', 'verified', 'stale', 'revoked')),
  last_verified_at timestamptz,
  -- Set on records imported from an openly licensed directory; they stay unverified.
  source_name text,
  source_as_of date,
  source_key text unique,
  is_synthetic boolean not null default false,
  check (verification_state <> 'verified' or last_verified_at is not null)
);

create table directory.service (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references directory.site (id) on delete cascade,
  specialty_code text not null references directory.specialty (code),
  valid_from date not null default current_date,
  valid_to date check (valid_to is null or valid_to > valid_from),
  unique (site_id, specialty_code, valid_from)
);

create table directory.site_treatment (
  site_id uuid not null references directory.site (id) on delete cascade,
  treatment_code text not null references directory.treatment (code),
  primary key (site_id, treatment_code)
);

-- Source, rights and freshness for each published field (DATA.md).
create table directory.field_provenance (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('provider', 'site', 'service', 'site_treatment')),
  entity_id uuid not null,
  field text not null,
  source text not null,
  authority text not null,
  rights text not null,
  version text not null,
  retrieved_at timestamptz not null,
  reviewer text,
  unique (entity_type, entity_id, field, version)
);

create table directory.verification_event (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references directory.site (id) on delete cascade,
  state text not null check (state in ('self_reported', 'pending', 'verified', 'stale', 'revoked')),
  reviewer text,
  decided_at timestamptz not null default now()
);

-- One counter that changes with any listing change, so old page cursors can be refused.
create table directory.meta (
  only_row boolean primary key default true check (only_row),
  version bigint not null default 1
);
insert into directory.meta default values;

create function directory.bump_version() returns trigger
  language plpgsql security definer set search_path = directory, pg_temp as
$$
begin
  update directory.meta set version = version + 1;
  return null;
end
$$;

do $$
declare
  t text;
begin
  foreach t in array array['provider', 'site', 'service', 'site_treatment', 'specialty', 'treatment']
  loop
    execute format(
      'create trigger bump_version after insert or update or delete on directory.%I
       for each statement execute function directory.bump_version()', t);
  end loop;
end
$$;

create index provider_name_en_trgm on directory.provider using gin (name_en gin_trgm_ops);
create index provider_name_hi_trgm on directory.provider using gin (name_hi gin_trgm_ops);
create index site_location_gix on directory.site using gist (location);
create index site_city_idx on directory.site (city_code) where active and verification_state = 'verified';
create index site_provider_idx on directory.site (provider_id);
create index service_specialty_idx on directory.service (specialty_code, site_id);

create table moderation.listing_report (
  id uuid primary key,
  site_id uuid not null references directory.site (id) on delete cascade,
  reason text not null check (reason in (
    'wrong_address', 'wrong_phone', 'closed_or_moved', 'wrong_specialty', 'not_a_real_listing', 'other')),
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'dismissed')),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now()
);

-- Row-level security: deny by default, forced even for table owners.
do $$
declare
  t text;
begin
  foreach t in array array[
    'directory.specialty', 'directory.treatment', 'directory.provider', 'directory.site',
    'directory.service', 'directory.site_treatment', 'directory.field_provenance',
    'directory.verification_event', 'directory.meta', 'moderation.listing_report']
  loop
    execute format('alter table %s enable row level security', t);
    execute format('alter table %s force row level security', t);
    execute format(
      'create policy owner_all on %s to %I using (true) with check (true)', t, current_user);
  end loop;
end
$$;

-- app_user sees only active, verified sites. Sample data, and unverified records from an open
-- directory, show only when a transaction asks for them.
create policy public_site on directory.site for select to app_user
  using (
    active
    and (
      verification_state = 'verified'
      or (verification_state = 'self_reported' and source_name is not null
          and current_setting('app.show_unverified', true) = 'on')
    )
    and (not is_synthetic or current_setting('app.allow_synthetic', true) = 'on')
  );

create policy public_provider on directory.provider for select to app_user
  using (
    (not is_synthetic or current_setting('app.allow_synthetic', true) = 'on')
    and exists (select 1 from directory.site s where s.provider_id = provider.id)
  );

create policy public_service on directory.service for select to app_user
  using (
    valid_from <= current_date
    and (valid_to is null or valid_to > current_date)
    and exists (select 1 from directory.site s where s.id = service.site_id)
  );

create policy public_site_treatment on directory.site_treatment for select to app_user
  using (exists (select 1 from directory.site s where s.id = site_treatment.site_id));

create policy public_specialty on directory.specialty for select to app_user using (true);
create policy public_treatment on directory.treatment for select to app_user using (true);
create policy public_meta on directory.meta for select to app_user using (true);

create policy guest_report on moderation.listing_report for insert to app_user
  with check (
    status = 'pending'
    and exists (select 1 from directory.site s where s.id = listing_report.site_id)
  );

grant usage on schema directory, moderation to app_user;
grant select on directory.specialty, directory.treatment, directory.provider, directory.site,
  directory.service, directory.site_treatment, directory.meta to app_user;
grant insert on moderation.listing_report to app_user;
