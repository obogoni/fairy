# Tenant checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`; `pnpm build`
Run unit: `pnpm vitest run --project unit --reporter=verbose`
Run int: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
Run e2e: `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test --reporter=list`
Plan: `.specs/features/tenant/plan.md`

49 checks in 5 slices · 5 one-way doors · 0 open, of which 0 block

Proofs run with Node 26 on `PATH` (`mise exec node@26 -- python3 …/check_proofs.py tenant`) and Docker available. The mock issuer is `ghcr.io/navikt/mock-oauth2-server:7.0.2` from `compose.yaml` (service `oidc`).

## Checks

### S1 - An invited dentist signs in and lands in their own tenant

**C1** - Signed out, `/` and `/ajustes` show Entrar as in `.specs/features/tenant/captures/01-entrar.png` (`entrar.dc.html`) and `21-desktop-entrar.png` (`desktop-entrar.dc.html`) (AC 1)
Proof: browser - open `/` signed out at 390 × 844 and 1440 × 900, save `captures/01-entrar.running.png` and `captures/21-desktop-entrar.running.png`
Proof: run e2e | ✓ [phone] › e2e/sign-in.spec.ts › signed out, any path shows Entrar
Proof: run e2e | ✓ [desktop] › e2e/sign-in.spec.ts › signed out, any path shows Entrar

**C2** - `GET /auth/google` answers `302` to the issuer's `authorization_endpoint` with `prompt=select_account`, `response_type=code`, a `state`, a `nonce`, and a `code_challenge` with `code_challenge_method=S256`, and sets the `__Host-fairy_signin` cookie (AC 2)
Proof: run int | ✓ GET /auth/google redirects to the issuer with prompt, state, nonce and PKCE

**C3** - A first sign-in with an authoritative address matching a pending invitation creates exactly one tenant with that `google_subject` and `email`, sets the invitation's `tenant_id` and `accepted_at`, creates one session, and answers `302` to `returnTo` (AC 3)
Proof: run int | ✓ first sign-in with a pending invitation creates the tenant and accepts it

**C4** - A later sign-in by the same `sub` with a different e-mail lands in the same tenant, creates no tenant, and sets `tenants.email` to the new address (`ana@gmail.com` then `ana.nova@gmail.com`) (AC 4)
Proof: run int | ✓ a later sign-in by the same subject with a new e-mail keeps the tenant and updates the e-mail

**C5** - The authority rule, over the plan's four examples plus a `hd` that differs from the domain and an upper-case domain (AC 5)
Proof: run unit | ✓ isAuthoritative

**C6** - Two callbacks for the same new `sub` and pending invitation completing at once create one tenant, and both answer `302` to `returnTo` with a session (AC 6)
Proof: run int | ✓ two simultaneous first sign-ins by the same subject create one tenant

**C7** - A successful sign-in sets `__Host-fairy_session` with `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, no `Domain`, `Max-Age=2592000`; the database holds `sha256(token)` and never the token (AC 7)
Proof: run int | ✓ the session cookie has the __Host- attributes and only its hash is stored

**C8** - `returnTo` keeps a path inside Fairy and falls back to `/` otherwise: `/ajustes` → `/ajustes`; `//evil.com`, `/\evil.com`, `https://evil.com`, `ajustes`, absent → `/` (AC 8)
Proof: run unit | ✓ safeReturnTo
Proof: run int | ✓ sign-in returns to a safe returnTo and to / otherwise

**C9** - Signed in, `/` shows Ajustes with only CONTA, as `.specs/features/tenant/captures/18-ajustes.png` (`ajustes.dc.html`) and `36-desktop-ajustes.png` (`desktop-ajustes.dc.html`) minus AD-002 (AC 9)
Proof: browser - sign in through the mock issuer, save `captures/18-ajustes.running.png` and `captures/36-desktop-ajustes.running.png`
Proof: run e2e | ✓ [phone] › e2e/sign-in.spec.ts › an invited dentist signs in and lands on Ajustes
Proof: run e2e | ✓ [desktop] › e2e/sign-in.spec.ts › an invited dentist signs in and lands on Ajustes

**C10** - An issuer error (`error=access_denied`), a `state` mismatch, a missing state cookie, a token the issuer refuses (bad PKCE), or an ID token whose `nonce` isn't the one sent creates nothing and answers `302` to `/entrar` (AC 10)
Proof: run int | ✓ a failed callback creates nothing and returns to /entrar

