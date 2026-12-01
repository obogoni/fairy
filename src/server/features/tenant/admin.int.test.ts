import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { asOwner, invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

/**
 * Runs the owner's admin command as the owner would, against the test database. pnpm adds its
 * own lines to stderr when a script fails, so stderr is checked line by line.
 */
function admin(...args: string[]) {
  const result = spawnSync('pnpm', ['-s', 'admin', ...args], {
    env: { ...process.env, DATABASE_ADMIN_URL: db.fairyAdminUrl },
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

async function invitation(email: string) {
  return asOwner(db.ownerUrl, async (client) => {
    const result = await client.query<{ email: string; tenant_id: string | null }>(
      'select email, tenant_id from invitations where email = $1',
      [email],
    );
    return result.rows;
  });
}

function uniqueAddress(prefix: string): string {
  return `${prefix}.${randomUUID().slice(0, 8)}@gmail.com`;
}

describe('admin command', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp({ DATABASE_URL: db.appUrl });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('admin invite stores a lowercase pending invitation', async () => {
    const email = uniqueAddress('ana');
    const mixed = email.replace('ana', 'Ana').replace('gmail', 'Gmail');
    const result = admin('invite', mixed);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`invited ${email}\n`);
    expect(await invitation(email)).toEqual([{ email, tenant_id: null }]);
  });

  it('admin invite refuses duplicates with 1 and bad input with 2', async () => {
    const pending = uniqueAddress('pendente');
    expect(admin('invite', pending).status).toBe(0);
    const accepted = newIdentity();
    await invite(db.ownerUrl, accepted.email);
    await signIn(testApp.app.getHttpServer(), accepted);

    for (const email of [pending, accepted.email, pending.toUpperCase()]) {
      const again = admin('invite', email);
      expect(again.status, email).toBe(1);
      expect(again.stderr.split('\n'), email).toContain(`already invited: ${email.toLowerCase()}`);
      expect(again.stdout, email).toBe('');
    }
    for (const args of [['invite'], ['invite', 'sem-arroba'], ['invite', 'a@b', 'extra'], []]) {
      const bad = admin(...args);
      expect(bad.status, args.join(' ')).toBe(2);
      expect(bad.stderr, args.join(' ')).toContain('usage: pnpm admin');
    }
    expect(await invitation('sem-arroba')).toEqual([]);
  });

  it('admin withdraw deletes a pending invitation and sign-in is then refused', async () => {
    const identity = newIdentity();
    expect(admin('invite', identity.email).status).toBe(0);
    const result = admin('withdraw', identity.email);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`withdrawn ${identity.email}\n`);
    expect(await invitation(identity.email)).toEqual([]);

    const run = await signIn(testApp.app.getHttpServer(), identity);
    expect(run.location).toBe('/acesso-recusado');
  });

  it('admin withdraw refuses absent and accepted invitations', async () => {
    const absent = uniqueAddress('ausente');
    const accepted = newIdentity();
    await invite(db.ownerUrl, accepted.email);
    await signIn(testApp.app.getHttpServer(), accepted);
    const before = await invitation(accepted.email);

    for (const email of [absent, accepted.email]) {
      const result = admin('withdraw', email);
      expect(result.status, email).toBe(1);
      expect(result.stderr.split('\n'), email).toContain(`not pending: ${email}`);
    }
    expect(await invitation(accepted.email)).toEqual(before);
    expect(before[0]?.tenant_id).not.toBeNull();
    const usage = admin('withdraw');
    expect(usage.status).toBe(2);
  });

  it('admin list prints every invitation oldest first', async () => {
    const accepted = newIdentity();
    expect(admin('invite', accepted.email).status).toBe(0);
    await signIn(testApp.app.getHttpServer(), accepted);
    const pending = uniqueAddress('lista');
    expect(admin('invite', pending).status).toBe(0);

    const result = admin('list');
    expect(result.status).toBe(0);
    const expected = await asOwner(db.ownerUrl, async (client) => {
      const rows = await client.query<{
        email: string;
        tenant_id: string | null;
        created_at: Date;
      }>('select email, tenant_id, created_at from invitations order by created_at, id');
      return rows.rows.map(
        (row) =>
          `${row.email} ${row.tenant_id === null ? 'pending' : 'accepted'} ${row.created_at.toISOString()}`,
      );
    });
    const lines = result.stdout.trimEnd().split('\n');
    expect(lines).toEqual(expected);
    expect(lines.at(-1)).toMatch(new RegExp(`^${pending} pending \\d{4}-\\d\\d-\\d\\dT[\\d:.]+Z$`));
    expect(lines).toContainEqual(expect.stringMatching(new RegExp(`^${accepted.email} accepted `)));
  });
});
