# Tenant

**Approved**: 2026-12-01 - user: "it ok, lets not deal with that right now, plan aproved"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

Fairy's deployed app at `fairy.obogoni.dev` has no notion of who is using it. It shows one hard-coded demo tenant's greeting to anyone who opens it (`DEMO_TENANT_ID`). No slice that holds a dentist's data can ship: Workplace, Appointment, Agenda and Appointment changes all read and write per-tenant rows, and today nothing decides which tenant a request belongs to. Row-level security exists, but the only tenant it has ever isolated was picked from configuration.

Evidence: issue #5 and the design's [Tenant](../../../.design/first-version.md#tenant) section. The design names tenant isolation as "what is expensive to get wrong": the records are health data, and retrofitting isolation means changing every table and query.

When this ships, a dentist the project owner invited signs in with Google at `fairy.obogoni.dev`, stays signed in for 30 days from last use, can sign out of every device, and reaches only their own tenant. Anyone not invited is refused and nothing is created.

## Shape

This reuses `TenantDb.withTenant`, `app_tenant_id()`, the `@Public()` decorator, `ProblemFilter`, `NoStoreInterceptor`, the request-line logger and the canary test; the hello-world feature it replaces is removed. The rules that change an outcome run in `AuthService`, `SessionGuard` and three Postgres `security definer` functions, all reached by Vitest integration tests against real Postgres and a mock OIDC issuer; the screens are reached by Playwright at both widths.

1. Browser `GET /auth/google?returnTo=<path>` -> `AuthController` (new), `@Public()`, throttled (door 5) - creates `state`, `nonce` and a PKCE verifier, keeps them and `returnTo` in a short-lived `__Host-` cookie, redirects to Google with `prompt=select_account` through `openid-client` (door 4)
2. Google -> `GET /auth/google/callback` -> `AuthController` (new), throttled (door 5) - `openid-client` (door 4) checks `state`, PKCE and `nonce`, exchanges the code and validates the ID token; hands `sub`, `email`, `email_verified`, `hd` to `AuthService`
3. `AuthService` (new) -> `tenant_for_subject(sub)` (door 3) - a known subject returns its tenant id
4. `AuthService` (new) - otherwise decides whether Google is authoritative for the address (Gmail, or a Workspace address whose `hd` matches its domain, with `email_verified`), then calls `accept_invitation(email, sub)` (door 3), which creates the tenant and accepts the pending invitation atomically, or returns the refusal reason
5. `AuthService` (new) -> `TenantDb.withTenant` (exists) - refreshes `tenants.email` (AD-001) and inserts a `sessions` row holding only the SHA-256 of a random token (door 2)
6. out: `302` to `returnTo` with the `__Host-fairy_session` cookie; or `302` to `/acesso-recusado` with a 5-minute `__Host-fairy_refusal` cookie (reason and address, AD-003); or `302` to `/entrar` when Google or the state check fails. Nothing is created on any refusal.
7. Any later request -> `SessionGuard` (new, global) - hashes the cookie and calls `session_tenant(hash)` (door 3); a live session puts the tenant id on the request (request line `tenantId`), renews `expires_at` and the cookie's `Max-Age`; otherwise `@Public()` routes pass and the rest get `401 unauthorized`
8. `GET /session`, `DELETE /sessions`, `GET /auth/refusal` -> `SessionController` / `AuthController` (new) - see Surface
9. SPA (new screens `Entrar`, `AcessoRecusado`, `Ajustes`) - reads `GET /session` on load, routes signed-out users to `/entrar` keeping the path they wanted, signed-in users to `/ajustes`

