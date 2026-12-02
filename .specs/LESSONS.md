# LESSONS - auto-maintained by scripts/lessons.py

> Machine-owned. Do NOT hand-edit. Changes are overwritten on the next `lessons.py` write.
> Canonical state lives in `.specs/lessons.json`. Edit lessons only via the script.
> promote_threshold=2 distinct features · window_days=45 · quarantine_threshold=2

## Confirmed (load these at Plan/Checks)

Corroborated across multiple features. Safe to apply as guidance.

_none_

## Candidates (under observation - do NOT load as guidance yet)

Seen once or not yet corroborated. Tracked, not trusted.

### L-001 - Check role creation for every SQL spelling: CREATE ROLE, CREATE USER (login by default), CREATE GROUP, and ALTER ROLE/USER ... LOGIN.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `migrations` · harmful: 0
- features: hello-world-skeleton
- evidence: C35 tests/repo/migrations-roles.test.ts (migrations)
- last seen: 2026-11-24T21:08:48Z

### L-002 - Name the test in every run proof line; a file path alone matches any passing test in that file.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: hello-world-skeleton
- evidence: C4 proof line in checks.md (e2e)
- last seen: 2026-11-24T21:08:48Z

### L-003 - Log a header value only after validating its format, and use every header the logger reads as a canary carrier.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `logging` · harmful: 0
- features: hello-world-skeleton
- evidence: src/server/logging/request-line.ts ip field (logging)
- last seen: 2026-11-24T21:08:48Z

### L-004 - Prove a per-request logging rule on every serving path: API routes, static files served before the framework, and the SPA fallback.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `logging` · harmful: 0
- features: hello-world-skeleton
- evidence: C21 src/server/logging/logging.int.test.ts (logging)
- last seen: 2026-11-24T21:08:48Z

### L-005 - Guard files that must never change with git diff --diff-filter=a (everything but additions), not a list of change types.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ci` · harmful: 0
- features: hello-world-skeleton
- evidence: scripts/check-migrations-untouched.sh diff-filter (ci)
- last seen: 2026-11-24T21:08:48Z

### L-006 - Set search_path with pg_temp last on every security definer function, and revoke TEMP from app roles, so a temporary table cannot shadow a real one.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `migrations` · harmful: 0
- features: tenant
- evidence: db/migrations/0002_tenant_sign_in.sql (Verifier finding 1) (migrations)
- last seen: 2026-12-01T22:20:24Z

### L-007 - Prove a race by holding one transaction open at the database while the second call runs, not by firing HTTP requests in parallel.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `concurrency` · harmful: 0
- features: tenant
- evidence: C6 sign-in.int.test.ts (Verifier finding 2) (concurrency)
- last seen: 2026-12-01T22:20:24Z

### L-008 - Give every failure case a criterion names its own example in the test, even when the library already rejects it.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `auth` · harmful: 0
- features: tenant
- evidence: C10 sign-in.int.test.ts (Verifier finding 3) (auth)
- last seen: 2026-12-01T22:20:24Z

### L-009 - Normalise user-typed names to Unicode NFC and strip format characters before comparing or storing them.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `validation` · harmful: 0
- features: workplace
- evidence: Verifier finding 1, workplace.int.test.ts C36 (validation)
- last seen: 2026-12-02T00:24:53Z

### L-010 - Pin the collation of a case-insensitive index and assert it in a schema test; the test database's locale can hide a missing one.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `migrations` · harmful: 0
- features: workplace
- evidence: Verifier finding 7, schema.int.test.ts C38 (migrations)
- last seen: 2026-12-02T00:24:53Z

### L-011 - Scope an error-message assertion to the field it belongs to, not the whole page.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: workplace
- evidence: Verifier finding 3, workplace.spec.ts C20 (e2e)
- last seen: 2026-12-02T00:24:53Z

### L-012 - Prove an API claim through the API, not by reading the table behind it.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `api` · harmful: 0
- features: workplace
- evidence: Verifier finding 4, workplace.int.test.ts C28 (api)
- last seen: 2026-12-02T00:24:53Z

### L-013 - Test a save failure both as an error response and as a request that never answers.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: workplace
- evidence: Verifier finding 6, workplace.spec.ts C15 (e2e)
- last seen: 2026-12-02T00:24:53Z

### L-014 - Treat a name made only of invisible characters as blank.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `validation` · harmful: 0
- features: workplace
- evidence: Verifier finding 2, workplace.int.test.ts C37 (validation)
- last seen: 2026-12-02T00:24:53Z

### L-015 - Name in each check every test its claim needs, including existing ones.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `checks` · harmful: 0
- features: workplace
- evidence: Verifier finding 5, checks.md C30 (checks)
- last seen: 2026-12-02T00:24:53Z

## Quarantined (failed when applied - ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
