// A sibling checkout with its own ports and databases (docs/conventions/worktrees.md).
// Usage: pnpm worktree add <branch> | remove <branch>
// Exit codes: 0 done, 1 refused or failed, 2 bad usage.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import pg from 'pg';
import {
  pickSlot,
  slotPorts,
  withDatabase,
  worktreeEnv,
  worktreeNames,
  type WorktreeNames,
} from './worktree-env.ts';

const USAGE = 'usage: pnpm worktree add <branch> | remove <branch>';

class Refused extends Error {}

/** The advisory lock `add` holds from choosing a slot to writing it in the worktree's `.env`. */
const ADD_LOCK = 'fairy pnpm worktree add';

function fail(code: number, message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function say(message: string): void {
  process.stdout.write(`${message}\n`);
}

function git(args: string[], cwd?: string): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** Runs a command with its output shown, and throws when it fails. */
function run(command: string, args: string[], cwd: string, env?: NodeJS.ProcessEnv): void {
  const result = spawnSync(command, args, { cwd, env: env ?? process.env, stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Refused(`${command} ${args.join(' ')} failed`);
  }
}

function mainCheckout(): string {
  return dirname(git(['rev-parse', '--path-format=absolute', '--git-common-dir']).trim());
}

function worktreePaths(main: string): string[] {
  return git(['worktree', 'list', '--porcelain'], main)
    .split('\n')
    .filter((line) => line.startsWith('worktree '))
    .map((line) => line.slice('worktree '.length));
}

function readEnv(path: string): Record<string, string | undefined> {
  return existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
}

/** The owner's URL pointed at the `postgres` database, to create and drop the worktree's. */
function adminUrl(env: Record<string, string | undefined>): string {
  const owner = env.DATABASE_OWNER_URL;
  if (owner === undefined) {
    throw new Refused('DATABASE_OWNER_URL is not set in .env');
  }
  return withDatabase(owner, 'postgres');
}

async function withAdmin<T>(url: string, use: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  // A connection Postgres drops while idle (the lock's, during `pnpm install`) emits 'error';
  // unheard, it would kill the process before `add` could roll back.
  client.on('error', (error) => {
    say(`Lost a Postgres connection (${error.message}); carrying on.`);
  });
  try {
    await client.connect();
  } catch (error) {
    throw new Refused(
      `cannot reach Postgres (${error instanceof Error ? error.message : String(error)}); ` +
        'start it with `docker compose up -d --wait db oidc`',
    );
  }
  try {
    return await use(client);
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function databaseExists(client: pg.Client, name: string): Promise<boolean> {
  const result = await client.query('select 1 from pg_database where datname = $1', [name]);
  return result.rowCount === 1;
}

/** `main`, or `origin/main` in a clone that never checked it out. */
function baseRef(main: string): string {
  const local = spawnSync('git', ['show-ref', '--verify', '--quiet', 'refs/heads/main'], {
    cwd: main,
  });
  return local.status === 0 ? 'main' : 'origin/main';
}

async function add(branch: string): Promise<void> {
  const names = worktreeNames(branch);
  if (spawnSync('git', ['check-ref-format', '--branch', branch]).status !== 0) {
    throw new Refused(`"${branch}" is not a valid branch name`);
  }
  const main = mainCheckout();
  const sourcePath = existsSync(join(main, '.env')) ? '.env' : '.env.example';
  const source = readFileSync(join(main, sourcePath), 'utf8');
  // One `add` at a time per Postgres: a second waits, so it sees the first one's slot. Postgres
  // drops the lock with the connection, so a killed `add` leaves none behind.
  await withAdmin(adminUrl(parseEnv(source)), async (lock) => {
    const free = await lock.query<{ locked: boolean }>(
      `select pg_try_advisory_lock(hashtext('${ADD_LOCK}')) as locked`,
    );
    if (free.rows[0]?.locked !== true) {
      say('Waiting for another pnpm worktree add to finish.');
      await lock.query(`select pg_advisory_lock(hashtext('${ADD_LOCK}'))`);
    }
    await addLocked(branch, names, main, { path: sourcePath, text: source });
  });
}

async function addLocked(
  branch: string,
  names: WorktreeNames,
  main: string,
  source: { path: string; text: string },
): Promise<void> {
  const target = resolve(main, '..', names.directory);
  if (existsSync(target)) {
    throw new Refused(`${target} already exists`);
  }
  const used = worktreePaths(main)
    .filter((path) => path !== main)
    .map((path) => Number(readEnv(join(path, '.env')).WORKTREE_SLOT))
    .filter((slot) => Number.isInteger(slot));
  const slot = pickSlot(used);

  const envText = worktreeEnv(source.text, { slot, slug: names.slug });
  const env = parseEnv(envText);
  const admin = adminUrl(env);
  // Checked before anything is created, so a refusal leaves nothing behind.
  await withAdmin(admin, async (client) => {
    for (const database of [names.database, names.e2eDatabase]) {
      if (await databaseExists(client, database)) {
        throw new Refused(`database ${database} already exists; drop it or pick another branch`);
      }
    }
  });

  const branchExists =
    spawnSync('git', ['show-ref', '--verify', '--quiet', `refs/heads/${branch}`], { cwd: main })
      .status === 0;
  const remoteExists =
    !branchExists &&
    spawnSync('git', ['show-ref', '--verify', '--quiet', `refs/remotes/origin/${branch}`], {
      cwd: main,
    }).status === 0;
  const worktreeArgs = branchExists
    ? ['worktree', 'add', target, branch]
    : remoteExists
      ? ['worktree', 'add', '--track', '-b', branch, target, `origin/${branch}`]
      : ['worktree', 'add', '--no-track', '-b', branch, target, baseRef(main)];

  let createdDatabase = false;
  run('git', worktreeArgs, main);
  try {
    writeFileSync(join(target, '.env'), envText);
    say(`Wrote .env from the main checkout's ${source.path} (slot ${String(slot)}).`);
    run('pnpm', ['install', '--frozen-lockfile'], target);
    await withAdmin(admin, (client) => client.query(`create database ${names.database}`));
    createdDatabase = true;
    run('pnpm', ['-s', 'db:migrate'], target, {
      ...process.env,
      DATABASE_OWNER_URL: env.DATABASE_OWNER_URL,
    });
  } catch (error) {
    say('Rolling back the worktree.');
    spawnSync('git', ['worktree', 'remove', '--force', target], { cwd: main, stdio: 'inherit' });
    if (!branchExists) {
      spawnSync('git', ['branch', '-D', branch], { cwd: main, stdio: 'inherit' });
    }
    if (createdDatabase) {
      await withAdmin(admin, (client) =>
        client.query(`drop database if exists ${names.database} with (force)`),
      ).catch(() => undefined);
    }
    throw error;
  }

  const ports = slotPorts(slot);
  say('');
  say(`Worktree ready: ${target} (branch ${branch}, slot ${String(slot)})`);
  say(`  pnpm dev   -> http://localhost:${String(ports.vitePort)} (API on ${String(ports.port)})`);
  say(`  pnpm e2e   -> port ${String(ports.e2ePort)}, database ${names.e2eDatabase}`);
  say(`  database   -> ${names.database}`);
  say(`Remove it with: pnpm worktree remove ${branch}`);
}

async function remove(branch: string): Promise<void> {
  const names = worktreeNames(branch);
  const main = mainCheckout();
  const target = resolve(main, '..', names.directory);
  if (!worktreePaths(main).includes(target)) {
    throw new Refused(`${target} is not a worktree of this repository`);
  }
  const env = readEnv(join(target, '.env'));
  const admin = adminUrl(Object.keys(env).length > 0 ? env : readEnv(join(main, '.env')));
  // Connected first, so a Postgres that is down leaves the worktree and its databases together.
  await withAdmin(admin, async (client) => {
    // Without --force, git refuses a worktree with changes, and the databases stay with it.
    const removed = spawnSync('git', ['worktree', 'remove', target], {
      cwd: main,
      stdio: 'inherit',
    });
    if (removed.status !== 0) {
      throw new Refused(`git kept ${target}: commit or discard its changes first`);
    }
    for (const database of [names.database, names.e2eDatabase]) {
      await client.query(`drop database if exists ${database} with (force)`);
    }
  });
  say(`Removed ${target} and its databases; branch ${branch} is kept.`);
}

const [command, branch, ...extra] = process.argv.slice(2);
if ((command !== 'add' && command !== 'remove') || branch === undefined || extra.length > 0) {
  fail(2, USAGE);
}
try {
  await (command === 'add' ? add(branch) : remove(branch));
} catch (error) {
  fail(1, error instanceof Error ? error.message : String(error));
}
