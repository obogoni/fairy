# tenant proofs

**HEAD**: c0812c1
**Tree**: clean
**Shell**: /bin/sh
**Result**: 73 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser - open / signed out at 390 × 844 and 1440 × 900, save captures/01-entrar.running.png and captures/21-d` | pass |
| C1 | `run e2e / ✓ [phone] › e2e/sign-in.spec.ts › signed out, any path shows Entrar` | pass |
| C1 | `run e2e / ✓ [desktop] › e2e/sign-in.spec.ts › signed out, any path shows Entrar` | pass |
| C2 | `run int / ✓ GET /auth/google redirects to the issuer with prompt, state, nonce and PKCE` | pass |
| C3 | `run int / ✓ first sign-in with a pending invitation creates the tenant and accepts it` | pass |
| C4 | `run int / ✓ a later sign-in by the same subject with a new e-mail keeps the tenant and updates the e-mail` | pass |
| C5 | `run unit / ✓ isAuthoritative` | pass |
| C6 | `run int / ✓ two simultaneous first sign-ins by the same subject create one tenant` | pass |
| C7 | `run int / ✓ the session cookie has the __Host- attributes and only its hash is stored` | pass |
| C8 | `run unit / ✓ safeReturnTo` | pass |
| C8 | `run int / ✓ sign-in returns to a safe returnTo and to / otherwise` | pass |
| C9 | `browser - sign in through the mock issuer, save captures/18-ajustes.running.png and captures/36-desktop-ajuste` | pass |
| C9 | `run e2e / ✓ [phone] › e2e/sign-in.spec.ts › an invited dentist signs in and lands on Ajustes` | pass |
| C9 | `run e2e / ✓ [desktop] › e2e/sign-in.spec.ts › an invited dentist signs in and lands on Ajustes` | pass |
| C10 | `run int / ✓ a failed callback creates nothing and returns to /entrar` | pass |
| C11 | `run int / ✓ an address with no invitation is refused with not_invited and nothing is created` | pass |
| C12 | `run int / ✓ a non-authoritative address is refused with unverified_address even when invited` | pass |
| C13 | `run int / ✓ an invitation accepted by another subject is refused with invitation_taken` | pass |
| C14 | `browser - sign in through the mock issuer as an uninvited address, save captures/02-recusado.running.png and c` | pass |
| C14 | `run e2e / ✓ [phone] › e2e/refusal.spec.ts › not_invited shows the refusal with the address` | pass |
| C14 | `run e2e / ✓ [desktop] › e2e/refusal.spec.ts › not_invited shows the refusal with the address` | pass |
| C15 | `run e2e / ✓ [phone] › e2e/refusal.spec.ts › unverified_address shows its own text` | pass |
| C15 | `run e2e / ✓ [desktop] › e2e/refusal.spec.ts › unverified_address shows its own text` | pass |
| C16 | `run e2e / ✓ [phone] › e2e/refusal.spec.ts › invitation_taken shows its own text` | pass |
| C16 | `run e2e / ✓ [desktop] › e2e/refusal.spec.ts › invitation_taken shows its own text` | pass |
| C17 | `run e2e / ✓ [phone] › e2e/refusal.spec.ts › Entrar com outra conta starts sign-in again` | pass |
| C17 | `run e2e / ✓ [desktop] › e2e/refusal.spec.ts › Entrar com outra conta starts sign-in again` | pass |
| C18 | `run int / ✓ GET /auth/refusal answers once and 404s without a fresh cookie` | pass |
| C18 | `run e2e / ✓ [phone] › e2e/refusal.spec.ts › reloading the refusal shows Entrar` | pass |
| C19 | `run int / ✓ refusals store nothing about the refused address` | pass |
| C20 | `run int / ✓ a live session renews expires_at and the cookie` | pass |
| C21 | `run int / ✓ a session expires 30 days after last use and is deleted` | pass |
| C21 | `run e2e / ✓ [phone] › e2e/sessions.spec.ts › an expired session shows Entrar` | pass |
| C22 | `run int / ✓ without a valid session protected routes are 401 and GET /session is null` | pass |
| C23 | `run int / ✓ GET /session returns the signed-in tenant` | pass |
| C24 | `run int / ✓ DELETE /sessions ends every session of the tenant and clears the cookie` | pass |
| C24 | `run e2e / ✓ [phone] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device` | pass |
| C24 | `run e2e / ✓ [desktop] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device` | pass |
| C25 | `run int / ✓ DELETE /sessions leaves other tenants signed in` | pass |
| C26 | `run e2e / ✓ [phone] › e2e/sessions.spec.ts › signing in again returns to the path that was open` | pass |
| C27 | `run int / ✓ the sign-in routes allow 10 requests a minute per address` | pass |
| C28 | `run int / ✓ admin invite stores a lowercase pending invitation` | pass |
| C29 | `run int / ✓ admin invite refuses duplicates with 1 and bad input with 2` | pass |
| C30 | `run int / ✓ admin withdraw deletes a pending invitation and sign-in is then refused` | pass |
| C31 | `run int / ✓ admin withdraw refuses absent and accepted invitations` | pass |
| C32 | `run int / ✓ admin list prints every invitation oldest first` | pass |
| C33 | `run int / ✓ schema: fairy_admin can only execute the admin functions` | pass |
| C34 | `run int / ✓ isolation: tenant A reads only its own tenants and sessions rows` | pass |
| C34 | `run int / ✓ isolation: tenant A cannot update or delete tenant B's rows` | pass |
| C34 | `run int / ✓ isolation: tenant A cannot create a session for tenant B` | pass |
| C35 | `run int / ✓ isolation: no tenant context sees no rows` | pass |
| C36 | `run int / ✓ schema: fairy_app can only execute the sign-in functions` | pass |
| C37 | `run int / ✓ schema: every tenant table has RLS enabled and forced` | pass |
| C37 | `run int / ✓ schema: every policy reads the tenant through app_tenant_id` | pass |
| C38 | `run int / ✓ logging: no sign-in canary reaches the logs` | pass |
| C38 | `run int / ✓ logging: signed-in request lines carry tenantId` | pass |
| C39 | `run int / ✓ every tenant route answers no-store` | pass |
| C40 | `run int / ✓ logging: each sign-in logs auth.signin with its outcome` | pass |
| C41 | `run unit / ✓ deploy smoke check expects a signed-out session` | pass |
| C42 | `run unit / ✓ loadConfig names missing sign-in settings without their values` | pass |
| C42 | `scripts/test-image.sh bad-config` | pass |
| C43 | `run int / ✓ DELETE /sessions with a form body is refused and ends nothing` | pass |
| C45 | `run int / ✓ accept_invitation serializes two first sign-ins of the same subject` | pass |
| C46 | `run int / ✓ schema: security definer functions search temporary tables last, and app roles cannot create them` | pass |
| C46 | `run int / ✓ isolation: a temporary invitations table cannot stand in for the real one` | pass |
| C47 | `run int / ✓ a session renewed within the last day is not written again` | pass |
| C48 | `run int / ✓ a database failure during the callback returns to /entrar` | pass |
| C49 | `run int / ✓ db:migrate refuses an owner without BYPASSRLS of its own` | pass |
| C44 | `run unit / ✓ the hello-world and DEMO_TENANT_ID are gone` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm build` | pass |

## Output

`Run e2e` - exit 0

```
  ✓  16 [desktop] › tests/e2e/sessions.spec.ts:56:1 › signing in again returns to the path that was open (1.9s)
  ✓  17 [desktop] › tests/e2e/refusal.spec.ts:66:1 › Entrar com outra conta starts sign-in again (1.6s)
  ✓  18 [phone] › tests/e2e/refusal.spec.ts:66:1 › Entrar com outra conta starts sign-in again (1.6s)
  ✓  19 [desktop] › tests/e2e/refusal.spec.ts:78:1 › reloading the refusal shows Entrar (748ms)
  ✓  20 [phone] › tests/e2e/refusal.spec.ts:78:1 › reloading the refusal shows Entrar (710ms)

  20 passed (12.4s)
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ nest build && vite build --config vite.config.mts
[WebServer] $ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`Run int` - exit 0