```mermaid
sequenceDiagram
    participant B as Browser (SPA)
    participant A as AuthController
    participant G as Google
    participant S as AuthService
    participant O as openid-client
    participant T as TenantDb.withTenant
    participant D as Postgres (as fairy_app)
    participant SG as SessionGuard
    B->>A: 1. GET /auth/google?returnTo
    A->>O: 1. state, nonce, PKCE
    A-->>B: 1. 302 to Google, state cookie
    B->>G: sign in, pick account
    G-->>B: 302 callback with code
    B->>A: 2. GET /auth/google/callback
    A->>O: 2. callback params, state cookie
    O->>G: 2. code exchange, ID token check
    A->>S: 2. sub, email, email_verified, hd
    S->>D: 3. tenant_for_subject(sub)
    alt unknown subject
        S->>D: 4. accept_invitation(email, sub)
    end
    S->>T: 5. update tenants.email, insert sessions
    T->>D: 5. one transaction, tenant set
    S-->>B: 6. 302 returnTo + __Host-fairy_session, or 302 /acesso-recusado
    B->>SG: 7. any request with cookie
    SG->>D: 7. session_tenant(hash), renew
    SG-->>B: 8. response, or 401 unauthorized
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | "Tenant" was a configured demo id (`DEMO_TENANT_ID`, read by `HelloController`); it now means the tenant bound to a Google subject. `HelloModule`, `HelloPage`, `src/shared/hello.ts`, `DEMO_TENANT_ID` and `scripts/seed-demo.mts` are removed. |
| stored data | `tenants` gains nullable `google_subject` (unique) and `email`. Existing rows (the demo tenant in every environment) keep them null and can never sign in; nothing is backfilled. `greetings` stays in the database untouched this release (expand/contract: the running color reads it during the switch); a follow-up ticket drops it. |
| readers | `isolation.int.test.ts`, `schema.int.test.ts` and `logging.int.test.ts` move from `greetings` to `tenants`, `sessions` and `invitations`. The design's Tenant data row is amended for AD-001 in the same PR. |
| production | The owner creates a production Google OAuth client allowing only `https://fairy.obogoni.dev/auth/google/callback`, stores `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as `production` secrets, and enables login on `fairy_admin` on Neon with a password kept off the repo. Provision writes the Google values to the VM's env file. |

```mermaid
erDiagram
    invitations |o--o| tenants : "accepted as"
    tenants ||--o{ sessions : has
```

New: `invitations`, `sessions`; `tenants.google_subject`, `tenants.email`. One-way constraints: `tenants.google_subject` unique (door 1), `invitations.email` unique and lowercase (door 1), `invitations.tenant_id` unique and set once (door 1), `sessions.token_hash` unique (door 2).

```mermaid
stateDiagram-v2
    [*] --> Pending : owner runs invite
    Pending --> [*] : owner runs withdraw
    Pending --> Accepted : first sign-in, same address, authoritative
    Accepted --> Accepted : later sign-in, same subject
```

```mermaid
stateDiagram-v2
    [*] --> Live : sign-in
    Live --> Live : any request renews expires_at
    Live --> [*] : 30 days without use
    Live --> [*] : Sair de todos os aparelhos
```

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `GET /auth/google` | query `returnTo` (optional path) | redirect to Google | `302`; `429 too_many_requests` over the limit | anyone |
| `GET /auth/google/callback` | Google's `code`, `state`; the state cookie | redirect to `returnTo`, `/acesso-recusado` or `/entrar`; cookies set | `302`; `429 too_many_requests` over the limit | anyone |
| `GET /auth/refusal` | `__Host-fairy_refusal` cookie | `{ reason, email }`, `reason` one of `not_invited`, `unverified_address`, `invitation_taken`, and the cookie is cleared | `200`; `404 not_found` with no or expired cookie | anyone |
| `GET /session` | session cookie | `{ tenantId }`, a string or `null` | `200` | anyone; signed out gets `{ tenantId: null }` |
| `DELETE /sessions` | session cookie | nothing; every session of the tenant ends, cookie cleared | `204`; `401 unauthorized` signed out | a signed-in tenant |

Every other API route now answers `401 unauthorized` without a session, unless marked `@Public()` (health, SPA fallback, static files).

The admin command, run by the owner with `DATABASE_ADMIN_URL` as `fairy_admin`:

