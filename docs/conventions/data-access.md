# Data access

Why: [ADR 0003](../adr/0003-drizzle-database-first-with-dbmate.md), [ADR 0004](../adr/0004-explicit-tenant-context-per-transaction.md), [ADR 0014](../adr/0014-postgres-19.md).

## Tools

- Postgres 19 everywhere: Neon, `compose.yaml` and CI. Upgrade all three together.
- Drizzle on the `pg` driver, for queries. Raw SQL through Drizzle's `sql` tag is fine where it reads better.
- The schema comes from the database. `pnpm db:migrate` runs dbmate, then `pnpm db:pull` runs `drizzle-kit pull` into `src/server/db/generated/` with `introspect.casing: 'camel'`, and formats it.
- Commit the migration and the regenerated schema together. Never edit generated files.
- **Never run `drizzle-kit generate`, `migrate` or `push`.** Only dbmate changes the schema.

## Neon

- **Made by hand in the console** in #20, with no roles created there (D2). #22 brings the project under Terraform.
- One project in AWS São Paulo on the Free plan. The database is `fairydb`, owned by `fairydb_owner`.
- **Two hosts.** The console's connection string defaults to the pooled host (`ep-…-pooler…`). Migrations connect as the owner to the **direct** host, the same name without `-pooler`, because they need a session. The app connects as `fairy_app` to the **pooled** host. `ops/ansible/app-database-url.mjs` builds the app's URL from the owner's.
- The app uses `sslmode=verify-full`: TLS 1.3, with Neon's certificate checked. Through the pooler, `pg_stat_ssl` reports `ssl: false`; that's the hop from the pooler to Postgres inside Neon, not the app's connection. Check the client's socket instead.
- The first query after Neon has scaled to zero takes about 2 s.
- `fairy_app`'s password is the `FAIRY_APP_PASSWORD` secret. The deploy sets it with `alter role` on every run, through `psql`'s `\getenv`, so it's never on a command line or in a log.

## Roles (D2)

| Role | Used by | Rights |
|---|---|---|
| owner | dbmate, from CI | owns the tables; migrations only |
| `fairy_app` | the app | not the owner, no `BYPASSRLS`; created in a migration, never in Neon's console (console roles bypass RLS) |
| `fairy_admin` | the owner's admin command (`pnpm admin`) | executes `admin_invite`, `admin_withdraw`, `admin_list` only; no table grants |

## Tenant context

Every query on tenant data runs inside `TenantDb.withTenant`:

```ts
@Injectable()
export class TenantDb {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  withTenant<T>(tenantId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
      return fn(tx);
    });
  }
}
```

- Pass the tenant id as an argument from `@TenantId()` to the service. Never use request-scoped providers or CLS for it.
- **Policies call `app_tenant_id()`**, for example `using (tenant_id = app_tenant_id()) with check (tenant_id = app_tenant_id())`. Never read the setting in a policy directly (after a transaction, a pooled connection reads it as `''`, and `''::uuid` throws). With no tenant set, queries see no rows. A schema test fails on any policy that doesn't use it.
- Work done before a tenant is known uses narrow `security definer` functions, only for the three operations D2 allows: `session_tenant(token_hash)`, `tenant_for_subject(subject)` and `accept_invitation(email, subject, new_tenant_id)`. Only `fairy_app` may execute them. They run as the migration owner, which bypasses RLS (superuser locally and in CI, `BYPASSRLS` on Neon's console-made owner, checked 2026-12-01).
- The migration that creates them stops unless its owner has `rolsuper` or `rolbypassrls` on its own role: BYPASSRLS inherited through membership (Neon's `neon_superuser`) doesn't apply.
- Every function is executable by `PUBLIC` by default: revoke that, then grant each one to its single caller.
- Every `security definer` function sets `search_path = pg_catalog, public, pg_temp`, with `pg_temp` last. Left out, Postgres searches the caller's temporary tables first, so a temporary table could stand in for a real one. As a second guard, `temporary` on the database is revoked from `public`. A schema test checks both.

## Pool

One `pg.Pool` with a small `max` and a short `idleTimeoutMillis`, so Neon can sleep (D3). Spike #3 sets the values.
