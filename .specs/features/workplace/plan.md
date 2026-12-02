# Workplace

**Approved**: 2026-12-01 - user: "ok i approve; implement"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

A dentist who signs in to `fairy.obogoni.dev` lands on an Ajustes page that shows only CONTA (AD-002). Fairy has no idea where they work, how long their appointments usually last, or which clock decides "today". Appointment (#7) needs a workplace to book at and a default length to prefill, and Agenda (#8) needs the time zone to know what "today" is, so neither of them can be planned until this exists. Meanwhile the pilot dentist, who works in several unrelated places, has nothing to do after signing in.

Evidence: issue #6 and the design's [Workplace](../../../.design/first-version.md#workplace) section. Nothing has been measured; the app has not been used yet.

When this ships, a dentist signing in for the first time is asked one thing, where they work, and then lands on their week (a placeholder until Agenda). From Ajustes they can add more workplaces, each with a fixed colour, and set their default appointment length and time zone.

## Shape

This reuses `SessionGuard`, `@TenantId()`, `TenantDb.withTenant`, `ZodValidationPipe`, `ProblemFilter`, `NoStoreInterceptor`, the `SignedIn` route guard and the existing Ajustes page, which gains two sections. The rules that change an outcome (name normalising and duplicate refusal, the settings values, creation order and colour position) run in `WorkplaceService`, `SettingsService` and Postgres constraints, reached by Vitest integration tests against real Postgres; the colour palette mapping lives in `src/shared/` with a unit test; the screens are reached by Playwright at both widths.

1. SPA, signed in -> `GET /workplaces` -> `WorkplaceController` (new) -> `WorkplaceService` (new) -> `TenantDb.withTenant` (exists) - reads the tenant's workplaces in creation order (door 1); the SPA sends a tenant with none to `/primeiro-uso` and everyone else on to the path they opened
2. Primeiro uso "Continuar", or Ajustes "Adicionar" -> `POST /workplaces { name }` -> `WorkplaceController` (new) - validates with the shared Zod schema; `WorkplaceService` (new) normalises the name and inserts a `workplaces` row (door 1); a duplicate name fails on the unique index and answers `409 workplace_name_taken` (door 3)
3. Ajustes AGENDA -> `GET /settings`, `PATCH /settings` -> `SettingsController` (new) -> `SettingsService` (new) -> `TenantDb.withTenant` (exists) - reads and updates `tenants.default_duration_minutes` and `tenants.time_zone` (door 2)
4. out: Primeiro uso goes to `/` (the placeholder week, AD-006); Ajustes shows the new workplace in LOCAIS or the saved value in the dropdown. Appointment (#7) and Agenda (#8) read the same rows later.

```mermaid
sequenceDiagram
    participant B as Browser (SPA)
    participant W as WorkplaceController / WorkplaceService
    participant S as SettingsController / SettingsService
    participant T as TenantDb.withTenant
    participant D as Postgres (as fairy_app)
    B->>W: 1. GET /workplaces
    W->>T: 1. tenant set
    T->>D: 1. select workplaces order by created_at, id
    W-->>B: 1. [] -> /primeiro-uso, else the path opened
    B->>W: 2. POST /workplaces { name }
    W->>T: 2. insert normalised name
    T->>D: 2. unique (tenant_id, lower(name))
    W-->>B: 2. 201 workplace, or 409 workplace_name_taken
    B->>S: 3. GET /settings, PATCH /settings
    S->>T: 3. tenant set
    T->>D: 3. update tenants set default_duration_minutes / time_zone
    S-->>B: 4. 200 settings
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | The start page `/` meant Ajustes (AD-002); it now means the placeholder week (AD-006). `SignedIn` routes a tenant with no workplace to `/primeiro-uso`. |
| stored data | `tenants` gains `default_duration_minutes` (default 60) and `time_zone` (default `America/Sao_Paulo`), both `not null` with a default, so existing rows (the demo tenant, the owner's test tenant) take the defaults without a backfill. New table `workplaces`. |
| readers | Ajustes now shows LOCAIS, AGENDA and "‹ Agenda" (criteria 9-17). Appointment (#7) will read `default_duration_minutes` and the workplaces; Agenda (#8) will read `time_zone`: both are later slices, see `Out of scope`. The isolation and schema integration tests extend to `workplaces`. |
| docs | `framework.md` gains the `workplace_name_taken` (409) problem type. The design's Workplace slice status becomes "built in #6", and its Ajustes note in the screens README stays as drawn. |

```mermaid
erDiagram
    tenants ||--o{ workplaces : owns
    tenants ||--o{ sessions : has
```

New: `workplaces`; `tenants.default_duration_minutes`, `tenants.time_zone`. One-way constraints: `workplaces` unique `(tenant_id, lower(name))` (door 3), `unique (tenant_id, id)` for the composite references Appointment will make (door 1), the settings' allowed values (door 2).

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `GET /workplaces` | session cookie | `{ workplaces: [{ id, name, position }] }`, in creation order; `position` is 1 for the first workplace created | `200`; `401 unauthorized` signed out | a signed-in tenant, own rows only |
| `POST /workplaces` | `{ name }` | `{ id, name, position }`, the name as stored | `201`; `400 validation_error`; `409 workplace_name_taken`; `401 unauthorized` | a signed-in tenant |
| `GET /settings` | session cookie | `{ defaultDurationMinutes, timeZone }` | `200`; `401 unauthorized` | a signed-in tenant |
| `PATCH /settings` | `{ defaultDurationMinutes?, timeZone? }`, at least one | `{ defaultDurationMinutes, timeZone }` after the change | `200`; `400 validation_error`; `401 unauthorized` | a signed-in tenant |

Client routes added: `/primeiro-uso`, and `/` now renders the placeholder week. Neither reuses an API path.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Workplaces table | `create table workplaces (id uuid primary key, tenant_id uuid not null references tenants (id), name text not null check (char_length(name) between 1 and 60 and name = btrim(name) and name !~ '\s{2,}'), created_at timestamptz not null default now(), unique (tenant_id, id))`, RLS enabled and forced, policy `tenant_isolation` with `using/with check (tenant_id = app_tenant_id())`; `grant select, insert on workplaces to fairy_app` (no update or delete until #9); ids are app-made UUIDv7; colour position = row number ordered by `created_at, id`, never stored | A stored colour or position column: the design says the colour is not stored, and a derived position over every row (archived included, once #9 adds them) can never move |
| 2. Settings on `tenants` | `alter table tenants add column default_duration_minutes smallint not null default 60 check (default_duration_minutes in (30, 45, 60, 90)), add column time_zone text not null default 'America/Sao_Paulo' check (time_zone in ('America/Sao_Paulo', 'America/Manaus', 'America/Rio_Branco', 'America/Noronha'))`; `grant update (default_duration_minutes, time_zone) on tenants to fairy_app` | A separate `settings` table: one row per tenant forever, a second RLS policy and a join for two values; free-text IANA zones: the capture offers four, and an unchecked zone would break "today" in Agenda |
| 3. Duplicate names | `create unique index workplaces_tenant_name on workplaces (tenant_id, lower(name))`; the name is normalised before insert (trimmed, inner whitespace collapsed to one space), so the index compares normalised names; a violation answers `409` problem `workplace_name_taken` (AD-008). #9 replaces it with the same index `where archived_at is null` | Checking for a duplicate with a `select` first: two quick sends would both pass; refusing in the client only: the API stays open to it |

- Door 3, settled mid-build: the index is `(tenant_id, lower(name collate pg_unicode_fast))`, and names are stored in Unicode NFC with format characters (`\p{Cf}`, e.g. zero-width spaces) removed. Under a `C` locale `lower()` changes ASCII only, so `CLÍNICA` and `clínica` would not collide; the built-in Unicode collation lowers the same on every server (Verifier findings 1 and 2)
- New problem `type` code `workplace_name_taken` (409), added to the global filter's list in `framework.md`
- Nothing else in this change is hard to reverse

## Criteria

### S1: A new dentist names a first workplace and lands on the week (P1)

**Acceptance Criteria**

1. WHILE a signed-in tenant has no workplace, WHEN they open any signed-in path THEN the system SHALL show Primeiro uso at `/primeiro-uso` as in `.specs/features/workplace/captures/03-primeiro-uso.png` (`primeiro-uso.dc.html`) on the phone and `23-desktop-primeiro-uso.png` (`desktop-primeiro-uso.dc.html`) on the desktop, with the field "Nome do local" empty and focused
   - `/` → Primeiro uso; `/ajustes` → Primeiro uso
2. WHEN the dentist types a name and uses "Continuar" THEN the system SHALL send `POST /workplaces`, and on `201` show the placeholder week at `/`
3. WHEN the placeholder week shows THEN it SHALL have the desktop header with the siso logo and the Ajustes button only (AD-005), the title "Sua semana" and the line "Sua agenda aparece aqui em breve." (AD-006), at both widths
4. WHILE a tenant has at least one workplace, WHEN they open `/primeiro-uso` THEN the system SHALL redirect to `/`
5. IF "Continuar" is used with an empty or blank name THEN the system SHALL send nothing and show "Dê um nome ao local." under the field
6. IF `POST /workplaces` from Primeiro uso answers `409 workplace_name_taken` (a resent form whose first send was saved) THEN the system SHALL treat it as done and show the placeholder week
7. IF `POST /workplaces` fails with no answer or a `5xx` THEN the system SHALL stay on Primeiro uso, keep the typed name, and show "Não foi possível salvar. Tente de novo."
8. WHILE the save is in flight THEN "Continuar" SHALL be disabled, so a double tap sends once

### S2: Ajustes lists workplaces and adds more (P1)

**Acceptance Criteria**

9. WHEN a signed-in dentist with workplaces opens `/ajustes` THEN the system SHALL show Ajustes as in `.specs/features/workplace/captures/18-ajustes.png` (`ajustes.dc.html`) on the phone and `36-desktop-ajustes.png` (`desktop-ajustes.dc.html`) on the desktop: "‹ Agenda", LOCAIS, AGENDA and CONTA, without "Arquivar" (AD-007) and with the desktop header of AD-005
10. WHEN the dentist uses "‹ Agenda" THEN the system SHALL show the placeholder week at `/`
11. The system SHALL list workplaces in LOCAIS in creation order, each with its full name and a colour dot, where the n-th workplace created takes colour `((n - 1) mod 5) + 1` of lilás `#7C5CFF`, âmbar `#C98A00`, verde-água `#138A82`, rosa `#C2417A`, azul `#2F6FD6`
    - 1st → `#7C5CFF`; 5th → `#2F6FD6`; 6th → `#7C5CFF`; 7th → `#C98A00`
12. WHEN the dentist types a name in "Nome do novo local" and uses "Adicionar" (or presses Enter) THEN the system SHALL send `POST /workplaces`, and on `201` show the new workplace last in LOCAIS with its colour and empty the field
13. IF "Adicionar" answers `409 workplace_name_taken` THEN the system SHALL keep the typed name and show "Já existe um local com esse nome." under the field
14. IF "Adicionar" is used with an empty or blank name THEN the system SHALL send nothing; IF it fails with no answer or a `5xx` THEN it SHALL keep the typed name and show "Não foi possível salvar. Tente de novo."
15. WHILE Ajustes is loading its workplaces or settings THEN it SHALL show "Carregando…"; IF either load fails THEN it SHALL show "Não foi possível carregar." with "Tentar de novo", never an empty LOCAIS

### S3: Default length and time zone are saved on change (P1)

**Acceptance Criteria**

16. WHEN Ajustes loads THEN "Duração padrão" SHALL offer "30 min", "45 min", "60 min", "90 min" with the tenant's value selected, and "Fuso horário" SHALL offer "Brasília (GMT-3)", "Manaus (GMT-4)", "Rio Branco (GMT-5)", "Fernando de Noronha (GMT-2)" with the tenant's value selected; a tenant who never changed them sees "60 min" and "Brasília (GMT-3)"
17. WHEN the dentist picks a different option in either dropdown THEN the system SHALL send `PATCH /settings` with only that field at once, with no Save button, and after `200` a reload SHALL show the new value
    - "Manaus (GMT-4)" → `{ "timeZone": "America/Manaus" }`; "Fernando de Noronha (GMT-2)" → `America/Noronha`; "45 min" → `{ "defaultDurationMinutes": 45 }`
18. IF `PATCH /settings` fails THEN the dropdown SHALL return to the previous value and show "Não foi possível salvar. Tente de novo." under it
19. IF `PATCH /settings` carries a value outside the offered ones, an unknown field, or no field THEN the system SHALL answer `400 validation_error` and change nothing
    - `{ "defaultDurationMinutes": 50 }` → 400; `{ "timeZone": "Europe/Lisbon" }` → 400; `{}` → 400; `{ "defaultDurationMinutes": 90 }` → 200

### S4: The API holds the rules and isolation (P1)

**Acceptance Criteria**

20. WHEN `POST /workplaces` receives a name THEN the system SHALL store it trimmed with inner whitespace collapsed to one space, and answer `201` with `id`, the stored `name` and `position`
    - `"  Odonto   Centro "` → `"Odonto Centro"`
21. IF the normalised name is empty or longer than 60 characters THEN the system SHALL answer `400 validation_error`
    - `"   "` → 400; 60 characters → 201; 61 characters → 400
22. IF the normalised name equals, ignoring case, a workplace the same tenant already has THEN the system SHALL answer `409 workplace_name_taken` and create nothing; another tenant's workplace with that name SHALL NOT count
    - existing "Odonto Centro", new `"odonto  centro"` → 409; tenant B has "Odonto Centro", tenant A adds it → 201
23. WHEN two `POST /workplaces` with the same name for the same tenant run at the same time THEN exactly one SHALL answer `201` and the other `409`
24. WHEN `GET /workplaces` is called THEN the system SHALL return only the caller's workplaces ordered by creation, with `position` 1, 2, 3… in that order
25. WHEN a new tenant is created by sign-in, or an existing tenant had no settings THEN `GET /settings` SHALL answer `{ "defaultDurationMinutes": 60, "timeZone": "America/Sao_Paulo" }`
26. WHILE running as `fairy_app` with tenant A set THEN the system SHALL NOT read, insert, update or delete tenant B's `workplaces`, with or without a `where tenant_id`, SHALL NOT insert a workplace with tenant B's `tenant_id`, and SHALL NOT update tenant B's settings
27. The schema checks SHALL cover `workplaces`: RLS enabled and forced, its policy through `app_tenant_id()`, `fairy_app` not owning it, and `fairy_app` holding only `select, insert` on it and only `update (email, default_duration_minutes, time_zone)` on `tenants`
28. The routes in Surface SHALL answer `401 unauthorized` without a live session and send `Cache-Control: no-store`
29. WHEN the slice is merged THEN the deploy workflow SHALL run the migration and deploy to `fairy.obogoni.dev`, and the smoke check SHALL get `401` from `GET /workplaces` without a session

## Out of scope

| Excluded | Why |
| --- | --- |
| Archiving a workplace, the "Arquivar" link | Appointment changes (#9); hidden until then (AD-007) |
| Renaming a workplace | not in the design or the captures; a typo is fixed by archiving (#9) and adding again |
| Booking at a workplace, prefilling the default length | Appointment (#7) reads them |
| "Today" and "now" from the time zone, the real week | Agenda (#8) reads `time_zone`; the week is a placeholder (AD-006) |
| Desktop header "Cancelados" and "+ Agendar" | still lead nowhere (AD-005) |
| A tour or onboarding beyond one field | the design says "no tour" |
| A limit on the number of workplaces | the palette repeats from the 6th; one dentist works in a handful of places |
| Durations or time zones beyond the four the capture offers | the capture draws four of each; adding one is a new migration |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Placeholder week | header, "Sua semana", "Sua agenda aparece aqui em breve." | user chose "Minimal page (Recommended)" (AD-006) | y |
| "Arquivar" on LOCAIS rows | hidden until #9 | user chose "Hide it until #9 (Recommended)" (AD-007) | y |
| Duplicate workplace names | refused, ignoring case and extra spaces, `409 workplace_name_taken` | user chose "Refuse duplicates (Recommended)" (AD-008) | y |
| Saving the AGENDA settings | on change, no button; old value back on failure | user chose "Save on change (Recommended)" | y |
| Name length | 1 to 60 characters after normalising | room for "Consultório Odontológico Dra. …"; keeps rows on one line at 390 px | n |
| Error texts | "Dê um nome ao local.", "Já existe um local com esse nome.", "Não foi possível salvar. Tente de novo." | no capture draws them; same tone as Tenant's "Não foi possível sair. Tente de novo." | n |
| Ajustes before the first workplace | unreachable: every signed-in path shows Primeiro uso | the design's first use asks "only for a workplace name"; sign-out still ends by the 30-day expiry | n |
| Time zone ids | Brasília → `America/Sao_Paulo`, Manaus → `America/Manaus`, Rio Branco → `America/Rio_Branco`, Fernando de Noronha → `America/Noronha` | the four IANA zones for the capture's labels | n |
| Focus on Primeiro uso | the name field is focused on load | one step, no tour; the keyboard opens at once on the phone | n |
| Order in LOCAIS | creation order, the same order that sets the colour | keeps a colour beside the same neighbours; the capture shows no sort | n |

**Open questions:** none - all resolved or logged above.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| "Arquivar" on each LOCAIS row | no "Arquivar" until #9 | y - AD-007 |
| Primeiro uso "Continuar" leads to the week | leads to the placeholder week | y - AD-006 |
| Desktop Ajustes header with "Cancelados" and "+ Agendar" | logo and Ajustes button only | y - AD-005 |

## Sources

- Issue #6 and [.design/first-version.md#workplace](../../../.design/first-version.md#workplace) - binding - behaviour, contract, data, colour rule
- `docs/conventions/*`, `.specs/STATE.md` AD-001 to AD-008 - binding - RLS, grants, problem types, ids, tests
- [Agenda screens README](../../../docs/design/agenda-screens/README.md), canvas exported 2026-12-01 - binding - palette and the screens below
- ![Primeiro uso](captures/03-primeiro-uso.png) - binding - first use, phone
- ![Primeiro uso desktop](captures/23-desktop-primeiro-uso.png) - binding - first use, desktop
- ![Ajustes](captures/18-ajustes.png) - binding - LOCAIS, AGENDA, CONTA, phone (without Arquivar, AD-007)
- ![Ajustes desktop](captures/36-desktop-ajustes.png) - binding - LOCAIS, AGENDA, CONTA, desktop (header per AD-005, without Arquivar per AD-007)
