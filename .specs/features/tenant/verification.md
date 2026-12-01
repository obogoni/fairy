# Tenant verification

**Verdict**: PASS
**Proofs**: `proofs.md` at 9ed36b6
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `tests/e2e/sign-in.spec.ts` `signed out, any path shows Entrar` (phone, desktop) | yes - `/` and `/ajustes` land on `/entrar` with the drawn texts and button (screen comparison not judged here) |
| C2 | `sign-in.int.test.ts` `GET /auth/google redirects to the issuer with prompt, state, nonce and PKCE` | yes - asserts prompt, response_type, S256, and that the cookie's verifier hashes to the challenge |
| C3 | `sign-in.int.test.ts` `first sign-in with a pending invitation creates the tenant and accepts it` | yes |
| C4 | `sign-in.int.test.ts` `a later sign-in by the same subject with a new e-mail keeps the tenant and updates the e-mail` | yes |
| C5 | `authority.test.ts` `isAuthoritative holds only for verified Gmail or a matching Workspace domain` | yes - the four plan examples plus five more |
| C6 | `sign-in.int.test.ts` `two simultaneous first sign-ins by the same subject create one tenant` | partly - asserts one tenant and two sessions, but nothing forces the two callbacks to overlap inside `accept_invitation`; a version without the row lock and the `unique_violation` handler would most likely pass too. Forced overlap in the database (own probe P6) held |
| C7 | `sign-in.int.test.ts` `the session cookie has the __Host- attributes and only its hash is stored` | yes |
| C8 | `authority.test.ts` `safeReturnTo keeps paths inside Fairy and falls back to /`; `sign-in.int.test.ts` `sign-in returns to a safe returnTo and to / otherwise` | yes - all six plan examples, at both layers |
| C9 | `tests/e2e/sign-in.spec.ts` `an invited dentist signs in and lands on Ajustes` (phone, desktop) | yes - CONTA texts and button, no LOCAIS, no e-mail (screen comparison not judged here) |
| C10 | `sign-in.int.test.ts` `a failed callback creates nothing and returns to /entrar` | yes for its four cases (issuer error, state, no cookie, PKCE); AC 10's nonce case is not exercised (own probe P5: it holds) |
| C11 | `sign-in.int.test.ts` `an address with no invitation is refused with not_invited and nothing is created` | yes |
| C12 | `sign-in.int.test.ts` `a non-authoritative address is refused with unverified_address even when invited` | yes - unverified Gmail and Workspace without `hd`, both invited; invitations stay pending |
| C13 | `sign-in.int.test.ts` `an invitation accepted by another subject is refused with invitation_taken` | yes |
| C14 | `tests/e2e/refusal.spec.ts` `not_invited shows the refusal with the address` (phone, desktop) | yes (screen comparison not judged here) |
| C15 | `tests/e2e/refusal.spec.ts` `unverified_address shows its own text` (phone, desktop) | yes - title, body with address, next step verbatim |
| C16 | `tests/e2e/refusal.spec.ts` `invitation_taken shows its own text` (phone, desktop) | yes |
| C17 | `tests/e2e/refusal.spec.ts` `Entrar com outra conta starts sign-in again` (phone, desktop) | yes |
| C18 | `sign-in.int.test.ts` `GET /auth/refusal answers once and 404s without a fresh cookie`; `tests/e2e/refusal.spec.ts` `reloading the refusal shows Entrar` | yes - cleared cookie, 301 s stale vs 290 s fresh, absent and malformed |
| C19 | `sign-in.int.test.ts` `refusals store nothing about the refused address` | yes |
| C20 | `sessions.int.test.ts` `a live session renews expires_at and the cookie` | yes - against the changed claim: it sets 1 day left (under 29), then asserts the tenant id, `expires_at` at now + 30 days ± 5 s, and the same token re-sent with `Max-Age=2592000` |
| C21 | `sessions.int.test.ts` `a session expires 30 days after last use and is deleted`; `tests/e2e/sessions.spec.ts` `an expired session shows Entrar` | yes - both plan examples; row deleted |
| C22 | `sessions.int.test.ts` `without a valid session protected routes are 401 and GET /session is null` | yes |
| C23 | `sessions.int.test.ts` `GET /session returns the signed-in tenant` | yes - exact body text |
| C24 | `sessions.int.test.ts` `DELETE /sessions ends every session of the tenant and clears the cookie`; `tests/e2e/sessions.spec.ts` `Sair de todos os aparelhos signs out every device` | yes - one clearing Set-Cookie, no dialog, second context gets Entrar |
| C25 | `sessions.int.test.ts` `DELETE /sessions leaves other tenants signed in` | yes |
| C26 | `tests/e2e/sessions.spec.ts` `signing in again returns to the path that was open` | yes - would fail without the global 401 handler (the mutation would show its error instead) |
| C27 | `throttle.int.test.ts` `the sign-in routes allow 10 requests a minute per address` | yes - both routes, 10 x 302 then 429 problem, other address 302 |
| C28 | `admin.int.test.ts` `admin invite stores a lowercase pending invitation` | yes |
| C29 | `admin.int.test.ts` `admin invite refuses duplicates with 1 and bad input with 2` | yes |
| C30 | `admin.int.test.ts` `admin withdraw deletes a pending invitation and sign-in is then refused` | yes - asserts the location, not the reason, but the row is asserted gone so only `not_invited` is reachable |
| C31 | `admin.int.test.ts` `admin withdraw refuses absent and accepted invitations` | yes |
| C32 | `admin.int.test.ts` `admin list prints every invitation oldest first` | yes |
| C33 | `schema.int.test.ts` `schema: fairy_admin can only execute the admin functions` | yes - no table or column grant; the connection by `DATABASE_ADMIN_URL` is exercised by C28-C32's runs |
| C34 | `isolation.int.test.ts` `isolation: tenant A reads only its own tenants and sessions rows`, `... cannot update or delete tenant B's rows`, `... cannot create a session for tenant B` | yes |
| C35 | `isolation.int.test.ts` `isolation: no tenant context sees no rows` | yes for the tables; "only the three functions reach them" does not hold against temp tables (finding 1) |
| C36 | `schema.int.test.ts` `schema: fairy_app can only execute the sign-in functions` | yes |
| C37 | `schema.int.test.ts` `schema: every tenant table has RLS enabled and forced`, `schema: every policy reads the tenant through app_tenant_id` | yes |
| C38 | `logging.int.test.ts` `logging: no sign-in canary reaches the logs`, `logging: signed-in request lines carry tenantId` | yes - e-mail, sub, code, state, nonce, all three cookies, JWT pattern, callback route pattern |
| C39 | `sign-in.int.test.ts` `every tenant route answers no-store` | yes - the five routes; 401/404/429 problems carry it through the filter (P3 saw it on a 429) |
| C40 | `logging.int.test.ts` `logging: each sign-in logs auth.signin with its outcome` | yes - five outcomes in order, level 30, tenantId, no address or sub |
| C41 | `tests/repo/tenant-slice.test.ts` `deploy smoke check expects a signed-out session` | yes - reads the workflow's Smoke check step |
| C42 | `config.test.ts` `loadConfig names missing sign-in settings without their values`; `scripts/test-image.sh bad-config` | yes |
| C43 | `sessions.int.test.ts` `DELETE /sessions with a form body is refused and ends nothing` | yes |
| C44 | `tests/repo/tenant-slice.test.ts` `the hello-world and DEMO_TENANT_ID are gone` | yes - static: no `hello` controller or files, no `DEMO_TENANT_ID`; it does not request `GET /hello` |
| C45 | `sign-in.int.test.ts` `accept_invitation serializes two first sign-ins of the same subject` | yes - holds one transaction open, asserts the second call is still waiting after 300 ms, then the same tenant id from both and one tenant row; a version that errors or creates a second tenant fails it (it does not tell the row lock from the unique-violation handler, and the claim does not ask it to) |
| C46 | `schema.int.test.ts` `schema: security definer functions search temporary tables last, and app roles cannot create them`; `isolation.int.test.ts` `isolation: a temporary invitations table cannot stand in for the real one` | yes - exact `proconfig` on all six functions and `TEMP` false for both roles; the attack test fails if `TEMP` comes back (create succeeds) and asserts `not_invited` with no tenant row; reverting only the search_path fails the schema test |
| C47 | `sessions.int.test.ts` `a session renewed within the last day is not written again` | yes - with 29.5 days left it asserts `expires_at` exactly unchanged (fails if every request writes); with 28 d 23 h 59 min left it asserts now + 30 days ± 5 s (fails if renewal stopped) |
| C48 | `sign-in.int.test.ts` `a database failure during the callback returns to /entrar` | yes - a real sign-in against an app with an unreachable database; without the catch the filter would answer 503 problem JSON and the `302 /entrar` assertion fails; it also asserts no session cookie and exactly one `auth.signin` at level 50 with `outcome: failed`, `step: database` |
| C49 | `schema.int.test.ts` `db:migrate refuses an owner without BYPASSRLS of its own` | yes - a fresh login role owning a fresh database, with neither attribute; asserts a non-zero exit, the named message and no `Applied: 0002`. Without the guard the named message would not appear. "Nothing of 0002" rests on dbmate's per-migration transaction and the output, not on inspecting the database; the guard is 0002's first statement, so that is enough |