### S2 - Anyone not invited is refused and nothing is created

**C11** - An authoritative address with no invitation creates no row in `tenants`, `invitations` or `sessions`, sets `__Host-fairy_refusal` with `Max-Age=300`, and answers `302` to `/acesso-recusado`; `GET /auth/refusal` then answers `{ reason: "not_invited", email }` (AC 11)
Proof: run int | ✓ an address with no invitation is refused with not_invited and nothing is created

**C12** - A non-authoritative address is refused with `unverified_address` even when a pending invitation matches it, and the invitation stays pending (AC 12)
Proof: run int | ✓ a non-authoritative address is refused with unverified_address even when invited

**C13** - An invitation accepted by another `sub` is refused with `invitation_taken`; that tenant's `google_subject`, `email` and sessions are unchanged (AC 13)
Proof: run int | ✓ an invitation accepted by another subject is refused with invitation_taken

**C14** - `/acesso-recusado` with `not_invited` matches `.specs/features/tenant/captures/02-recusado.png` (`recusado.dc.html`) and `22-desktop-recusado.png` (`desktop-recusado.dc.html`), showing the refused address (AC 14)
Proof: browser - sign in through the mock issuer as an uninvited address, save `captures/02-recusado.running.png` and `captures/22-desktop-recusado.running.png`
Proof: run e2e | ✓ [phone] › e2e/refusal.spec.ts › not_invited shows the refusal with the address
Proof: run e2e | ✓ [desktop] › e2e/refusal.spec.ts › not_invited shows the refusal with the address

**C15** - `/acesso-recusado` with `unverified_address` shows the title "Não conseguimos confirmar este e-mail" and the body and next step of AC 15, with the refused address (AC 15)
Proof: run e2e | ✓ [phone] › e2e/refusal.spec.ts › unverified_address shows its own text
Proof: run e2e | ✓ [desktop] › e2e/refusal.spec.ts › unverified_address shows its own text

**C16** - `/acesso-recusado` with `invitation_taken` shows the title "Este convite já foi usado" and the body and next step of AC 16, with the refused address (AC 16)
Proof: run e2e | ✓ [phone] › e2e/refusal.spec.ts › invitation_taken shows its own text
Proof: run e2e | ✓ [desktop] › e2e/refusal.spec.ts › invitation_taken shows its own text

**C17** - "Entrar com outra conta" on the refusal screen reaches the issuer's sign-in with `prompt=select_account` (AC 17)
Proof: run e2e | ✓ [phone] › e2e/refusal.spec.ts › Entrar com outra conta starts sign-in again
Proof: run e2e | ✓ [desktop] › e2e/refusal.spec.ts › Entrar com outra conta starts sign-in again

**C18** - `GET /auth/refusal` answers once and clears the cookie; a second call, no cookie, or a cookie older than 300 s answers `404 not_found` (AC 18)
Proof: run int | ✓ GET /auth/refusal answers once and 404s without a fresh cookie
Proof: run e2e | ✓ [phone] › e2e/refusal.spec.ts › reloading the refusal shows Entrar

**C19** - After each of the three refusals, the counts and contents of `tenants`, `invitations` and `sessions` equal those before, and no column holds the refused address (AC 19)
Proof: run int | ✓ refusals store nothing about the refused address

### S3 - Sessions last 30 days from last use, and end everywhere on request

**C20** - A live session's request is that tenant's (`GET /session` returns its id); with fewer than 29 days left `expires_at` moves to now + 30 days (± 5 s), and the response re-sends the cookie with `Max-Age=2592000` (AC 20)
Proof: run int | ✓ a live session renews expires_at and the cookie

**C21** - A session last used 29 days 23 hours ago answers `GET /session` with its tenant id; one last used 30 days and 1 second ago answers `401 unauthorized` and its row is deleted (AC 21)
Proof: run int | ✓ a session expires 30 days after last use and is deleted
Proof: run e2e | ✓ [phone] › e2e/sessions.spec.ts › an expired session shows Entrar

**C22** - No cookie, a malformed cookie, and an unknown token each get `401` `application/problem+json` `{"type":"unauthorized"}` on `DELETE /sessions`, and `200 {"tenantId":null}` on `GET /session` (AC 22)
Proof: run int | ✓ without a valid session protected routes are 401 and GET /session is null

**C23** - Signed in, `GET /session` answers `200 {"tenantId":"<that tenant's id>"}` (AC 23)
Proof: run int | ✓ GET /session returns the signed-in tenant