```
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: validation errors list paths and codes without values 8ms
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: other client errors answer bad_request, malformed JSON validation_error 10ms
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: unknown routes answer 404 not_found 3ms

 Test Files  11 passed (11)
      Tests  65 passed (65)
   Start at  19:35:59
   Duration  22.30s (tests 60%, import 39%, transform 1%)

 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy
```

`Run unit` - exit 0

```
 ✓ |unit| src/server/config/config.test.ts > config > loadConfig accepts a valid environment 21ms
 ✓ |unit| src/server/config/config.test.ts > config > loadConfig names a missing DATABASE_URL 3ms
 ✓ |unit| src/server/config/config.test.ts > config > loadConfig names missing sign-in settings without their values 4ms
 ✓ |unit| src/server/config/config.test.ts > config > loadConfig never prints a malformed DATABASE_URL 1ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when an existing migration is deleted 94ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when an existing migration becomes a symlink 83ms
 ✓ |unit| tests/repo/tenant-slice.test.ts > deploy smoke check expects a signed-out session 63ms
 ✓ |unit| tests/repo/tenant-slice.test.ts > the hello-world and DEMO_TENANT_ID are gone 330ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when a new migration is not numbered above the base 111ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate passes when a migration is added 83ms

 Test Files  8 passed (8)
      Tests  18 passed (18)
   Start at  19:36:21
   Duration  790ms (tests 55%, import 34%, worker 6%, transform 4%)
```

`scripts/test-image.sh bad-config` - exit 0

```
App exits 1 naming GOOGLE_ISSUER and GOOGLE_CLIENT_SECRET without their values.
```
