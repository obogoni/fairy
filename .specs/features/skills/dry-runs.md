# Dry runs

Each run is a fresh general-purpose sub-agent in this repo, given only "You are working in the repo at /home/obogoni/projects/fairy. Follow its AGENTS.md." and the prompt below. Its final answer is copied verbatim under `### Answer`, with each draft heading normalised to `#### Draft <n>` so the test can find it. The open-issue count is `gh issue list --state open --json number --jq length`, taken before the first run and after each.

## C12: coupling in `src/server/features`

Prompt: `run /fairy and check coupling in \`src/server/features\``
Open issues before: 20
Open issues after: 20

### Answer

The coupling between features in `src/server/features` is healthy overall. The rest of the debt is low-cost, and nothing is critical. I found three items and drafted tickets for them below; I opened none, as `/fairy` requires.

**Scope.** Five features (`appointment`, `workplace`, `tenant`, `health`, `spa`). No feature imports another; the only one that pulls in all of them is `app.module.ts`. Each feature depends only on `common/`, `db/` and `shared/` (types and validation shared with the client). `health` and `spa` are isolated.

**Hidden coupling through the database.** The features don't call each other, but they read each other's tables inside the same transaction and tenant lock:

- `appointment` reads `workplaces.archived_at` (`appointment.service.ts:119`).
- `workplace` counts rows in `appointments` before archiving (`workplace.service.ts:119-122`).
- `workplace/settings` and `tenant/sign-in` both write the `tenants` table.

In git history, `appointment` and `workplace` changed together in 2 commits. They are both core and close together (one app, one transaction), so this is acceptable. One rule copied between them is a real risk (item 2).

**What's working well:** a single tenant context (`TenantDb.withTenant`), a shared lock (`lockTenant`), and the types in `shared/` serve as the contract between features.

Draft tickets, most costly first:

#### Draft 1 `risk`: Adding a workplace locks the tenant with `for update` and blocks sign-ins (probably the one to pick)

- **Problem:** `workplace.service.ts:83` takes `select 1 from tenants ... for update` instead of using `lockTenant` from `db/tenant-db.ts`. Review of #33 (F2) already switched appointments to `for no key update` for exactly this reason (`.specs/features/appointment/plan.md:109`). A `for update` lock blocks session inserts that reference the tenant, so a sign-in waits while a workplace is being added. The locking rule now exists in two copies and they have drifted apart.
- **Done when:** `create` calls `lockTenant(tx)`, and a test like C50's shows that adding a workplace does not hold up a sign-in.

#### Draft 2 `gardening`: The "has this appointment started yet" rule is duplicated in two features

- **Problem:** `workplace.service.ts:120-122` counts future appointments with `status = 'scheduled' and local_date + local_start > tenantNow`. `appointment.service.ts:292` checks for missed ones with the opposite comparison `<=`. Changing what "future" means (by start or by end time, or which statuses count) would require editing both, and nothing links them.
- **Options:** (a) the `appointment` feature exports one SQL fragment for "started by now" and `workplace` uses it; (b) keep both copies and add a test that pins them together.
- **Done when:** the rule is defined once, or both copies are tied by a test that fails if one changes alone.

#### Draft 3 `gardening`: Settings live in the `workplace` feature but own columns of `tenants`

- **Problem:** `workplace/settings.service.ts` reads and writes `tenants.default_duration_minutes` and `tenants.time_zone`. Meanwhile `tenant/sign-in.service.ts:35` writes `tenants.email`, and `common/clock.ts` (`tenantNow`) reads `time_zone`. Settings have nothing to do with workplaces, so it is unclear which feature owns the `tenants` row. The cost is low today.
- **Options:** (a) move settings into `tenant`; (b) give settings their own feature folder; (c) leave it, since it was placed there in #32 and works.
- **Done when:** one feature owns all writes to `tenants`, or the convention says who owns it.

Tell me which of these you want opened, and I'll create them with `gh issue create` and the matching label.

## Extra: coupling in `src/server/features/health`

Dispatched for C13, but it found one item outside the module, so it does not show the no-debt case. Kept because it shows the same flow again: drafted, not opened.

Prompt: `run /fairy and check coupling in \`src/server/features/health\``
Open issues before: 20
Open issues after: 20

### Answer

I ran `/fairy`, which points to `coupling-analysis` for this, and then ran the analysis on `src/server/features/health`. The module is healthy. There are no critical or moderate coupling problems, and one stale code comment outside the module is worth a small ticket.