**C24** - "Sair de todos os aparelhos" deletes every session of the tenant with no confirmation, answers `204`, clears the cookie and shows Entrar; a second browser context of the same tenant then gets Entrar (AC 24)
Proof: run int | ✓ DELETE /sessions ends every session of the tenant and clears the cookie
Proof: run e2e | ✓ [phone] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device
Proof: run e2e | ✓ [desktop] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device

**C25** - `DELETE /sessions` by tenant A leaves tenant B's sessions working (AC 25)
Proof: run int | ✓ DELETE /sessions leaves other tenants signed in

**C26** - When an API call answers `401`, the SPA shows Entrar, and signing in returns to the path that was open (AC 26)
Proof: run e2e | ✓ [phone] › e2e/sessions.spec.ts › signing in again returns to the path that was open

**C27** - From one `CF-Connecting-IP`, the 11th request within 60 s to `/auth/google` and to `/auth/google/callback` answers `429` `{"type":"too_many_requests"}`, while another address still gets `302` (AC 27)
Proof: run int | ✓ the sign-in routes allow 10 requests a minute per address

### S4 - The owner manages invitations without a screen

**C28** - `invite Ana@Gmail.com` stores `ana@gmail.com` pending, prints `invited ana@gmail.com`, exits `0` (AC 28)
Proof: run int | ✓ admin invite stores a lowercase pending invitation

**C29** - `invite` of an address already pending or accepted prints `already invited: <email>` to stderr and exits `1`; a missing address or one with no `@` prints the usage and exits `2` (AC 29)
Proof: run int | ✓ admin invite refuses duplicates with 1 and bad input with 2

**C30** - `withdraw` of a pending invitation deletes it, prints `withdrawn <email>`, exits `0`, and a sign-in with that address is then refused `not_invited` (AC 30)
Proof: run int | ✓ admin withdraw deletes a pending invitation and sign-in is then refused

**C31** - `withdraw` of an absent or accepted invitation prints `not pending: <email>` to stderr, changes nothing, exits `1` (AC 31)
Proof: run int | ✓ admin withdraw refuses absent and accepted invitations

**C32** - `list` prints one line per invitation, oldest first: `<email> <pending|accepted> <created_at ISO 8601 UTC>` (AC 32)
Proof: run int | ✓ admin list prints every invitation oldest first

**C33** - The admin command connects with `DATABASE_ADMIN_URL`; `fairy_admin` has `execute` on `admin_invite`, `admin_withdraw`, `admin_list` and no privilege on any table (AC 33)
Proof: run int | ✓ schema: fairy_admin can only execute the admin functions

### S5 - Isolation and privacy hold for everything this slice stores

**C34** - As `fairy_app` with tenant A set: `tenants`, `sessions` read only A's rows with or without `where`; update and delete of B's rows affect 0 rows; inserting a session for B fails `42501` (AC 34)
Proof: run int | ✓ isolation: tenant A reads only its own tenants and sessions rows
Proof: run int | ✓ isolation: tenant A cannot update or delete tenant B's rows
Proof: run int | ✓ isolation: tenant A cannot create a session for tenant B

**C35** - As `fairy_app` with no tenant set, `tenants` and `sessions` return no rows and `invitations` is denied `42501` (AC 35)
Proof: run int | ✓ isolation: no tenant context sees no rows

**C36** - `fairy_app` has no privilege on `invitations` and `execute` only on `session_tenant`, `tenant_for_subject`, `accept_invitation` among the new functions; `fairy_admin` cannot execute those three (AC 36)
Proof: run int | ✓ schema: fairy_app can only execute the sign-in functions

**C37** - The schema checks list `invitations`, `sessions`, `tenants` (and `greetings`) with RLS enabled and forced and policies through `app_tenant_id()`; `fairy_app` owns none (AC 37)
Proof: run int | ✓ schema: every tenant table has RLS enabled and forced
Proof: run int | ✓ schema: every policy reads the tenant through app_tenant_id

**C38** - Canary values (e-mail, ID token, authorization code, session cookie, refusal cookie) sent through a successful sign-in, each refusal and a failed callback never appear in the logs; signed-in request lines carry `tenantId`, the callback logs route `/auth/google/callback` and never its query (AC 38)
Proof: run int | ✓ logging: no sign-in canary reaches the logs
Proof: run int | ✓ logging: signed-in request lines carry tenantId

