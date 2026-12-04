# Workplace checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`; `pnpm build`
Run unit: `pnpm vitest run --project unit --reporter=verbose`
Run int: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
Run e2e: `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test --reporter=list`
Plan: `.specs/features/workplace/plan.md`

38 checks in 4 slices · 3 one-way doors · 0 open, of which 0 block

Proofs run with Node 26 on `PATH` (`mise exec node@26 -- python3 …/check_proofs.py workplace`) and Docker available, as for Tenant.

## Checks

### S1 - A new dentist names a first workplace and lands on the week

**C1** - Signed in with no workplace, `/` and `/ajustes` show Primeiro uso at `/primeiro-uso` as in `.specs/features/workplace/captures/03-primeiro-uso.png` (`primeiro-uso.dc.html`) and `23-desktop-primeiro-uso.png` (`desktop-primeiro-uso.dc.html`), the field "Nome do local" empty and focused (AC 1)
Proof: browser - sign in as a new dentist at 390 × 844 and 1440 × 900, save `captures/03-primeiro-uso.running.png` and `captures/23-desktop-primeiro-uso.running.png`
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › with no workplace every signed-in path shows Primeiro uso
Proof: run e2e | ✓ [desktop] › e2e/workplace.spec.ts › with no workplace every signed-in path shows Primeiro uso

**C2** - Typing a name and using "Continuar" stores that workplace and shows the placeholder week at `/` (AC 2)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week
Proof: run e2e | ✓ [desktop] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week

**C3** - The placeholder week shows the title "Sua semana", the line "Sua agenda aparece aqui em breve.", the siso logo and the Ajustes button, and no "Cancelados" or "Agendar" (AC 3)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week
Proof: run e2e | ✓ [desktop] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week

**C4** - With a workplace, opening `/primeiro-uso` lands on `/` (AC 4)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › with a workplace Primeiro uso redirects to the week

**C5** - "Continuar" with an empty or blank name sends no request and shows "Dê um nome ao local." (AC 5)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Continuar with a blank name sends nothing

**C6** - When `POST /workplaces` from Primeiro uso answers `409 workplace_name_taken`, the placeholder week shows (AC 6)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › a resent first workplace answered 409 still opens the week

**C7** - When `POST /workplaces` from Primeiro uso fails (`503`, or the connection is aborted), the page stays on `/primeiro-uso`, keeps the typed name and shows "Não foi possível salvar. Tente de novo." (AC 7)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › a failed first save keeps the name and says so

**C8** - Double-clicking "Continuar" sends `POST /workplaces` once, and the button is disabled while it is in flight (AC 8)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › a double tap on Continuar sends once

### S2 - Ajustes lists workplaces and adds more

**C9** - Signed in with workplaces, `/ajustes` matches `.specs/features/workplace/captures/18-ajustes.png` (`ajustes.dc.html`) and `36-desktop-ajustes.png` (`desktop-ajustes.dc.html`): "‹ Agenda", LOCAIS, AGENDA and CONTA, minus AD-005 and AD-007 (AC 9)
Proof: browser - sign in, add "Clínica Bela Vista", "Odonto Centro", "Consultório Jardins", open Ajustes at 390 × 844 and 1440 × 900, save `captures/18-ajustes.running.png` and `captures/36-desktop-ajustes.running.png`
Note: #9 (appointment-changes C20, C32) ended the omission of "Arquivar" and "Cancelados"; the proof below is the renamed test.
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Ajustes shows Locais with Arquivar, Agenda and Conta
Proof: run e2e | ✓ [desktop] › e2e/workplace.spec.ts › Ajustes shows Locais with Arquivar, Agenda and Conta

**C10** - "‹ Agenda" on Ajustes opens the placeholder week at `/` (AC 10)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Agenda on Ajustes opens the week

**C11** - The colour rule: position n takes palette entry `((n - 1) mod 5) + 1` - 1 → `#7C5CFF`, 2 → `#C98A00`, 3 → `#138A82`, 4 → `#C2417A`, 5 → `#2F6FD6`, 6 → `#7C5CFF`, 7 → `#C98A00` (AC 11)
Proof: run unit | ✓ workplaceColor follows the fixed palette by creation position