| Command | In | Out | Exit | Who |
| --- | --- | --- | --- | --- |
| `pnpm admin invite <email>` | e-mail | `invited <email>` | `0`; `1` already invited or accepted; `2` usage or invalid address | owner |
| `pnpm admin withdraw <email>` | e-mail | `withdrawn <email>` | `0`; `1` not pending (absent or accepted); `2` usage | owner |
| `pnpm admin list` | - | one line per invitation: e-mail, `pending` or `accepted`, created date (UTC, ISO 8601) | `0`; `1` database error | owner |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Identity and invitation schema | `alter table tenants add column google_subject text unique, add column email text;` `create table invitations (id uuid primary key, email text not null unique check (email = lower(email)), tenant_id uuid unique references tenants (id), created_at timestamptz not null default now(), accepted_at timestamptz)` with RLS forced and policy `tenant_id = app_tenant_id()`; no grants to `fairy_app` | Keying the tenant by e-mail: an address can change or be recycled, and the design binds the Google subject |
| 2. Sessions | `create table sessions (id uuid primary key, tenant_id uuid not null references tenants (id), token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'), created_at timestamptz not null default now(), expires_at timestamptz not null, unique (tenant_id, id))`, RLS forced, policy on `app_tenant_id()`; cookie `__Host-fairy_session` = 32 random bytes base64url, `Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000`; only `sha256(token)` is stored, as lowercase hex (drizzle-kit pull can't read `bytea`; settled mid-build) | Signed stateless cookies (JWT): "sign out every device" would need a revocation list anyway, and a leaked database dump would not hand out live tokens with hashing |
| 3. Pre-tenant access pattern | the migration stops unless its owner has `rolsuper` or `rolbypassrls` on its own role (inherited BYPASSRLS doesn't count); three `security definer` functions with `set search_path = pg_catalog, public, pg_temp` (pg_temp last, so a caller's temporary table never stands in for a real one; `temporary` on the database revoked from `public`, found by the Verifier), owned by the migration owner, `execute` granted only to `fairy_app`: `session_tenant(token_hash text) returns uuid` (live session only; deletes it if expired; renews it to 30 days when fewer than 29 are left), `tenant_for_subject(subject text) returns uuid`, `accept_invitation(email text, subject text) returns table (tenant_id uuid, refusal text)`. Admin functions `admin_invite`, `admin_withdraw`, `admin_list` likewise, `execute` granted only to `fairy_admin`, which gets no table grants | A `BYPASSRLS` role for the app's auth paths: the whole app would hold a key to every tenant; a policy reading a second setting: breaks the "policies only call `app_tenant_id()`" gate |
| 4. OIDC client | `openid-client` (panva, v6) for discovery, PKCE, `state`, `nonce` and ID token validation; tests run a mock issuer in `compose.yaml` (`ghcr.io/navikt/mock-oauth2-server`), selected by `GOOGLE_ISSUER` | Passport's Google strategy: a session-middleware model Nest's docs pair with server sessions, and no nonce by default; hand-rolled token checks: easy to get the ID token validation wrong |
| 5. In-app throttling | `@nestjs/throttler`, by `CF-Connecting-IP` when it is a valid IP (as the request line reads it), else the socket address; 10 requests per 60 s per address on each `/auth/google*` route; over it, `429` problem `too_many_requests` | Cloudflare's rule only: it matches the path zone-wide and its counters lag (ADR 0013, cloudflare.md) |

- New problem `type` codes: `unauthorized` (401) and `too_many_requests` (429), added to the global filter's list in `framework.md`
- Nothing else in this change is hard to reverse

## Criteria

### S1: An invited dentist signs in and lands in their own tenant (P1)

The first sign-in with an invited address creates the tenant; later sign-ins find it by Google subject.

**Acceptance Criteria**

1. WHEN a signed-out visitor opens any path THEN the system SHALL show Entrar as in `.specs/features/tenant/captures/01-entrar.png` (`entrar.dc.html`) on the phone and `21-desktop-entrar.png` (`desktop-entrar.dc.html`) on the desktop
2. WHEN the visitor uses "Entrar com Google" THEN the system SHALL redirect to the issuer's authorization endpoint with `prompt=select_account`, a `state`, a `nonce` and a PKCE `code_challenge` (S256)
3. WHEN the issuer returns an ID token whose `sub` has no tenant, whose address is authoritative, and whose lowercase `email` matches a pending invitation THEN the system SHALL create one tenant with that `google_subject` and `email`, set the invitation's `tenant_id` and `accepted_at`, create a session, and redirect `302` to `returnTo`
4. WHEN a `sub` that already has a tenant signs in, even with a different `email` THEN the system SHALL sign in to that same tenant, create no tenant, and set `tenants.email` to the new address
   - first sign-in `ana@gmail.com`, later `ana.nova@gmail.com` same `sub` → same tenant id, `email = ana.nova@gmail.com`
5. The system SHALL treat an address as authoritative only when `email_verified` is `true` AND (the domain is `gmail.com` OR the `hd` claim equals the address's domain)
   - `x@gmail.com`, verified → yes; `x@clinica.com.br`, verified, `hd=clinica.com.br` → yes; `x@clinica.com.br`, verified, no `hd` → no; `x@gmail.com`, `email_verified=false` → no
6. WHEN two callbacks for the same new `sub` and the same pending invitation complete at the same time THEN the system SHALL create exactly one tenant and sign both in to it
7. WHEN sign-in succeeds THEN the system SHALL set `__Host-fairy_session` with `Secure; HttpOnly; SameSite=Lax; Path=/`, no `Domain`, `Max-Age=2592000`, and store only the token's SHA-256
8. IF `returnTo` is absent or not a path inside Fairy THEN the system SHALL redirect to `/` after sign-in
   - `/ajustes` → `/ajustes`; `//evil.com` → `/`; `/\evil.com` → `/`; an absolute URL to another host → `/`; `ajustes` → `/`
9. WHEN a signed-in dentist opens `/` THEN the system SHALL show Ajustes with only the CONTA section of `.specs/features/tenant/captures/18-ajustes.png` (`ajustes.dc.html`) on the phone and `36-desktop-ajustes.png` (`desktop-ajustes.dc.html`) on the desktop: the title "Ajustes", "CONTA", "Você entra com sua conta Google." and the button "Sair de todos os aparelhos" (AD-002)
10. IF the issuer returns an error (the user cancelled), or the `state`, PKCE or `nonce` check fails, or the state cookie is missing THEN the system SHALL create nothing and redirect `302` to `/entrar`

### S2: Anyone not invited is refused and nothing is created (P1)

Each refusal shows the address that was refused, with the next step, and leaves no row behind.

**Acceptance Criteria**

11. IF the address has no pending invitation THEN the system SHALL create no tenant, invitation change or session, set `__Host-fairy_refusal` (`Max-Age=300`) with reason `not_invited`, and redirect `302` to `/acesso-recusado`
12. IF the address is not authoritative (criterion 5) THEN the system SHALL refuse the same way with reason `unverified_address`, even when a pending invitation matches it
13. IF the matching invitation was already accepted by a different `sub` THEN the system SHALL refuse with reason `invitation_taken` and leave that tenant unchanged
14. WHEN `/acesso-recusado` loads with reason `not_invited` THEN the system SHALL show `.specs/features/tenant/captures/02-recusado.png` (`recusado.dc.html`) on the phone and `22-desktop-recusado.png` (`desktop-recusado.dc.html`) on the desktop, with the refused address where the capture shows `dra.exemplo@gmail.com`
15. WHEN `/acesso-recusado` loads with reason `unverified_address` THEN the system SHALL show the same layout with title "Não conseguimos confirmar este e-mail", body "Você entrou como <e-mail>. O Google não confirmou que este endereço é seu, então nada foi criado." and under "O que fazer agora": "Entre com uma conta Gmail ou com um e-mail de empresa confirmado pelo Google. Se precisar, fale com quem te apresentou o Siso." (AD-004)
16. WHEN `/acesso-recusado` loads with reason `invitation_taken` THEN the system SHALL show the same layout with title "Este convite já foi usado", body "Você entrou como <e-mail>. O convite deste e-mail já foi aceito por outra conta Google, então nada mudou." and under "O que fazer agora": "Entre com a conta Google que você usou da primeira vez. Se não tem mais acesso a ela, fale com quem te apresentou o Siso." (AD-004)
17. WHEN the visitor uses "Entrar com outra conta" THEN the system SHALL start sign-in as in criterion 2, so Google shows its account chooser
18. WHEN `GET /auth/refusal` is called THEN the system SHALL return the reason and address once and clear the cookie; IF the cookie is absent or older than 300 s THEN it SHALL return `404 not_found` and `/acesso-recusado` SHALL show Entrar
19. The system SHALL NOT store the refused address anywhere: after any refusal, `tenants`, `invitations` and `sessions` are unchanged

### S3: Sessions last 30 days from last use, and end everywhere on request (P1)

**Acceptance Criteria**

20. WHILE a session's `expires_at` is in the future, WHEN any request carries its cookie THEN the system SHALL treat the request as that tenant's, set `expires_at` to now + 30 days when fewer than 29 days are left (at most one write a day), and re-send the cookie with `Max-Age=2592000`
21. IF a session's `expires_at` has passed THEN the system SHALL delete it, answer API routes with `401 unauthorized`, and the SPA SHALL show Entrar
   - last use 29 days 23 hours ago → signed in; last use 30 days and 1 second ago → Entrar
22. IF the cookie is absent, malformed or matches no session THEN protected routes SHALL answer `401` problem `unauthorized` and `GET /session` SHALL answer `200 { "tenantId": null }`
23. WHEN a signed-in tenant calls `GET /session` THEN the system SHALL answer `200 { "tenantId": "<that tenant's id>" }`
24. WHEN the dentist uses "Sair de todos os aparelhos" THEN the system SHALL call `DELETE /sessions` with no confirmation, delete every session of that tenant, clear the cookie, answer `204`, and show Entrar; a second browser signed in to the same tenant SHALL get `401` on its next request
25. WHEN `DELETE /sessions` runs for tenant A THEN tenant B's sessions SHALL all still work
26. WHEN any API call made by a signed-in screen answers `401` THEN the SPA SHALL show Entrar, and signing in SHALL return to the path that was open
27. IF the same address sends an 11th request within 60 s to `/auth/google` or `/auth/google/callback` THEN the system SHALL answer `429` problem `too_many_requests`; a different `CF-Connecting-IP` SHALL still get through

### S4: The owner manages invitations without a screen (P1)

**Acceptance Criteria**

28. WHEN the owner runs `pnpm admin invite Ana@Gmail.com` THEN the system SHALL store a pending invitation for `ana@gmail.com`, print `invited ana@gmail.com`, and exit `0`
29. IF `invite` names an address already invited (pending or accepted) THEN it SHALL print `already invited: <email>` to stderr and exit `1`; IF the address is missing or has no `@` THEN it SHALL print the usage and exit `2`
30. WHEN the owner runs `pnpm admin withdraw <email>` on a pending invitation THEN the system SHALL delete it, print `withdrawn <email>`, exit `0`, and a later sign-in with that address SHALL be refused with `not_invited`
31. IF `withdraw` names an address with no pending invitation, or one already accepted THEN it SHALL print `not pending: <email>` to stderr, change nothing and exit `1`
32. WHEN the owner runs `pnpm admin list` THEN it SHALL print one line per invitation, oldest first: `<email> <pending|accepted> <created_at ISO 8601 UTC>`
33. The admin command SHALL connect with `DATABASE_ADMIN_URL` as `fairy_admin`, and `fairy_admin` SHALL have `execute` on the admin functions and no grant on any table

### S5: Isolation and privacy hold for everything this slice stores (P1)

**Acceptance Criteria**

34. WHILE running as `fairy_app` with tenant A set THEN the system SHALL NOT read, update, delete or insert tenant B's `tenants`, `sessions` or `invitations` rows, with or without a `where tenant_id`, and SHALL NOT create a `sessions` row referencing tenant B
35. WHILE running as `fairy_app` with no tenant set THEN `select` on `tenants`, `sessions` and `invitations` SHALL return no rows or be denied, and only the three `security definer` functions SHALL reach them
36. The system SHALL grant `fairy_app` no privilege on `invitations` and only `execute` on `session_tenant`, `tenant_for_subject` and `accept_invitation`; `fairy_admin` SHALL NOT have `execute` on those three
37. The schema checks SHALL cover `invitations` and `sessions`: RLS enabled and forced, policies through `app_tenant_id()`, `fairy_app` owning none
38. The canary test SHALL send a fake e-mail, Google ID token, authorization code, session cookie and refusal cookie through a successful sign-in, each refusal and a failed callback, and fail if any appears in the captured logs; the request line SHALL carry `tenantId` for signed-in requests and SHALL log the callback route as its pattern, never its query
39. The system SHALL send, on every response of the routes in Surface, `Cache-Control: no-store`
40. WHEN sign-in completes THEN the system SHALL log `auth.signin` at `info` with `outcome` (`signed_in`, `not_invited`, `unverified_address`, `invitation_taken`, `failed`) and, when signed in, `tenantId`; never the address or `sub`
41. WHEN the slice is merged THEN the deploy workflow SHALL deploy it to `fairy.obogoni.dev` and the smoke check SHALL get `200` from `GET /session` with `{ "tenantId": null }`

## Out of scope

| Excluded | Why |
| --- | --- |
| LOCAIS and AGENDA sections of Ajustes, first use, the week | Workplace (#6) and Agenda (#8) |
| Sign out of this device only | not in the design or the capture; only "every device" |
| Self-service recovery of a lost Google account | design default: the owner rebinds it by the written terms' procedure (#11) |
| Invitation expiry | design default: no expiry, withdraw instead |
| Dropping `greetings` and the demo tenant rows | expand/contract: a later release, tracked by a follow-up ticket this PR opens |
| Session expired during a save, form kept | Appointment (#7), capture 13 |
| Showing the dentist's e-mail on Ajustes | the capture shows none (AD-001 stores it for contact only) |
| Web app manifest and icons | Agenda screens assigns them to the installed app; not needed to sign in |
| A screen for invitations | the design says an admin command, without a screen |
| Scheduled cleanup of expired sessions | nothing touches the database on a schedule (server.md); expired rows are deleted when presented |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Where a signed-in dentist lands | Ajustes, CONTA section only | user chose "Ajustes, Conta only" (AD-002) | y |
| Text of the two undrawn refusals | criteria 15 and 16, same layout | user chose "Same screen, own text" (AD-004); the wording is mine to correct | n |
| Confirmation for "Sair de todos os aparelhos" | none | user chose "No confirmation" | y |
| Refused address on the refusal screen | shown once from a 5-minute cookie, never stored | user chose "Show it, never store" (AD-003) | y |
| Tenant keeps the current Google e-mail | `tenants.email`, refreshed each sign-in | user chose "Also store current e-mail" (AD-001) | y |
| Google account chooser | always `prompt=select_account` | clinic computers are shared; avoids silently reusing whoever is signed in to Google | n |
| Throttle limit | 10 requests per 60 s per address per `/auth/google*` route | a person signs in a few times a day; leaves room for retries | n |
| Session renewal | at most once a day, inside `session_tenant` | PR #31 review: one write per request was an extra transaction for nothing; expiry lands 29 to 30 days after last use. User: "fix them all" | y |
| Callback failure (cancel, bad state) | back to Entrar, no message | Entrar already says what to do; nothing was created | n |
| Session expiry message | Entrar as drawn, no extra message | the design's "next step" is Entrar's own line | n |
| Local development sign-in | the same mock issuer as tests, in `compose.yaml` | no Google client needed to run the app locally; no code bypass (environments-and-secrets.md) | n |
| Fonts Fredoka and Nunito | self-hosted with the build (`@fontsource`), never Google Fonts' CDN | no third-party request from the dentist's browser (D4), no cost | n |
| E-mail matching | lowercase both sides, no Gmail dot or `+` folding | Google returns the canonical address; folding could match a different person's invitation | n |
| Pre-tenant functions bypass RLS | `security definer` owned by the migration owner, which bypasses RLS (superuser locally and in CI; on Neon the console-made `fairydb_owner`, per D2's note) | the build checks `rolbypassrls` for the owner on Neon before relying on it, and stops to ask if it is false | n |

**Open questions:** none - all resolved or logged above.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| Ajustes with "‹ Agenda", LOCAIS and AGENDA sections | Ajustes with only the title and CONTA, until Workplace | y - AD-002 |
| Desktop Ajustes header with "Cancelados" and "+ Agendar" | header with the siso logo and the Ajustes button only | y - AD-005 |
| Design Tenant data: "no other Google data is kept on it" | `tenants.email` holds the current Google address | y - AD-001 |
| Only the "not invited" refusal is drawn | two more refusals with their own text, same layout | y - AD-004 |

## Sources

- Issue #5 and [.design/first-version.md#tenant](../../../.design/first-version.md#tenant) - binding - behaviour, contract, data, flow and defaults
- `docs/conventions/*` and ADRs 0004, 0013 - binding - cookie, throttling, RLS, logging and test rules
- [Agenda screens README](../../../docs/design/agenda-screens/README.md), canvas exported 2026-12-01 - binding - screens below
- ![Entrar](captures/01-entrar.png) - binding - sign-in, phone
- ![Entrar desktop](captures/21-desktop-entrar.png) - binding - sign-in, desktop
- ![Acesso recusado](captures/02-recusado.png) - binding - refusal, phone
- ![Acesso recusado desktop](captures/22-desktop-recusado.png) - binding - refusal, desktop
- ![Ajustes](captures/18-ajustes.png) - binding - CONTA section only (AD-002), phone
- ![Ajustes desktop](captures/36-desktop-ajustes.png) - binding - CONTA section only (AD-002), desktop
