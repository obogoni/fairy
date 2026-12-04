import { randomBytes, randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { seedDemo } from './demo-seed.js';
import { createDb } from './drizzle.js';
import { TenantDb } from './tenant-db.js';

const db = inject('db');

/** Runs as fairy_app inside a transaction with tenant context, like TenantDb does. */
async function asTenant<T>(
  client: pg.PoolClient | pg.Client,
  tenantId: string,
  fn: () => Promise<T>,
): Promise<T> {
  await client.query('begin');
  try {
    await client.query("select set_config('app.tenant_id', $1, true)", [tenantId]);
    return await fn();
  } finally {
    await client.query('rollback');
  }
}

describe('tenant isolation as fairy_app', () => {
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  let app: pg.Client;
  let owner: pg.Client;
  let greetingB: string;

  beforeAll(async () => {
    await seedDemo(db.ownerUrl, tenantA, 'Greeting A');
    await seedDemo(db.ownerUrl, tenantB, 'Greeting B');
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
    const row = await owner.query<{ id: string }>('select id from greetings where tenant_id = $1', [
      tenantB,
    ]);
    greetingB = row.rows[0]?.id ?? '';
    app = new pg.Client({ connectionString: db.appUrl });
    await app.connect();
  });

  afterAll(async () => {
    await app.end();
    await owner.end();
  });

  it('isolation: tenant A reads only its own greetings', async () => {
    await asTenant(app, tenantA, async () => {
      const all = await app.query<{ tenant_id: string; message: string }>(
        'select tenant_id, message from greetings',
      );
      expect(all.rows).toEqual([{ tenant_id: tenantA, message: 'Greeting A' }]);
      const filteredOnB = await app.query('select * from greetings where tenant_id = $1', [
        tenantB,
      ]);
      expect(filteredOnB.rowCount).toBe(0);
    });
  });

  it("isolation: tenant A cannot update or delete tenant B's greeting", async () => {
    await asTenant(app, tenantA, async () => {
      const updated = await app.query("update greetings set message = 'hacked' where id = $1", [
        greetingB,
      ]);
      expect(updated.rowCount).toBe(0);
      const deleted = await app.query('delete from greetings where id = $1', [greetingB]);
      expect(deleted.rowCount).toBe(0);
    });
    const after = await owner.query('select message from greetings where id = $1', [greetingB]);
    expect(after.rows).toEqual([{ message: 'Greeting B' }]);
  });

  it('isolation: tenant A cannot insert a greeting for tenant B', async () => {
    await asTenant(app, tenantA, async () => {
      await expect(
        app.query('insert into greetings (id, tenant_id, message) values ($1, $2, $3)', [
          randomUUID(),
          tenantB,
          'planted',
        ]),
      ).rejects.toMatchObject({ code: '42501' });
    });
  });

  it('isolation: no tenant context sees no rows', async () => {
    // Rows exist in every table, so an empty answer is the policy, not an empty table.
    const tenant = randomUUID();
    await owner.query('insert into tenants (id, google_subject) values ($1, $2)', [
      tenant,
      `sub-${tenant}`,
    ]);
    await owner.query(
      `insert into sessions (id, tenant_id, token_hash, expires_at)
       values ($1, $2, $3, now() + interval '30 days')`,
      [randomUUID(), tenant, randomBytes(32).toString('hex')],
    );
    await owner.query('insert into invitations (id, email) values ($1, $2)', [
      randomUUID(),
      `${tenant}@gmail.com`,
    ]);
    const greetings = await app.query('select * from greetings');
    const tenants = await app.query('select * from tenants');
    const sessions = await app.query('select * from sessions');
    expect(greetings.rowCount).toBe(0);
    expect(tenants.rowCount).toBe(0);
    expect(sessions.rowCount).toBe(0);
    await expect(app.query('select * from invitations')).rejects.toMatchObject({
      code: '42501',
    });
  });

  it('isolation: tenant context ends with the transaction on a pooled connection', async () => {
    const pool = new pg.Pool({ connectionString: db.appUrl, max: 1 });
    try {
      const tenantDb = new TenantDb(createDb(pool));
      const inside = await tenantDb.withTenant(tenantA, async (tx) => {
        const result = await tx.execute<{ message: string }>(sql`select message from greetings`);
        return result.rows;
      });
      expect(inside).toEqual([{ message: 'Greeting A' }]);
      // Same single connection, no tenant set: no rows, and no '' -> uuid cast error (22P02).
      const after = await pool.query('select * from greetings');
      expect(after.rowCount).toBe(0);
    } finally {
      await pool.end();
    }
  });
});

/** A session's hash: 64 lowercase hex characters, like the app stores. */
function fakeHash(): string {
  return randomBytes(32).toString('hex');
}

describe('tenant isolation of sign-in data as fairy_app', () => {
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const sessionB = randomUUID();
  let app: pg.Client;
  let owner: pg.Client;

  beforeAll(async () => {
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
    for (const [tenant, session] of [
      [tenantA, randomUUID()],
      [tenantB, sessionB],
    ] as const) {
      await owner.query('insert into tenants (id, google_subject, email) values ($1, $2, $3)', [
        tenant,
        `sub-${tenant}`,
        `${tenant}@gmail.com`,
      ]);
      await owner.query(
        `insert into sessions (id, tenant_id, token_hash, expires_at)
         values ($1, $2, $3, now() + interval '30 days')`,
        [session, tenant, fakeHash()],
      );
      await owner.query(
        'insert into invitations (id, email, tenant_id, accepted_at) values ($1, $2, $3, now())',
        [randomUUID(), `${tenant}@gmail.com`, tenant],
      );
    }
    app = new pg.Client({ connectionString: db.appUrl });
    await app.connect();
  });

  afterAll(async () => {
    await app.end();
    await owner.end();
  });

  it('isolation: tenant A reads only its own tenants and sessions rows', async () => {
    await asTenant(app, tenantA, async () => {
      const tenants = await app.query<{ id: string }>('select id from tenants');
      expect(tenants.rows).toEqual([{ id: tenantA }]);
      const sessions = await app.query<{ tenant_id: string }>('select tenant_id from sessions');
      expect(sessions.rows).toEqual([{ tenant_id: tenantA }]);
      const tenantsOfB = await app.query('select * from tenants where id = $1', [tenantB]);
      expect(tenantsOfB.rowCount).toBe(0);
      const sessionsOfB = await app.query('select * from sessions where tenant_id = $1', [tenantB]);
      expect(sessionsOfB.rowCount).toBe(0);
    });
  });

  it("isolation: tenant A cannot update or delete tenant B's rows", async () => {
    await asTenant(app, tenantA, async () => {
      const email = await app.query("update tenants set email = 'x@gmail.com' where id = $1", [
        tenantB,
      ]);
      expect(email.rowCount).toBe(0);
      const renewed = await app.query(
        "update sessions set expires_at = now() + interval '1 year' where tenant_id = $1",
        [tenantB],
      );
      expect(renewed.rowCount).toBe(0);
      const deleted = await app.query('delete from sessions where id = $1', [sessionB]);
      expect(deleted.rowCount).toBe(0);
      const all = await app.query('delete from sessions where tenant_id <> $1', [tenantA]);
      expect(all.rowCount).toBe(0);
    });
    const after = await owner.query<{ email: string; sessions: string }>(
      `select t.email, (select count(*) from sessions s where s.tenant_id = t.id) as sessions
       from tenants t where t.id = $1`,
      [tenantB],
    );
    expect(after.rows).toEqual([{ email: `${tenantB}@gmail.com`, sessions: '1' }]);
  });

  it('isolation: a temporary invitations table cannot stand in for the real one', async () => {
    const client = new pg.Client({ connectionString: db.appUrl });
    await client.connect();
    try {
      await expect(
        client.query('create temporary table invitations (id uuid, email text, tenant_id uuid)'),
      ).rejects.toMatchObject({ code: '42501' });
      const result = await client.query<{ tenant_id: string | null; refusal: string | null }>(
        'select tenant_id, refusal from accept_invitation($1, $2, $3)',
        ['planted@gmail.com', 'sub-planted', randomUUID()],
      );
      expect(result.rows).toEqual([{ tenant_id: null, refusal: 'not_invited' }]);
    } finally {
      await client.end();
    }
    const planted = await owner.query(
      "select id from tenants where google_subject = 'sub-planted'",
    );
    expect(planted.rowCount).toBe(0);
  });

  it('isolation: tenant A cannot create a session for tenant B', async () => {
    await asTenant(app, tenantA, async () => {
      await expect(
        app.query(
          `insert into sessions (id, tenant_id, token_hash, expires_at)
           values ($1, $2, $3, now() + interval '30 days')`,
          [randomUUID(), tenantB, fakeHash()],
        ),
      ).rejects.toMatchObject({ code: '42501' });
    });
  });
});

describe('tenant isolation of workplaces and settings as fairy_app', () => {
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const workplaceB = randomUUID();
  let app: pg.Client;
  let owner: pg.Client;

  beforeAll(async () => {
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
    for (const [tenant, workplace, name] of [
      [tenantA, randomUUID(), 'Clínica A'],
      [tenantB, workplaceB, 'Clínica B'],
    ] as const) {
      await owner.query('insert into tenants (id, google_subject) values ($1, $2)', [
        tenant,
        `sub-${tenant}`,
      ]);
      await owner.query('insert into workplaces (id, tenant_id, name) values ($1, $2, $3)', [
        workplace,
        tenant,
        name,
      ]);
    }
    app = new pg.Client({ connectionString: db.appUrl });
    await app.connect();
  });

  afterAll(async () => {
    await app.end();
    await owner.end();
  });

  it('isolation: tenant A reads only its own workplaces', async () => {
    await asTenant(app, tenantA, async () => {
      const all = await app.query<{ tenant_id: string; name: string }>(
        'select tenant_id, name from workplaces',
      );
      expect(all.rows).toEqual([{ tenant_id: tenantA, name: 'Clínica A' }]);
      const ofB = await app.query('select * from workplaces where tenant_id = $1', [tenantB]);
      expect(ofB.rowCount).toBe(0);
    });
    // With no tenant set, rows exist (Clínica B at least) and none are visible.
    const none = await app.query('select * from workplaces');
    expect(none.rowCount).toBe(0);
  });

  it("isolation: tenant A cannot write tenant B's workplaces or settings", async () => {
    await asTenant(app, tenantA, async () => {
      await expect(
        app.query("update workplaces set name = 'hacked' where id = $1", [workplaceB]),
      ).rejects.toMatchObject({ code: '42501' });
    });
    await asTenant(app, tenantA, async () => {
      await expect(
        app.query('delete from workplaces where id = $1', [workplaceB]),
      ).rejects.toMatchObject({ code: '42501' });
    });
    await asTenant(app, tenantA, async () => {
      await expect(
        app.query('insert into workplaces (id, tenant_id, name) values ($1, $2, $3)', [
          randomUUID(),
          tenantB,
          'Planted',
        ]),
      ).rejects.toMatchObject({ code: '42501' });
    });
    await asTenant(app, tenantA, async () => {
      const settings = await app.query(
        "update tenants set default_duration_minutes = 30, time_zone = 'America/Manaus' where id = $1",
        [tenantB],
      );
      expect(settings.rowCount).toBe(0);
    });
    const after = await owner.query<{ names: string[]; duration: number; zone: string }>(
      `select array(select name from workplaces where tenant_id = t.id) as names,
              t.default_duration_minutes as duration, t.time_zone as zone
       from tenants t where t.id = $1`,
      [tenantB],
    );
    expect(after.rows).toEqual([{ names: ['Clínica B'], duration: 60, zone: 'America/Sao_Paulo' }]);
  });
});

describe('tenant isolation of appointments as fairy_app', () => {
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const workplaceA = randomUUID();
  const workplaceB = randomUUID();
  const appointmentB = randomUUID();
  let app: pg.Client;
  let owner: pg.Client;

  const insertAppointment = `insert into appointments (id, tenant_id, submission_id, workplace_id,
      patient_name, local_date, local_start, duration_minutes)
    values ($1, $2, $3, $4, $5, '2026-12-02', '14:00', 60)`;

  beforeAll(async () => {
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
    for (const [tenant, workplace, appointment, patient] of [
      [tenantA, workplaceA, randomUUID(), 'Paciente A'],
      [tenantB, workplaceB, appointmentB, 'Paciente B'],
    ] as const) {
      await owner.query('insert into tenants (id, google_subject) values ($1, $2)', [
        tenant,
        `sub-${tenant}`,
      ]);
      await owner.query('insert into workplaces (id, tenant_id, name) values ($1, $2, $3)', [
        workplace,
        tenant,
        'Clínica',
      ]);
      await owner.query(insertAppointment, [appointment, tenant, randomUUID(), workplace, patient]);
    }
    app = new pg.Client({ connectionString: db.appUrl });
    await app.connect();
  });

  afterAll(async () => {
    await app.end();
    await owner.end();
  });

  it('isolation: tenant A reads only its own appointments', async () => {
    await asTenant(app, tenantA, async () => {
      const all = await app.query<{ tenant_id: string; patient_name: string }>(
        'select tenant_id, patient_name from appointments',
      );
      expect(all.rows).toEqual([{ tenant_id: tenantA, patient_name: 'Paciente A' }]);
      const ofB = await app.query('select * from appointments where tenant_id = $1', [tenantB]);
      expect(ofB.rowCount).toBe(0);
    });
    const none = await app.query('select * from appointments');
    expect(none.rowCount).toBe(0);
  });

  it("isolation: tenant A cannot write tenant B's appointments or book at B's workplace", async () => {
    // Appointment changes grants updates: RLS leaves B's row out of them.
    await asTenant(app, tenantA, async () => {
      const updated = await app.query(
        "update appointments set patient_name = 'hacked' where id = $1",
        [appointmentB],
      );
      expect(updated.rowCount).toBe(0);
    });
    await asTenant(app, tenantA, async () => {
      await expect(
        app.query('delete from appointments where id = $1', [appointmentB]),
      ).rejects.toMatchObject({ code: '42501' });
    });
    await asTenant(app, tenantA, async () => {
      await expect(
        app.query(insertAppointment, [randomUUID(), tenantB, randomUUID(), workplaceB, 'Planted']),
      ).rejects.toMatchObject({ code: '42501' });
    });
    // A's own row pointing at B's workplace: the composite reference refuses it.
    await asTenant(app, tenantA, async () => {
      await expect(
        app.query(insertAppointment, [randomUUID(), tenantA, randomUUID(), workplaceB, 'Planted']),
      ).rejects.toMatchObject({ code: '23503' });
    });
    const after = await owner.query<{ patient_name: string; tenant_id: string }>(
      'select patient_name, tenant_id from appointments where tenant_id in ($1, $2) order by patient_name',
      [tenantA, tenantB],
    );
    expect(after.rows).toEqual([
      { patient_name: 'Paciente A', tenant_id: tenantA },
      { patient_name: 'Paciente B', tenant_id: tenantB },
    ]);
  });
});

describe('tenant isolation of appointment changes and archived workplaces as fairy_app', () => {
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const workplaceA = randomUUID();
  const workplaceB = randomUUID();
  const archivedB = randomUUID();
  const scheduledB = randomUUID();
  const cancelledB = randomUUID();
  let app: pg.Client;
  let owner: pg.Client;

  beforeAll(async () => {
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
    for (const [tenant, workplace] of [
      [tenantA, workplaceA],
      [tenantB, workplaceB],
    ] as const) {
      await owner.query('insert into tenants (id, google_subject) values ($1, $2)', [
        tenant,
        `sub-${tenant}`,
      ]);
      await owner.query('insert into workplaces (id, tenant_id, name) values ($1, $2, $3)', [
        workplace,
        tenant,
        'Clínica',
      ]);
    }
    await owner.query(
      "insert into workplaces (id, tenant_id, name, archived_at) values ($1, $2, 'Antiga', now())",
      [archivedB, tenantB],
    );
    for (const [id, status] of [
      [scheduledB, 'scheduled'],
      [cancelledB, 'cancelled'],
    ] as const) {
      await owner.query(
        `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
           local_date, local_start, duration_minutes, status)
         values ($1, $2, $3, $4, 'Paciente B', '2026-12-02', '14:00', 60, $5)`,
        [id, tenantB, randomUUID(), workplaceB, status],
      );
    }
    await owner.query(
      `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
         local_date, local_start, duration_minutes, status)
       values ($1, $2, $3, $4, 'Paciente A', '2026-12-02', '14:00', 60, 'cancelled')`,
      [randomUUID(), tenantA, randomUUID(), workplaceA],
    );
    app = new pg.Client({ connectionString: db.appUrl });
    await app.connect();
  });

  afterAll(async () => {
    await app.end();
    await owner.end();
  });

  async function rowsOfB() {
    const appointments = await owner.query(
      'select * from appointments where tenant_id = $1 order by id',
      [tenantB],
    );
    const workplaces = await owner.query(
      'select * from workplaces where tenant_id = $1 order by id',
      [tenantB],
    );
    return { appointments: appointments.rows, workplaces: workplaces.rows };
  }

  it("isolation: tenant A cannot change or archive tenant B's rows, cancelled and archived ones included", async () => {
    const before = await rowsOfB();
    await asTenant(app, tenantA, async () => {
      // Reads with no tenant filter see only A: the cancelled read and the archived places.
      const cancelled = await app.query<{ patient_name: string }>(
        "select patient_name from appointments where status = 'cancelled'",
      );
      expect(cancelled.rows).toEqual([{ patient_name: 'Paciente A' }]);
      const places = await app.query<{ id: string }>('select id from workplaces');
      expect(places.rows).toEqual([{ id: workplaceA }]);
      const archived = await app.query('select id from workplaces where archived_at is not null');
      expect(archived.rowCount).toBe(0);

      // Updates with no tenant filter change nothing of B's.
      const statuses = await app.query(
        "update appointments set status = 'missed' where patient_name = 'Paciente B'",
      );
      expect(statuses.rowCount).toBe(0);
      const moved = await app.query(
        "update appointments set local_start = '08:00', patient_name = 'hacked', workplace_id = $1 where id in ($2, $3)",
        [workplaceA, scheduledB, cancelledB],
      );
      expect(moved.rowCount).toBe(0);
      const restored = await app.query(
        "update appointments set status = 'scheduled' where id = $1",
        [cancelledB],
      );
      expect(restored.rowCount).toBe(0);
      const archivedAll = await app.query(
        'update workplaces set archived_at = now() where id <> $1',
        [workplaceA],
      );
      expect(archivedAll.rowCount).toBe(0);
      const unarchived = await app.query('update workplaces set archived_at = null where id = $1', [
        archivedB,
      ]);
      expect(unarchived.rowCount).toBe(0);
    });
    // The columns no change may touch, and deletes, are refused outright.
    await asTenant(app, tenantA, async () => {
      await expect(
        app.query('update appointments set tenant_id = $1', [tenantB]),
      ).rejects.toMatchObject({ code: '42501' });
    });
    await asTenant(app, tenantA, async () => {
      await expect(app.query('update workplaces set name = $1', ['x'])).rejects.toMatchObject({
        code: '42501',
      });
    });
    await asTenant(app, tenantA, async () => {
      await expect(app.query('delete from workplaces')).rejects.toMatchObject({ code: '42501' });
    });
    expect(await rowsOfB()).toEqual(before);
  });
});