**C12** - LOCAIS lists six workplaces in creation order, each name beside a dot whose colour is the C11 colour of its position (AC 11)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Locais lists workplaces in creation order with their colours

**C13** - "Adicionar" and Enter in "Nome do novo local" each add the workplace last in LOCAIS with its colour and empty the field (AC 12)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Adicionar and Enter add a workplace last
Proof: run e2e | ✓ [desktop] › e2e/workplace.spec.ts › Adicionar and Enter add a workplace last

**C14** - Adding a name the dentist already has (other case, extra spaces) keeps the typed name and shows "Já existe um local com esse nome." (AC 13)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Adicionar with a taken name says so

**C15** - "Adicionar" with a blank name sends nothing; when it fails (`503`) it keeps the typed name and shows "Não foi possível salvar. Tente de novo." (AC 14)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Adicionar blank sends nothing and a failed add says so

**C16** - While `GET /workplaces` or `GET /settings` is pending Ajustes shows "Carregando…"; when either fails it shows "Não foi possível carregar." and "Tentar de novo", which reloads, and no LOCAIS (AC 15)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Ajustes says when it is loading and when it could not load

### S3 - Default length and time zone are saved on change

**C17** - "Duração padrão" offers exactly "30 min", "45 min", "60 min", "90 min" and "Fuso horário" exactly "Brasília (GMT-3)", "Manaus (GMT-4)", "Rio Branco (GMT-5)", "Fernando de Noronha (GMT-2)"; a new tenant sees "60 min" and "Brasília (GMT-3)" selected (AC 16)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Agenda settings offer the four lengths and zones with the defaults

**C18** - Picking "45 min" sends `PATCH /settings {"defaultDurationMinutes":45}` and picking "Fernando de Noronha (GMT-2)" sends `{"timeZone":"America/Noronha"}`, with no Save button, and a reload shows both (AC 17)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › picking a setting saves it at once
Proof: run e2e | ✓ [desktop] › e2e/workplace.spec.ts › picking a setting saves it at once

**C19** - Every option maps to its value: lengths 30, 45, 60, 90; zones `America/Sao_Paulo`, `America/Manaus`, `America/Rio_Branco`, `America/Noronha` (AC 17)
Proof: run unit | ✓ settings options map each label to its stored value

**C20** - When `PATCH /settings` fails, the dropdown shows the previous value and "Não foi possível salvar. Tente de novo." (AC 18)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › a failed setting goes back and says so

**C21** - `PATCH /settings` answers `400 validation_error` and changes nothing for `{"defaultDurationMinutes":50}`, `{"timeZone":"Europe/Lisbon"}`, `{}`, an unknown field, and `{"defaultDurationMinutes":"60"}`; `{"defaultDurationMinutes":90}` answers `200` (AC 19)
Proof: run int | ✓ PATCH /settings rejects values outside the offered ones and changes nothing

**C22** - `PATCH /settings` with one field changes only that field and answers both values; `GET /settings` then returns them (AC 17)
Proof: run int | ✓ PATCH /settings changes only the field sent

### S4 - The API holds the rules and isolation

**C23** - `POST /workplaces {"name":"  Odonto   Centro "}` answers `201` with an `id`, `name: "Odonto Centro"` and `position: 1`, and the row stores `Odonto Centro` (AC 20)
Proof: run int | ✓ POST /workplaces stores the name trimmed with spaces collapsed

**C24** - Names: `"   "` → 400, `""` → 400, missing → 400, 60 characters → 201, 61 characters → 400, 58 characters padded with spaces to 70 → 201 (AC 21)
Proof: run int | ✓ POST /workplaces accepts 1 to 60 characters after normalising

**C25** - With "Odonto Centro" stored, `"odonto  centro"` answers `409 workplace_name_taken` and adds no row; tenant B adding "Odonto Centro" answers `201` (AC 22)
Proof: run int | ✓ POST /workplaces refuses a name the tenant already has, ignoring case and spaces

**C26** - Two inserts of the same name for one tenant, the first held open in its transaction while the second runs, end with one row: the second fails on `workplaces_tenant_name` once the first commits, and the API maps that to `409` (AC 23)
Proof: run int | ✓ two simultaneous adds of one name create one workplace

