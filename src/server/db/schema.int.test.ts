import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { describe, expect, inject, it } from 'vitest';
import { migrate, query } from '../test-support/global-setup.js';
import { withDatabase } from '../test-support/urls.js';

const db = inject('db');

async function rows<T extends pg.QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const client = new pg.Client({ connectionString: db.ownerUrl });
  await client.connect();
  try {
    return (await client.query<T>(sql, params)).rows;
  } finally {
    await client.end();
  }
}

describe('schema', () => {
  it('schema: every tenant table has RLS enabled and forced', async () => {
    const tables = await rows<{ relname: string; rls: boolean; forced: boolean }>(`
      select c.relname, c.relrowsecurity as rls, c.relforcerowsecurity as forced
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
        and (c.relname = 'tenants' or exists (
          select 1 from pg_attribute a
          where a.attrelid = c.oid and a.attname = 'tenant_id' and not a.attisdropped))
      order by c.relname`);
    expect(tables.map((table) => table.relname)).toEqual([
      'appointments',
      'greetings',
      'invitations',
      'sessions',
      'tenants',
      'workplaces',
    ]);
    for (const table of tables) {
      expect(table, table.relname).toMatchObject({ rls: true, forced: true });
    }
  });

  it('schema: every policy reads the tenant through app_tenant_id', async () => {
    const policies = await rows<{ table: string; qual: string | null; check: string | null }>(`
      select tablename as table, qual, with_check as check
      from pg_policies where schemaname = 'public' order by tablename`);
    expect(policies.map((policy) => policy.table)).toEqual([
      'appointments',
      'greetings',
      'invitations',
      'sessions',
      'tenants',
      'workplaces',
    ]);
    for (const policy of policies) {
      for (const expression of [policy.qual, policy.check]) {
        expect(expression, policy.table).toContain('app_tenant_id()');
        expect(expression, policy.table).not.toContain('current_setting');
      }
    }
  });

  it('schema: app_tenant_id is null when no tenant or an empty tenant is set', async () => {
    const result = await rows<{ never_set: string | null; emptied: string | null }>(`
      select app_tenant_id() as never_set,
             (select set_config('app.tenant_id', '', false) is not null) and app_tenant_id() is null
               as emptied`);
    expect(result).toEqual([{ never_set: null, emptied: true }]);
  });

  it('schema: fairy_app owns nothing and cannot bypass RLS', async () => {
    const owned = await rows("select tablename from pg_tables where tableowner = 'fairy_app'");
    expect(owned).toEqual([]);
    const role = await rows<{ rolbypassrls: boolean; rolsuper: boolean }>(
      "select rolbypassrls, rolsuper from pg_roles where rolname = 'fairy_app'",
    );
    expect(role).toEqual([{ rolbypassrls: false, rolsuper: false }]);
  });

  /** Which of the security definer functions a role may execute. */
  async function definerFunctionsFor(role: string): Promise<string[]> {
    const result = await rows<{ name: string }>(
      `select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef
         and has_function_privilege($1, p.oid, 'execute')
       order by 1`,
      [role],
    );
    return result.map((row) => row.name);
  }

  /** Every table privilege a role holds in public, table or column level. */
  async function tablePrivileges(role: string): Promise<string[]> {
    const result = await rows<{ grant: string }>(
      `select table_name || ':' || privilege_type as grant
       from information_schema.role_table_grants
       where grantee = $1 and table_schema = 'public'
       union
       select table_name || '.' || column_name || ':' || privilege_type
       from information_schema.role_column_grants
       where grantee = $1 and table_schema = 'public'
       order by 1`,
      [role],
    );
    return result.map((row) => row.grant);
  }

  it('schema: fairy_app can only execute the sign-in functions', async () => {
    expect(await definerFunctionsFor('fairy_app')).toEqual([
      'accept_invitation',
      'session_tenant',
      'tenant_for_subject',
    ]);
    const invitations = (await tablePrivileges('fairy_app')).filter((grant) =>
      grant.startsWith('invitations'),
    );
    expect(invitations).toEqual([]);
  });

  it('schema: fairy_app holds only the workplace and settings grants it needs', async () => {
    const all = (await tablePrivileges('fairy_app')).filter(
      (grant) => grant.startsWith('workplaces') || grant.startsWith('tenants'),
    );
    // A table-level grant also lists every column; keep only column grants beyond it.
    const grants = all.filter((grant) => {
      const match = /^(\w+)\.\w+:(\w+)$/.exec(grant);
      return match === null || !all.includes(`${match[1] ?? ''}:${match[2] ?? ''}`);
    });
    expect(grants).toEqual([
      'tenants.default_duration_minutes:UPDATE',
      'tenants.email:UPDATE',
      'tenants.time_zone:UPDATE',
      'tenants:SELECT',
      'workplaces.archived_at:UPDATE',
      'workplaces:INSERT',
      'workplaces:SELECT',
    ]);
  });

  it('schema: fairy_app holds only the appointment grants it needs', async () => {
    const grants = (await tablePrivileges('fairy_app')).filter(
      (grant) => grant.startsWith('appointments:') || grant.startsWith('appointments.'),
    );
    // A table-level grant also lists every column; keep the table-level ones.
    expect(grants.filter((grant) => grant.startsWith('appointments:'))).toEqual([
      'appointments:INSERT',
      'appointments:SELECT',
    ]);
    // Updates of the seven columns a change touches (door 1); never a delete (D8).
    expect(
      grants.filter((grant) => /:(UPDATE|DELETE|TRUNCATE|REFERENCES|TRIGGER)$/.test(grant)),
    ).toEqual([
      'appointments.duration_minutes:UPDATE',
      'appointments.local_date:UPDATE',
      'appointments.local_start:UPDATE',
      'appointments.patient_name:UPDATE',
      'appointments.patient_phone:UPDATE',
      'appointments.status:UPDATE',
      'appointments.workplace_id:UPDATE',
    ]);
  });

  it('schema: appointment status defaults to scheduled and takes three values', async () => {
    const column = await rows<{ column_default: string; is_nullable: string }>(
      `select column_default, is_nullable from information_schema.columns
       where table_name = 'appointments' and column_name = 'status'`,
    );
    expect(column).toEqual([{ column_default: "'scheduled'::text", is_nullable: 'NO' }]);
    const check = await rows<{ definition: string }>(
      `select pg_get_constraintdef(oid) as definition from pg_constraint
       where conname = 'appointments_status'`,
    );
    expect(check).toHaveLength(1);
    for (const value of ['scheduled', 'cancelled', 'missed']) {
      expect(check[0]?.definition).toContain(`'${value}'::text`);
    }
    expect(check[0]?.definition.match(/'\w+'::text/g)).toHaveLength(3);
    const archived = await rows<{ data_type: string; is_nullable: string; column_default: null }>(
      `select data_type, is_nullable, column_default from information_schema.columns
       where table_name = 'workplaces' and column_name = 'archived_at'`,
    );
    expect(archived).toEqual([
      { data_type: 'timestamp with time zone', is_nullable: 'YES', column_default: null },
    ]);
  });

  it('schema: workplace names are unique among active places only', async () => {
    const index = await rows<{ indexdef: string }>(
      "select indexdef from pg_indexes where indexname = 'workplaces_tenant_name'",
    );
    expect(index).toHaveLength(1);
    expect(index[0]?.indexdef).toContain('UNIQUE INDEX workplaces_tenant_name');
    expect(index[0]?.indexdef).toMatch(/WHERE \(archived_at IS NULL\)$/);
  });

  it('schema: workplace names collide case-insensitively under a Unicode collation', async () => {
    const index = await rows<{ indexdef: string }>(
      "select indexdef from pg_indexes where indexname = 'workplaces_tenant_name'",
    );
    expect(index).toHaveLength(1);
    expect(index[0]?.indexdef).toContain('UNIQUE INDEX');
    expect(index[0]?.indexdef).toContain('lower((name COLLATE pg_unicode_fast))');
    // Under "C", lower() changes ASCII only; the pinned collation lowers accents everywhere.
    const lowered = await rows<{ c: string; unicode: string }>(
      `select lower('CLÍNICA' collate "C") as c, lower('CLÍNICA' collate pg_unicode_fast) as unicode`,
    );
    expect(lowered).toEqual([{ c: 'clÍnica', unicode: 'clínica' }]);
  });

  it('schema: security definer functions search temporary tables last, and app roles cannot create them', async () => {
    const functions = await rows<{ name: string; config: string[] | null }>(
      `select p.proname as name, p.proconfig as config
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef order by 1`,
    );
    expect(functions.map((f) => f.name)).toEqual([
      'accept_invitation',
      'admin_invite',
      'admin_list',
      'admin_withdraw',
      'session_tenant',
      'tenant_for_subject',
    ]);
    for (const f of functions) {
      expect(f.config, f.name).toEqual(['search_path=pg_catalog, public, pg_temp']);
    }
    for (const role of ['fairy_app', 'fairy_admin']) {
      const temp = await rows<{ allowed: boolean }>(
        "select has_database_privilege($1, current_database(), 'TEMP') as allowed",
        [role],
      );
      expect(temp, role).toEqual([{ allowed: false }]);
    }
  });

  it('schema: fairy_admin can only execute the admin functions', async () => {
    expect(await definerFunctionsFor('fairy_admin')).toEqual([
      'admin_invite',
      'admin_list',
      'admin_withdraw',
    ]);
    expect(await tablePrivileges('fairy_admin')).toEqual([]);
  });

  it('db:migrate refuses an owner without BYPASSRLS of its own', async () => {
    const suffix = randomBytes(4).toString('hex');
    const role = `fairy_test_owner_${suffix}`;
    const name = `fairy_test_nobypass_${suffix}`;
    await query(db.adminUrl, `create role ${role} login password 'x'`);
    await query(db.adminUrl, `create database ${name} owner ${role}`);
    try {
      const url = withDatabase(db.adminUrl, name);
      const asRole = new URL(url);
      asRole.username = role;
      asRole.password = 'x';
      const result = migrate(asRole.toString());
      expect(result.status).not.toBe(0);
      expect(result.output).toContain(`migration owner ${role} must have BYPASSRLS`);
      expect(result.output).not.toContain('Applied: 0002_tenant_sign_in.sql');
    } finally {
      await query(db.adminUrl, `drop database if exists ${name} with (force)`);
      await query(db.adminUrl, `drop role if exists ${role}`);
    }
  });

  it('db:migrate applies everything once and is a no-op the second time', async () => {
    const name = `fairy_test_migrate_${randomBytes(4).toString('hex')}`;
    await query(db.adminUrl, `create database ${name}`);
    try {
      const url = withDatabase(db.adminUrl, name);
      const first = migrate(url);
      expect(first.status).toBe(0);
      expect(first.output).toContain('Applied: 0001_tenants_and_greetings.sql');
      expect(first.output).toContain('Applied: 0002_tenant_sign_in.sql');
      expect(first.output).toContain('Applied: 0003_workplaces_and_settings.sql');
      const second = migrate(url);
      expect(second.status).toBe(0);
      expect(second.output).not.toContain('Applying');
    } finally {
      await query(db.adminUrl, `drop database if exists ${name} with (force)`);
    }
  });

  describe('schema sync gate', () => {
    function gate(committedDir?: string) {
      return spawnSync('scripts/check-schema-sync.sh', committedDir ? [committedDir] : [], {
        env: { ...process.env, DATABASE_OWNER_URL: db.ownerUrl },
        encoding: 'utf8',
      });
    }

    it('schema sync gate passes on the committed schema', () => {
      const result = gate();
      expect(result.status, result.stderr).toBe(0);
    });

    it('schema sync gate fails on a stale generated schema', () => {
      const stale = mkdtempSync(join(tmpdir(), 'fairy-schema-'));
      try {
        cpSync('src/server/db/generated', stale, { recursive: true });
        appendFileSync(join(stale, 'schema.ts'), '\nexport const removedTable = 1;\n');
        expect(gate(stale).status).toBe(1);
      } finally {
        rmSync(stale, { recursive: true, force: true });
      }
    });
  });
});
