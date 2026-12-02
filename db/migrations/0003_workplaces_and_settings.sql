-- migrate:up

-- Settings (door 2): one default length and one time zone per dentist. Both have a default, so
-- existing tenants take them without a backfill. The allowed values are the ones Ajustes offers.
alter table tenants
  add column default_duration_minutes smallint not null default 60
    check (default_duration_minutes in (30, 45, 60, 90)),
  add column time_zone text not null default 'America/Sao_Paulo'
    check (time_zone in ('America/Sao_Paulo', 'America/Manaus', 'America/Rio_Branco', 'America/Noronha'));

grant update (default_duration_minutes, time_zone) on tenants to fairy_app;

-- Workplaces (door 1). The name is stored normalised: trimmed, inner whitespace collapsed. The
-- colour is not stored: it follows the creation order (created_at, id). created_at is the insert's
-- wall clock, not the transaction start, so with the tenant row locked before each insert a
-- workplace added later always sorts later and an existing colour never moves.
create table workplaces (
  id uuid primary key,
  tenant_id uuid not null references tenants (id),
  name text not null
    check (char_length(name) between 1 and 60 and name = btrim(name) and name !~ '\s{2,}'),
  created_at timestamptz not null default clock_timestamp(),
  unique (tenant_id, id)
);

-- One name per tenant, ignoring case (door 3, AD-008). Appointment changes adds
-- `where archived_at is null`. The collation is Postgres's built-in Unicode one, so 'Í' lowers to
-- 'í' whatever the database's default locale is (under "C", lower() changes ASCII only).
create unique index workplaces_tenant_name
  on workplaces (tenant_id, lower(name collate pg_unicode_fast));

alter table workplaces enable row level security;
alter table workplaces force row level security;
create policy tenant_isolation on workplaces
  using (tenant_id = app_tenant_id())
  with check (tenant_id = app_tenant_id());

-- No update or delete until Appointment changes archives.
grant select, insert on workplaces to fairy_app;

-- migrate:down