**C27** - `GET /workplaces` returns only the caller's workplaces in creation order with `position` 1, 2, 3, even when ids are not in creation order (AC 24)
Proof: run int | ✓ GET /workplaces lists the tenant's workplaces in creation order with positions

**C28** - A tenant created by sign-in, and a tenant row inserted with no settings, both answer `GET /settings` with `{"defaultDurationMinutes":60,"timeZone":"America/Sao_Paulo"}` (AC 25)
Proof: run int | ✓ GET /settings starts at 60 minutes and Brasília

**C29** - As `fairy_app` with tenant A set: `workplaces` reads only A's rows with or without `where tenant_id`; update and delete of B's rows are denied or affect 0 rows; inserting a workplace with B's `tenant_id` fails `42501`; updating B's settings affects 0 rows; with no tenant set `workplaces` returns no rows (AC 26)
Proof: run int | ✓ isolation: tenant A reads only its own workplaces
Proof: run int | ✓ isolation: tenant A cannot write tenant B's workplaces or settings

**C30** - Schema: `workplaces` has RLS enabled and forced with its policy through `app_tenant_id()`; `fairy_app` owns nothing, holds exactly `select, insert` on `workplaces`, and on `tenants` exactly `select` plus `update` of `email`, `default_duration_minutes`, `time_zone` (AC 27)
Proof: run int | ✓ schema: every tenant table has RLS enabled and forced
Proof: run int | ✓ schema: every policy reads the tenant through app_tenant_id
Proof: run int | ✓ schema: fairy_app holds only the workplace and settings grants it needs

**C31** - Without a session, `GET /workplaces`, `POST /workplaces`, `GET /settings` and `PATCH /settings` answer `401` `{"type":"unauthorized"}`; with one, all four answer `Cache-Control: no-store` (AC 28)
Proof: run int | ✓ workplace and settings routes need a session and answer no-store

**C32** - The deploy's smoke check also calls `GET /workplaces` without a session and requires `401` (AC 29)
Proof: run unit | ✓ deploy smoke check expects workplaces to need a session

### Added while deriving

**C33** - Mutations still accept only `application/json`: `POST /workplaces` and `PATCH /settings` with a form body answer `400` and change nothing (framework.md, ADR 0013)
Proof: run int | ✓ workplace and settings mutations refuse a form body

**C34** - "Sair de todos os aparelhos" on the new Ajustes still signs out every device (Tenant AC 24; the landing moved, AD-006)
Proof: run e2e | ✓ [phone] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device
Proof: run e2e | ✓ [desktop] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device

**C35** - `fairy_app` owns no table, `workplaces` included, and has neither `rolbypassrls` nor `rolsuper` (AC 27; Verifier finding 5)
Proof: run int | ✓ schema: fairy_app owns nothing and cannot bypass RLS

**C36** - With "Clínica Norte" stored, `"Cli\u0301nica Norte"` (decomposed accent), `"CLÍNICA NORTE"` and `"clínica\u200b norte"` each answer `409 workplace_name_taken` and add no row; the unique index lowers with `pg_unicode_fast`, so accented capitals collide whatever the database locale (AC 22; Verifier finding 1)
Proof: run int | ✓ POST /workplaces refuses the same name with decomposed or upper-case accents
Proof: run unit | ✓ normaliseWorkplaceName > composes accents and drops invisible format characters

**C37** - A name of invisible format characters only (`"\u200b"`, `"\u200b\u200c\ufeff"`, `" \u200d "`) answers `400 validation_error` and adds no row (AC 21; Verifier finding 2)
Proof: run int | ✓ POST /workplaces refuses a name of invisible characters only