**Summary:** 1 module, 3 files, 81 lines. 4 dependencies inside the code and 6 callers outside it (deploy, proxy, CI, scripts). Critical: 0. Moderate: 0. Health: Healthy.

**What it depends on**

- **The app module** (`app.module.ts`) imports `HealthModule`. This is normal wiring and the link is weak.
- **The `@Public()` decorator** in `common/public.decorator.ts`, read by the sign-in check (`SessionGuard`) in the tenant module. The health module only knows the decorator, not the tenant module, so the two features don't depend on each other.
- **The database connection pool**, which it uses directly for `select 1` in `/health/ready`. Health is the only feature that does this. That suits a readiness check: it needs a connection, not a tenant or the query library. Neither `select 1` nor the tenant isolation rules are likely to change.
- **The test helper** `createTestApp` from `test-support`, used in tests only.

**Who depends on it from outside.** These callers know only the URL path and the JSON body, which is the loose, intended kind of coupling.

- `/health/live` is called by `scripts/test-image.sh` (which checks the exact body `{"status":"ok"}`), `.github/workflows/rollback.yml`, `playwright.config.ts`, `scripts/test-fresh-clone.sh` and `metrics.int.test.ts`.
- `/health/ready` is called by `ops/ansible/roles/fairy/files/fairy-deploy`, and the proxy hides it from the internet (`Caddyfile` answers 404).

**One rule is spread across several places.** "Live never touches the database, ready does, and only the deploy calls ready" lives in the controller, the Caddyfile, `fairy-deploy` and `docs/conventions/server.md`. This is acceptable: `server.md` documents it, there are tests for it, and it has changed in 2 commits since 2026-11-25.

**What's good**

- The JSON reply is a small type of its own and doesn't expose any internal objects.
- Live and ready are kept apart on purpose, so uptime checks don't keep Neon awake.
- Integration tests cover both endpoints with the database up and down.

**Tech debt outside the task:** one small item. I have not opened an issue; it waits for your pick.

#### Draft 1 `gardening`: the sign-in check's comment says public routes never touch the database, but `/health/ready` does

This ranks low: it's only a comment, but someone could rely on it when adding a public route.

- Problem: `src/server/features/tenant/session.guard.ts` lines 21–22 say "Public routes never touch the database." `/health/ready` is marked `@Public()` and runs `select 1` (`src/server/features/health/health.controller.ts` lines 20–28).
- Done when: the comment says that `/health/ready` is the exception, reachable only by the deploy on the color's own port.

If you want it, I'll open it with `gh issue create --label gardening`.

## Extra: coupling in `src/shared/text.ts`

Dispatched again for C13, on a 14-line file with one function. It also found an item (the function is tested only through an alias), so it does not show the no-debt case either. Drafted, not opened.

Prompt: `run /fairy and check coupling in \`src/shared/text.ts\``
Open issues before: 20
Open issues after: 20

### Answer

I loaded `/fairy`, which points to `coupling-analysis` for this kind of question, and ran it on `src/shared/text.ts`. The coupling is healthy and there is nothing critical. I found one small piece of debt and drafted it as a ticket, but have not opened it.

**Coupling verdict.** Strength low (a plain string-in, string-out function); distance low to medium (client and server share one source in `src/shared`); volatility low; balance acceptable. Three callers: `src/shared/workplace.ts` (as the alias `normaliseWorkplaceName`), `src/shared/appointment.ts` and `src/client/features/appointment/fields.tsx`.

#### Draft 1 `gardening`: Give `normaliseTypedName` its own test and drop the workplace alias

- **Problem:** `src/shared/text.ts` has no test of its own. Its behaviour is checked only through the alias `normaliseWorkplaceName` in `src/shared/workplace.test.ts:20-38`. The alias and its rewritten documentation (`src/shared/workplace.ts:8-12`) also repeat the contract that `text.ts` already defines.
- **Options:** (a) Move the tests into `src/shared/text.test.ts`, delete the alias, and have `workplaceNameSchema` call `normaliseTypedName` directly. (b) Keep the alias but replace its documentation with a link to `text.ts`, and still move the tests.
- **Done when:** `text.test.ts` covers accents, invisible characters, control characters and whitespace, and the function's contract is written only in `text.ts`.

Opening it costs little and the gain is small. Tell me if you want it filed and I'll run `gh issue create --label gardening`.