**C39** - `GET /auth/google`, the callback, `GET /auth/refusal`, `GET /session` and `DELETE /sessions` all answer `Cache-Control: no-store` (AC 39)
Proof: run int | ✓ every tenant route answers no-store

**C40** - Each sign-in logs `auth.signin` at `info` with `outcome` `signed_in` (with `tenantId`), `not_invited`, `unverified_address`, `invitation_taken` or `failed`, and never the address or `sub` (AC 40)
Proof: run int | ✓ logging: each sign-in logs auth.signin with its outcome

**C41** - The deploy's smoke check calls `GET /session` and requires `{"tenantId":null}` (AC 41)
Proof: run unit | ✓ deploy smoke check expects a signed-out session

### Added while deriving

**C42** - Startup fails naming `GOOGLE_ISSUER`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` or `PUBLIC_URL` when missing, never printing a value; `DEMO_TENANT_ID` is no longer read (Shape: configuration)
Proof: run unit | ✓ loadConfig names missing sign-in settings without their values
Proof: `scripts/test-image.sh bad-config`

**C43** - Mutations still accept only `application/json`: `DELETE /sessions` with `Content-Type: application/x-www-form-urlencoded` and a body answers `400` and ends no session (framework.md, ADR 0013)
Proof: run int | ✓ DELETE /sessions with a form body is refused and ends nothing

**C45** - Two first sign-ins of the same subject forced to overlap inside `accept_invitation` (one transaction held open) give one tenant: the second waits, then returns the first's tenant id (AC 6; Verifier finding 2)
Proof: run int | ✓ accept_invitation serializes two first sign-ins of the same subject

**C46** - Every `security definer` function has `search_path=pg_catalog, public, pg_temp`, `fairy_app` and `fairy_admin` lack `TEMP` on the database, and a temporary `invitations` table can't be created to make `accept_invitation` accept an uninvited address (AC 35, door 3; Verifier finding 1)
Proof: run int | ✓ schema: security definer functions search temporary tables last, and app roles cannot create them
Proof: run int | ✓ isolation: a temporary invitations table cannot stand in for the real one

**C47** - A session with 29.5 days left is not written by a request (`expires_at` unchanged); with 28 days 23 h 59 min left it is renewed to now + 30 days (± 5 s) (AC 20, PR #31 review)
Proof: run int | ✓ a session renewed within the last day is not written again

**C48** - When the database fails during the callback, the browser gets `302 /entrar` with no session cookie, and `auth.signin` logs `outcome: failed`, `step: database` at `error` (Surface: callback; PR #31 review)
Proof: run int | ✓ a database failure during the callback returns to /entrar

**C49** - Migrating as an owner without `rolsuper` or `rolbypassrls` of its own fails with `migration owner <role> must have BYPASSRLS` and applies nothing of 0002 (door 3; PR #31 review)
Proof: run int | ✓ db:migrate refuses an owner without BYPASSRLS of its own

**C44** - The hello-world is gone: `GET /hello` falls back to `index.html` (no API route), and the repo has no `DEMO_TENANT_ID` outside `.specs/` and migrations (Shape: Changes underneath)
Proof: run unit | ✓ the hello-world and DEMO_TENANT_ID are gone

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /auth/google` statuses (2) | 302 C2 · 429 C27 | - |
| `GET /auth/google/callback` statuses (2) | 302 C3 C10 C11 · 429 C27 | - |
| `GET /auth/refusal` statuses (2) | 200 C11 · 404 C18 | - |
| `GET /session` statuses (1) | 200 C22 C23 | - |
| `DELETE /sessions` statuses (2) | 204 C24 · 401 C22 | - |
| admin command exits (`invite` 0/1/2, `withdraw` 0/1/2, `list` 0) (7) | invite 0 C28 · invite 1 C29 · invite 2 C29 · withdraw 0 C30 · withdraw 1 C31 · withdraw 2 C31 · list 0 C32 | - |
| Landing doors (5) | 1 identity schema C3 C37 · 2 sessions C7 C34 · 3 pre-tenant functions C36 C33 C46 · 4 OIDC client C2 C10 · 5 throttling C27 | - |
| authority rule, AC 5 (6 examples) | gmail verified C5 · workspace hd match C5 · workspace no hd C5 · gmail unverified C5 · hd differs C5 · upper-case domain C5 | - |
| returnTo rule, AC 8 (6 examples) | `/ajustes` C8 · `//evil.com` C8 · `/\evil.com` C8 · absolute URL C8 · `ajustes` C8 · absent C8 | - |
| expiry boundary, AC 21 (2 examples) | 29 d 23 h C21 · 30 d 1 s C21 | - |
| refusal reasons (3) | `not_invited` C11 C14 · `unverified_address` C12 C15 · `invitation_taken` C13 C16 | - |
| callback failures, AC 10 (5) | issuer error C10 · state mismatch C10 · no state cookie C10 · bad PKCE C10 · wrong nonce C10 | - |
| `auth.signin` outcomes (5) | `signed_in` C40 · `not_invited` C40 · `unverified_address` C40 · `invitation_taken` C40 · `failed` C40 | - |
| source controls: Entrar (1) | "Entrar com Google" C9 | - |
| source controls: Acesso recusado (1) | "Entrar com outra conta" C17 | - |
| source controls: Ajustes CONTA (1) | "Sair de todos os aparelhos" C24 | - |
| tables under isolation (3) | `tenants` C34 · `sessions` C34 · `invitations` C35 C36 | - |
| startup config: sign-in settings (2 assemblies) | `main.ts` C42 · test harness C2 | - |
| widths (2) | phone C1 C9 C14 · desktop C1 C9 C14 | - |