**C38** - The unique index `workplaces_tenant_name` is defined on `lower((name COLLATE pg_unicode_fast))`, which lowers `CLÍNICA` to `clínica` where the `C` collation gives `clÍnica` (door 3; Verifier finding 7)
Proof: run int | ✓ schema: workplace names collide case-insensitively under a Unicode collation

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /workplaces` statuses (2) | 200 C27 · 401 C31 | - |
| `POST /workplaces` statuses (4) | 201 C23 · 400 C24 C33 · 409 C25 C26 · 401 C31 | - |
| `GET /settings` statuses (2) | 200 C28 · 401 C31 | - |
| `PATCH /settings` statuses (3) | 200 C22 · 400 C21 C33 · 401 C31 | - |
| Landing doors (3) | workplaces table C23 C27 C29 C30 · settings columns C21 C28 C30 · unique name index C25 C26 | - |
| name rule, AC 20-21 (6 examples) | spaces collapsed C23 · blank C24 · empty C24 · 60 C24 · 61 C24 · padded C24 | - |
| duplicate rule, AC 22 (2 examples) | same tenant other case C25 · other tenant C25 | - |
| colour rule, AC 11 (7 examples) | 1 2 3 4 5 6 7 C11, table-driven | - |
| settings values, AC 19 (5 examples) | 50 C21 · Europe/Lisbon C21 · `{}` C21 · 90 C21 · string "60" C21 | - |
| settings options (8) | 30 C17 C19 · 45 C17 C19 · 60 C17 C19 · 90 C17 C19 · Sao_Paulo C17 C19 · Manaus C17 C19 · Rio_Branco C17 C19 · Noronha C17 C19 | - |
| source controls: Primeiro uso (2) | "Nome do local" C1 C2 · "Continuar" C2 C5 C8 | - |
| source controls: Ajustes, minus "Arquivar" per AD-007 (7) | "‹ Agenda" C10 · "Nome do novo local" C13 · "Adicionar" C13 · "Duração padrão" C18 · "Fuso horário" C18 · "Sair de todos os aparelhos" C34 · header Ajustes button C3 | - |
| Ajustes states (3) | loading C16 · failed C16 · loaded C9 | - |
| signed-in routing (3 paths) | `/` C1 C2 · `/ajustes` C1 C9 · `/primeiro-uso` C4 | - |
| startup config: `WorkplaceModule` registered (2 assemblies) | app entry point C32 (deploy smoke on the built app) · test harness C31 | - |

## Swept

- validation: C21, C24, C33
- failure modes: C7, C15, C20
- idempotency: C6 (a resent first-use form), C8
- authorization: C29, C31; throttling n/a - no sign-in route added, and every route needs a session
- concurrency: C26
- data lifecycle: C22, C23 (what is entered comes back normalised); deletion n/a - no update or delete until #9
- dependency failure: existing - `ProblemFilter` maps an unreachable database to `503 service_unavailable` (errors.int.test.ts); the client's failure states are C7, C15, C16, C20
- state transitions: C1, C2, C4 (no workplace → first use → week)
- observability: existing - the request line logs route patterns and never bodies (logging.int.test.ts); workplace names are not patient data and go in bodies only

## Handoff

- **Settled mid-build:** the gate's last red line (screens judged 1266c2c, a schema test added after) - user chose "Accept, open the PR (Recommended)"
- **Dispatched:** Verifier at `e81735b`; screens round 1 at `e81735b` (returned: 4 match); Verifier returned: 6 findings, closed at `1266c2c`; screens round 2 at `1266c2c` (returned: 4 match, no regression); Verifier resumed for C35-C38 (returned: PASS, 7 findings closed)
- **Boundary:** none closed yet
- **Abandoned:** none
- **Landing note:** door 3's index became `lower(name collate pg_unicode_fast)` after the Verifier found accented capitals would not collide under a `C` locale; the plan's Landing gains a bullet, the approved row stays.
- **Walked:** built app on :3200 against the mock issuer (`scripts/e2e-server.mjs`), Chromium at 390 × 844 and 1440 × 900, scale 2. Signed in as a new invited dentist → `/primeiro-uso`, field focused; typed "Clínica Bela Vista" (the capture's sample) → `03-primeiro-uso.running.png`, `23-desktop-primeiro-uso.running.png`. "Continuar" → `/`, placeholder week with logo and Ajustes button (no capture; C3's e2e). Ajustes button → Ajustes; added "Odonto Centro" and "Consultório Jardins" with "Adicionar" → `18-ajustes.running.png`, `36-desktop-ajustes.running.png`. The first pictures showed the browser's black focus ring on "Nome do local" (capture: lilac border), LOCAIS rows 44px instead of the drawn 48px, and desktop Primeiro uso 36px higher than drawn (top padding dropped on desktop); all three fixed in CSS and re-shot. How the user reaches each state: first sign-in (Primeiro uso); "Continuar" (week); the Ajustes button on the week (Ajustes).