Own examples run at 9ed36b6 as a throwaway integration test (deleted):

- P1 returnTo (AC 8): `%2F%2Fevil.com`, `/a&returnTo=//evil.com` (array), `returnTo[x]=`, `/\n/evil.com`, ` /ajustes`, `javascript:` and 513 characters all gave `/`; `/%2F%2Fevil.com` and `/　/evil.com` are kept and stay same-origin paths. Holds.
- P2 expiry (AC 21): 2 s left kept the session; 1 ms past gave `{tenantId:null}`, cleared the cookie and deleted the row; a tampered 400-day expiry was renewed back to 30 days. Holds.
- P3 throttling (AC 27): 11 requests with rotating non-IP `CF-Connecting-IP` values got 429 on the 11th (socket fallback); IPv6 `2001:db8::7` likewise, with `no-store`. Holds.
- P4 authority (AC 5): `hd=CLINICA.COM.BR` true; subdomain of `hd` false; `googlemail.com` false (as the rule is written). Holds.
- P5 nonce mismatch (AC 10): `302 /entrar`, nothing created. Holds.
- P6 `accept_invitation` with one transaction held open while a second call waits: both return the same tenant, one row. Holds.
- P7 security definer functions as `fairy_app`: see finding 1. Breaks.

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| The `security definer` functions read `pg_temp` first: `fairy_app` can create a tenant bound to any Google subject with no invitation | `db/migrations/0002_tenant_sign_in.sql` sets `search_path = pg_catalog, public` without `pg_temp`, so Postgres searches the session's temp schema first for tables. P7, as `fairy_app` (has `TEMP` on the database): `create temp table invitations (...)`, insert a row for `p7.…@gmail.com`, then `select * from accept_invitation('p7.…@gmail.com', 'sub-p7-not-invited', …)` returned a tenant id, and a real `tenants` row with that subject exists. The same shadowing reaches `session_tenant`, `tenant_for_subject` and the admin functions (`fairy_admin` also has `TEMP`). This breaks door 3's "each touches only the rows its arguments name" and AC 35's "only the three functions reach them" | Set `search_path = pg_catalog, public, pg_temp` (pg_temp last, as Postgres's "Writing SECURITY DEFINER Functions Safely" says) on all six functions, and/or revoke `TEMP` on the database from `fairy_app` and `fairy_admin`; add a schema test that every `prosecdef` function's `proconfig` ends its search_path with `pg_temp`, plus an isolation test that a temp `invitations` table as `fairy_app` gets `not_invited` | 0aa1679 - C46 (schema search_path and TEMP test; temp-table attack test) |
| C6's race is not forced, so the test would most likely pass without the row lock and the `unique_violation` handler | `sign-in.int.test.ts:133` - two supertest callbacks under `Promise.all`; each does an HTTP code exchange before the database, so they rarely overlap inside `accept_invitation` | Add a database-level test that holds one `accept_invitation` call's transaction open while a second call for the same subject and invitation runs, then commits and asserts one tenant and the same id from both (as P6 did) | 0aa1679 - C45 (forced overlap at the database) |
| AC 10's nonce case has no test | C10's test covers issuer error, state, missing cookie and PKCE only; a nonce mismatch is named in AC 10 | Add a nonce case to `a failed callback creates nothing and returns to /entrar`: rewrite the sign-in cookie's `nonce` and expect `302 /entrar` with the snapshot unchanged (P5 shows it passes today) | 0aa1679 - C10 (wrong-nonce case added) |
