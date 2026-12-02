-- migrate:up

-- Appointments (door 1). The agreed clock time is a local date plus a time with no zone (D5): a
-- time-zone correction never moves a booking. The workplace reference includes the tenant, so it
-- cannot point at another tenant's place even though foreign-key checks bypass RLS (D2).
create table appointments (
  id uuid primary key,
  tenant_id uuid not null references tenants (id),
  -- One booking form, one appointment (door 2, D6).
  submission_id uuid not null,
  workplace_id uuid not null,
  patient_name text not null
    check (
      char_length(patient_name) between 1 and 80
      and patient_name = btrim(patient_name)
      and patient_name !~ '\s{2,}'
    ),
  -- Brazilian, area code plus number, digits only (door 5, AD-011).
  patient_phone text check (patient_phone ~ '^[1-9]{2}[0-9]{8,9}$'),
  local_date date not null,
  local_start time(0) not null check (extract(second from local_start) = 0),
  duration_minutes smallint not null check (duration_minutes in (30, 45, 60, 90, 120)),
  created_at timestamptz not null default clock_timestamp(),
  unique (tenant_id, id),
  constraint appointments_tenant_submission unique (tenant_id, submission_id),
  foreign key (tenant_id, workplace_id) references workplaces (tenant_id, id)
);

-- The day list and the overlap check read by date.
create index appointments_tenant_date on appointments (tenant_id, local_date, local_start);

alter table appointments enable row level security;
alter table appointments force row level security;
create policy tenant_isolation on appointments
  using (tenant_id = app_tenant_id())
  with check (tenant_id = app_tenant_id());

-- No update until Appointment changes; never a delete (D8).
grant select, insert on appointments to fairy_app;

-- migrate:down
