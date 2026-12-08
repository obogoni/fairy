// Starts the built app for Playwright against a fresh, migrated database and the mock issuer.
// Usage: node scripts/e2e-server.mjs <port>   (needs `pnpm build` and `docker compose up db oidc`)
import { execFileSync, spawn } from 'node:child_process';
import pg from 'pg';

const port = process.argv[2] ?? '3100';
const adminUrl =
  process.env.TEST_ADMIN_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';
const password = process.env.TEST_FAIRY_APP_PASSWORD ?? 'fairy_app_local';
const issuer = process.env.TEST_OIDC_ISSUER ?? 'http://localhost:8090/google';
// Its own per worktree, so two runs don't drop each other's (worktrees.md).
const database = process.env.E2E_DATABASE ?? 'fairy_e2e';
if (!/^[a-z_][a-z0-9_]*$/.test(database)) {
  throw new Error(`E2E_DATABASE must be a plain lowercase name, got ${database}`);
}

function urlFor(user, pass) {
  const url = new URL(adminUrl);
  url.username = user;
  url.password = pass;
  url.pathname = `/${database}`;
  url.searchParams.set('sslmode', 'disable');
  return url.toString();
}

const admin = new pg.Client({ connectionString: adminUrl });
await admin.connect();
await admin.query(`drop database if exists ${database} with (force)`);
await admin.query(`create database ${database}`);

const ownerUrl = urlFor(new URL(adminUrl).username, decodeURIComponent(new URL(adminUrl).password));
execFileSync('pnpm', ['-s', 'db:migrate'], {
  env: { ...process.env, DATABASE_OWNER_URL: ownerUrl },
  stdio: 'inherit',
});
await admin.query(`alter role fairy_app login password ${admin.escapeLiteral(password)}`);
await admin.end();

// localhost, not 127.0.0.1: browsers keep Secure (__Host-) cookies from http://localhost only.
const app = spawn('node', ['dist/server/main.js'], {
  env: {
    ...process.env,
    APP_ENV: 'test',
    PORT: port,
    PUBLIC_URL: `http://localhost:${port}`,
    DATABASE_URL: urlFor('fairy_app', password),
    GOOGLE_ISSUER: issuer,
    GOOGLE_CLIENT_ID: 'fairy-e2e',
    GOOGLE_CLIENT_SECRET: 'fairy-e2e-secret',
    CLIENT_DIST: 'dist/client',
  },
  stdio: 'inherit',
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => app.kill(signal));
}
app.on('exit', (code) => process.exit(code ?? 0));
