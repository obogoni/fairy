// The owner's admin command: invitations, without a screen (Tenant plan, S4).
// Usage: pnpm admin invite <email> | withdraw <email> | list
// Connects with DATABASE_ADMIN_URL as fairy_admin, which may only call the admin functions.
// Exit codes: 0 done, 1 refused or failed, 2 bad usage.
import { existsSync } from 'node:fs';
import pg from 'pg';
import { v7 as uuidv7 } from 'uuid';

const USAGE = 'usage: pnpm admin invite <email> | withdraw <email> | list';
const EMAIL = /^[^\s@]+@[^\s@]+$/;

function fail(code: number, message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
const url = process.env.DATABASE_ADMIN_URL;
if (!url) {
  fail(2, 'DATABASE_ADMIN_URL is not set');
}

const [command, argument, ...extra] = process.argv.slice(2);
const needsEmail = command === 'invite' || command === 'withdraw';
if (
  !(needsEmail || command === 'list') ||
  extra.length > 0 ||
  (needsEmail && (argument === undefined || !EMAIL.test(argument))) ||
  (command === 'list' && argument !== undefined)
) {
  fail(2, USAGE);
}
const email = argument?.toLowerCase() ?? '';

const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
  if (command === 'invite') {
    const result = await client.query<{ ok: boolean }>('select admin_invite($1, $2) as ok', [
      uuidv7(),
      email,
    ]);
    if (result.rows[0]?.ok !== true) {
      fail(1, `already invited: ${email}`);
    }
    process.stdout.write(`invited ${email}\n`);
  } else if (command === 'withdraw') {
    const result = await client.query<{ ok: boolean }>('select admin_withdraw($1) as ok', [email]);
    if (result.rows[0]?.ok !== true) {
      fail(1, `not pending: ${email}`);
    }
    process.stdout.write(`withdrawn ${email}\n`);
  } else {
    const result = await client.query<{ email: string; accepted: boolean; created_at: Date }>(
      'select email, accepted, created_at from admin_list()',
    );
    for (const row of result.rows) {
      const status = row.accepted ? 'accepted' : 'pending';
      process.stdout.write(`${row.email} ${status} ${row.created_at.toISOString()}\n`);
    }
  }
} catch (error) {
  const code = (error as { code?: unknown }).code;
  fail(1, `database error${typeof code === 'string' ? ` ${code}` : ''}`);
} finally {
  await client.end().catch(() => undefined);
}
