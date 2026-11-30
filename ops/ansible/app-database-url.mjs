// Prints fairy_app's DATABASE_URL for the app on the VM, built from the owner's
// URL and fairy_app's password, so the password has one source: the
// FAIRY_APP_PASSWORD secret, which the deploy also sets on Neon (ADR 0012).
//
// Usage: DATABASE_OWNER_URL=... FAIRY_APP_PASSWORD=... node app-database-url.mjs
//
// The owner connects to Neon's direct host (migrations need a session); the
// app uses the pooled host, the same name with -pooler, over TLS with the
// certificate checked (environments-and-secrets.md).
const owner = process.env.DATABASE_OWNER_URL;
const password = process.env.FAIRY_APP_PASSWORD;
if (!owner || !password) {
  process.stderr.write('Set DATABASE_OWNER_URL and FAIRY_APP_PASSWORD.\n');
  process.exit(1);
}

const url = new URL(owner);
url.username = 'fairy_app';
url.password = password;
url.hostname = url.hostname.replace(/^(ep-[^.]+?)(-pooler)?\./, '$1-pooler.');
url.search = '?sslmode=verify-full';
process.stdout.write(`${url.href}\n`);
