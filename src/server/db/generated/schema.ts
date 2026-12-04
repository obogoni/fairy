import {
  pgTable,
  foreignKey,
  unique,
  pgPolicy,
  check,
  uuid,
  text,
  timestamp,
  index,
  smallint,
  uniqueIndex,
  date,
  time,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const invitations = pgTable(
  'invitations',
  {
    id: uuid().primaryKey().notNull(),
    email: text().notNull(),
    tenantId: uuid('tenant_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
      name: 'invitations_tenant_id_fkey',
    }),
    unique('invitations_email_key').on(table.email),
    unique('invitations_tenant_id_key').on(table.tenantId),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = app_tenant_id())`,
      withCheck: sql`(tenant_id = app_tenant_id())`,
    }),
    check(
      'invitations_email_check',
      sql`(email = lower(email)) AND (POSITION(('@'::text) IN (email)) > 1)`,
    ),
    check('invitations_check', sql`(tenant_id IS NULL) = (accepted_at IS NULL)`),
  ],
);

export const greetings = pgTable(
  'greetings',
  {
    id: uuid().primaryKey().notNull(),
    tenantId: uuid('tenant_id').notNull(),
    message: text().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
      name: 'greetings_tenant_id_fkey',
    }),
    unique('greetings_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = app_tenant_id())`,
      withCheck: sql`(tenant_id = app_tenant_id())`,
    }),
    check(
      'greetings_message_check',
      sql`(char_length(message) >= 1) AND (char_length(message) <= 200)`,
    ),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid().primaryKey().notNull(),
    tenantId: uuid('tenant_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
  },
  (table) => [
    index('sessions_tenant_id').using('btree', table.tenantId.asc().nullsLast().op('uuid_ops')),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
      name: 'sessions_tenant_id_fkey',
    }),
    unique('sessions_token_hash_key').on(table.tokenHash),
    unique('sessions_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = app_tenant_id())`,
      withCheck: sql`(tenant_id = app_tenant_id())`,
    }),
    check('sessions_token_hash_check', sql`token_hash ~ '^[0-9a-f]{64}$'::text`),
  ],
);

export const tenants = pgTable(
  'tenants',
  {
    id: uuid().primaryKey().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
    googleSubject: text('google_subject'),
    email: text(),
    defaultDurationMinutes: smallint('default_duration_minutes').default(60).notNull(),
    timeZone: text('time_zone').default('America/Sao_Paulo').notNull(),
  },
  (table) => [
    unique('tenants_google_subject_key').on(table.googleSubject),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(id = app_tenant_id())`,
      withCheck: sql`(id = app_tenant_id())`,
    }),
    check(
      'tenants_default_duration_minutes_check',
      sql`default_duration_minutes = ANY (ARRAY[30, 45, 60, 90])`,
    ),
    check(
      'tenants_time_zone_check',
      sql`time_zone = ANY (ARRAY['America/Sao_Paulo'::text, 'America/Manaus'::text, 'America/Rio_Branco'::text, 'America/Noronha'::text])`,
    ),
  ],
);

export const workplaces = pgTable(
  'workplaces',
  {
    id: uuid().primaryKey().notNull(),
    tenantId: uuid('tenant_id').notNull(),
    name: text().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .default(sql`clock_timestamp()`)
      .notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'string' }),
  },
  (table) => [
    uniqueIndex('workplaces_tenant_name')
      .using('btree', sql`tenant_id`, sql`lower((name COLLATE pg_unicode_fast))`)
      .where(sql`(archived_at IS NULL)`),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
      name: 'workplaces_tenant_id_fkey',
    }),
    unique('workplaces_tenant_id_id_key').on(table.tenantId, table.id),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = app_tenant_id())`,
      withCheck: sql`(tenant_id = app_tenant_id())`,
    }),
    check(
      'workplaces_name_check',
      sql`((char_length(name) >= 1) AND (char_length(name) <= 60)) AND (name = btrim(name)) AND (name !~ '\s{2,}'::text)`,
    ),
  ],
);

export const appointments = pgTable(
  'appointments',
  {
    id: uuid().primaryKey().notNull(),
    tenantId: uuid('tenant_id').notNull(),
    submissionId: uuid('submission_id').notNull(),
    workplaceId: uuid('workplace_id').notNull(),
    patientName: text('patient_name').notNull(),
    patientPhone: text('patient_phone'),
    localDate: date('local_date').notNull(),
    localStart: time('local_start').notNull(),
    durationMinutes: smallint('duration_minutes').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .default(sql`clock_timestamp()`)
      .notNull(),
    status: text().default('scheduled').notNull(),
  },
  (table) => [
    index('appointments_tenant_date').using(
      'btree',
      table.tenantId.asc().nullsLast().op('uuid_ops'),
      table.localDate.asc().nullsLast().op('uuid_ops'),
      table.localStart.asc().nullsLast().op('date_ops'),
    ),
    foreignKey({
      columns: [table.tenantId],
      foreignColumns: [tenants.id],
      name: 'appointments_tenant_id_fkey',
    }),
    foreignKey({
      columns: [table.tenantId, table.workplaceId],
      foreignColumns: [workplaces.id, workplaces.tenantId],
      name: 'appointments_tenant_id_workplace_id_fkey',
    }),
    unique('appointments_tenant_id_id_key').on(table.tenantId, table.id),
    unique('appointments_tenant_submission').on(table.tenantId, table.submissionId),
    pgPolicy('tenant_isolation', {
      as: 'permissive',
      for: 'all',
      to: ['public'],
      using: sql`(tenant_id = app_tenant_id())`,
      withCheck: sql`(tenant_id = app_tenant_id())`,
    }),
    check(
      'appointments_patient_name_check',
      sql`((char_length(patient_name) >= 1) AND (char_length(patient_name) <= 80)) AND (patient_name = btrim(patient_name)) AND (patient_name !~ '\s{2,}'::text)`,
    ),
    check('appointments_patient_phone_check', sql`patient_phone ~ '^[1-9]{2}[0-9]{8,9}$'::text`),
    check('appointments_local_start_check', sql`EXTRACT(second FROM local_start) = (0)::numeric`),
    check(
      'appointments_duration_minutes_check',
      sql`duration_minutes = ANY (ARRAY[30, 45, 60, 90, 120])`,
    ),
    check(
      'appointments_status',
      sql`status = ANY (ARRAY['scheduled'::text, 'cancelled'::text, 'missed'::text])`,
    ),
  ],
);