## Swept

- validation: C5, C8, C29, C43
- failure modes: C10, C21, C48, C49
- idempotency: C6; C18 (refusal read once)
- authorization: C22, C24, C27, C33, C34, C35, C36, C46
- concurrency: C6, C45
- data lifecycle: C4, C21, C30, C47
- dependency failure: C10 (issuer refuses); n/a for the issuer being down - a discovery or token failure takes the same `failed` path, proven by C10's bad-PKCE case
- state transitions: C3, C13, C30, C31
- observability: C38, C40

## Handoff

- **Settled mid-build:** 2026-12-01 - session token hash stored as text, 64 lowercase hex chars, not bytea (drizzle-kit pull cannot read bytea); user chose "text, 64 hex chars (Recommended)"; 2026-12-01 - desktop Ajustes header keeps the logo and the Ajustes button, without Cancelados and Agendar (AD-005); user chose "Logo + Ajustes button (Recommended)"; 2026-12-01 - PR #31 review notes all fixed: owner BYPASSRLS guard in 0002, database failure in the callback redirects to /entrar, session renewal at most once a day (changes AC 20), single throttle limit, one cookie reader; user: "fix them all"; 2026-12-01 - the screens verdict at b92f0ea stands for HEAD: the PR #31 review fixes changed no client code (`git diff b92f0ea..HEAD -- src/client src/shared` is empty); user: "i accept"
- **Dispatched:** Verifier round 1 at 9ed36b6 - returned FAIL with 3 findings, all closed in 0aa1679; screens round 1 at 9ed36b6 - returned, all 6 match; Verifier resumed for C45-C46 rows; screens round 2 at ccaefb8
- **Boundary:** C1-C49 closed; PR #31 review fixes after the Verifier's round
- **Abandoned:** `token_hash bytea` (drizzle-kit pull can't read it; settled as hex text); one shared client address in e2e (the app's own throttle answered 429 after 10 sign-ins; each test now sends its own `CF-Connecting-IP`); parallel integration files (whole-table comparisons need the database to themselves)
- **Walked:** built app on :3200 against the mock issuer (`scripts/e2e-server.mjs`), Chromium at 390 × 844 and 1440 × 900, scale 2. Signed out, `/` showed Entrar → `01-entrar.running.png`, `21-desktop-entrar.running.png`. "Entrar com Google" went to the issuer with `prompt=select_account`; signing in as uninvited `dra.exemplo@gmail.com` showed the refusal with that address → `02-recusado.running.png`, `22-desktop-recusado.running.png`. "Entrar com outra conta" went back to the issuer; signing in as an invited address landed on Ajustes, CONTA only, desktop header with logo and Ajustes button → `18-ajustes.running.png`, `36-desktop-ajustes.running.png`. "Sair de todos os aparelhos" returned to Entrar (also proven by C24's e2e test). Capture 01 is a 390 × 844 frame on a 390 × 1204 export canvas (white below the frame); the picture is the 390 × 844 window the frame draws. How the user reaches each state: open the app signed out (Entrar); sign in with an address that has no invitation (refusal); sign in with an invited address (Ajustes).
