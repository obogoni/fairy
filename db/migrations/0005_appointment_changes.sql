-- migrate:up

-- An appointment's status (door 1): one value, no history. Existing rows take the default, so
-- there is no backfill. Cancelling and "Faltou" are state changes; nothing is ever deleted (D8).
alter table appointments
  add column status text not null default 'scheduled'
    constraint appointments_status check (status in ('scheduled', 'cancelled', 'missed'));

-- Moving, correcting and changing the status; never tenant_id, submission_id, id or created_at.
grant update (status, workplace_id, patient_name, patient_phone, local_date, local_start, duration_minutes) on appointments to fairy_app;

-- An archived workplace (door 2): null while active, set once with clock_timestamp(), never
-- cleared. Its appointments keep pointing at it.
alter table workplaces add column archived_at timestamptz;

grant update (archived_at) on workplaces to fairy_app;

-- One name among the active places only (door 3, AD-008), so an archived place can be added again
-- by name. The same index name, so the version still serving during the switch keeps mapping a
-- duplicate to 409 workplace_name_taken.
drop index workplaces_tenant_name;
create unique index workplaces_tenant_name
  on workplaces (tenant_id, lower(name collate pg_unicode_fast)) where archived_at is null;

-- migrate:down
