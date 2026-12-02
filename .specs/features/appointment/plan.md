# Appointment

**Approved**: 2026-12-02 - user: "i approve; implement"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

A dentist who signs in to `fairy.obogoni.dev` and names a workplace lands on a placeholder week that says "Sua agenda aparece aqui em breve." (AD-006). There is nowhere to write an appointment, so the pilot dentist keeps booking in the paper notebook while talking to the patient. The design names what makes paper win today: a booking is one line, it never refuses a double booking, and it never loses what was written. Without booking, Agenda (#8) and Appointment changes (#9) have nothing to show or change, and go-live (#11) cannot start.

Evidence: issue #7 and the design's [Appointment](../../../.design/first-version.md#appointment) section, with D4, D5, D6 and D7. Nothing has been measured; the app has no real users yet. The design's signs of failure include "bookings postponed because there is no signal or a save is slow".

When this ships, the dentist taps "+ Agendar", types a name, picks the day, time and place, and saves in one screen. An overlap at any workplace warns and lets them save anyway; a retry after a dropped connection never makes a second appointment; a session that ends mid-save brings the typed form back after signing in. The saved appointment shows on a plain list of its day at `/`.

## Shape

This reuses `SessionGuard`, `@TenantId()`, `TenantDb.withTenant`, `ZodValidationPipe`, `ProblemFilter`, `NoStoreInterceptor`, `WorkplaceService.list` (colours and names), `GET /settings` (default length and time zone), the `SignedIn` and `HasWorkplace` route guards, `Topbar`, `LoadState` and the sign-in `returnTo`. The rules that change an outcome (the repeat check, the overlap check across workplaces and midnight, name and phone normalising, the date-range read and its order) run in `AppointmentService` and Postgres constraints, reached by Vitest integration tests against real Postgres; "today" and "tomorrow" in the tenant's zone, the phone mask and the summary line live in `src/shared/` and `src/client/features/appointment/` with unit tests; the screens are reached by Playwright at both widths.

1. Day list at `/` -> `GET /appointments?from&to` -> `AppointmentController` (new) -> `AppointmentService` (new) -> `TenantDb.withTenant` (exists) - reads the tenant's appointments of the day in start order (door 1)
2. "+ Agendar" -> `/agendar` (new client route) - the form starts a draft with a client-made UUIDv7 `submissionId`, prefilled with the tenant's `defaultDurationMinutes`, the day the list showed, and the workplace of AD-012; every change writes the draft to `sessionStorage` (door 4)
3. "Salvar" -> `POST /appointments` -> `AppointmentController` (new) - validates with the shared Zod schema (name and phone normalised, AD-011)
4. `AppointmentService` (new) inside `TenantDb.withTenant` (exists) - locks the tenant row; finds `submissionId` and, if it exists, answers `200` with the stored appointment (door 2); else checks the workplace is the tenant's; else, unless `overlapConfirmed`, finds appointments at any workplace whose time intersects and answers `409 overlap` with them, writing nothing (door 3); else inserts into `appointments` (door 1) and answers `201`
5. out: `201` and `200` clear the draft, remember the workplace for AD-012 and show the day list of the booked date (`200` first shows "Já salvo"); `409 overlap` shows "Esse horário já tem consulta"; `401` shows "Sua sessão terminou" and keeps the draft for the same tenant; no answer or `5xx` shows "Não conseguimos confirmar o salvamento" and keeps the draft

```mermaid
sequenceDiagram
    participant B as Browser (SPA, draft in sessionStorage)
    participant A as AppointmentController / AppointmentService
    participant T as TenantDb.withTenant
    participant D as Postgres (as fairy_app)
    B->>A: 1. GET /appointments?from&to
    A->>T: 1. tenant set
    T->>D: 1. select by local_date order by local_start
    A-->>B: 1. 200 appointments
    Note over B: 2. /agendar, draft with submissionId
    B->>A: 3. POST /appointments { submissionId, fields, overlapConfirmed }
    A->>T: 4. tenant set, lock tenant row
    T->>D: 4. find (tenant_id, submission_id)
    alt already saved
        A-->>B: 5. 200 stored appointment
    else overlaps and not confirmed
        T->>D: 4. select intersecting appointments, any workplace
        A-->>B: 5. 409 overlap + collisions, nothing written
    else new
        T->>D: 4. insert appointments
        A-->>B: 5. 201 appointment
    end
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | The start page `/` meant the placeholder week "Sua semana" (AD-006); it now means the day list (AD-009). `Topbar` gains "+ Agendar" (AD-010). Primeiro uso and "‹ Agenda" on Ajustes still lead to `/`, which now shows the day list. |
| names | Typed names (patients and, through the same normaliser, workplaces) also lose control characters such as NUL, which Postgres refuses in text; a name of only such characters is blank. Settled mid-build from Verifier finding 2; no stored workplace name can hold one, since the insert failed before. |
| client errors | Every `401` today calls `signedOut` and `SignedIn` redirects to Entrar. A `401` from the booking save instead shows "Sua sessão terminou" over the form, which keeps the draft; other `401`s keep today's behaviour. |
| stored data | New table `appointments`; no existing row changes, nothing to migrate. |
| readers | The e2e tests that wait for the "Sua semana" heading (`tests/e2e/support.ts`, `sessions.spec.ts`, `workplace.spec.ts`) move to the day list (criterion 4). Workplace criteria 2, 3, 6 and 10 now land on the day list. The isolation, schema and logging canary tests extend to `appointments` (criteria 34-36). Agenda (#8) will read `GET /appointments`: `Out of scope`. |
| docs | `framework.md` gains the `overlap` (409) problem type and its `collisions` member. The design's Appointment status becomes "built in #7". `tests-and-ci.md` and `migrations-and-ids.md` stay true as written. |

```mermaid
erDiagram
    tenants ||--o{ workplaces : owns
    tenants ||--o{ appointments : owns
    workplaces ||--o{ appointments : "takes place at"
```

New: `appointments`, and its relations to `tenants` and `workplaces`. One-way constraints: `unique (tenant_id, submission_id)` (door 2), `(tenant_id, workplace_id)` references `workplaces (tenant_id, id)` (door 1), `unique (tenant_id, id)` for Appointment changes, the phone's digits-only shape (door 5), the five lengths (door 1).

```mermaid
stateDiagram-v2
    [*] --> Editing : "+ Agendar", or sign-in with a draft of the same tenant
    Editing --> Saving : Salvar / Salvar mesmo assim / Tentar de novo
    Saving --> Saved : 201
    Saving --> AlreadySaved : 200, the same submissionId was stored
    Saving --> Overlap : 409 overlap
    Saving --> NotConfirmed : no answer in 15 s, network error or 5xx
    Saving --> SessionEnded : 401
    Overlap --> Saving : Salvar mesmo assim
    Overlap --> Editing : Voltar e ajustar
    NotConfirmed --> Saving : Tentar de novo
    NotConfirmed --> Editing : Voltar ao formulário
    SessionEnded --> [*] : Entrar com Google, draft kept in the tab
    AlreadySaved --> [*] : Ver na agenda, draft cleared
    Saved --> [*] : day list of the booked date, draft cleared
    Editing --> [*] : Fechar, draft cleared
```

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `GET /appointments` | query `from`, `to`: `YYYY-MM-DD`, inclusive, `to` not before `from`, at most 42 days | `{ appointments: [{ id, workplaceId, patientName, patientPhone, localDate, localStart, durationMinutes }] }`, ordered by `localDate`, `localStart`, then creation; `patientPhone` is digits or `null`, `localStart` is `HH:MM` | `200`; `400 validation_error`; `401 unauthorized` | a signed-in tenant, own rows only |
| `POST /appointments` | `{ submissionId, patientName, patientPhone?, workplaceId, localDate, localStart, durationMinutes, overlapConfirmed }` | `{ appointment }` with the fields above | `201` created; `200` the stored appointment for a known `submissionId`, unchanged; `409 overlap` with `collisions: [appointment]`; `400 validation_error`; `401 unauthorized` | a signed-in tenant |

Client routes added: `/agendar`, and `/` now renders the day list, with `?dia=AAAA-MM-DD` for another day. Neither reuses an API path. Patient data is only in bodies (D4).

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Appointments table | `create table appointments (id uuid primary key, tenant_id uuid not null references tenants (id), submission_id uuid not null, workplace_id uuid not null, patient_name text not null check (char_length(patient_name) between 1 and 80 and patient_name = btrim(patient_name) and patient_name !~ '\s{2,}'), patient_phone text check (patient_phone ~ '^[1-9]{2}[0-9]{8,9}$'), local_date date not null, local_start time(0) not null check (extract(second from local_start) = 0), duration_minutes smallint not null check (duration_minutes in (30, 45, 60, 90, 120)), created_at timestamptz not null default clock_timestamp(), unique (tenant_id, id), unique (tenant_id, submission_id), foreign key (tenant_id, workplace_id) references workplaces (tenant_id, id))`; index `appointments_tenant_date on (tenant_id, local_date, local_start)`; RLS enabled and forced, policy `tenant_isolation` with `using/with check (tenant_id = app_tenant_id())`; `grant select, insert on appointments to fairy_app` (no update until #9, no delete ever, D8); ids are app-made UUIDv7 | An instant (`timestamptz`) for the start: D5 keeps the agreed clock time, so a time-zone correction never moves a booking; a plain `workplace_id` reference: foreign-key checks bypass RLS, so it could point at another tenant's place (D2) |
| 2. One submission, one appointment | `unique (tenant_id, submission_id)`; the service locks the tenant row (`select 1 from tenants where id = app_tenant_id() for update`), then looks the submission up before any other check, and answers `200` with the stored row as it is now, ignoring the edited fields of the repeat; a `23505` on that constraint is read back and answered the same way | An `Idempotency-Key` header with stored responses: a second table and expiry, and a repeat must show the appointment as it is now, not the first answer (D6); checking only in the client: a resend after a dropped answer comes from the same form |
| 3. Overlap answer | `409` problem `type: "overlap"` with a `collisions` array of appointments, ordered by date and start; two appointments overlap when `a.start < b.end and b.start < a.end`, with `start = local_date + local_start` and `end = start + duration`, across every workplace and across midnight (the day before and after are read); touching ends do not overlap; never a database constraint (D7) | `200` with `{ status: "overlap" }`: a `2xx` that saved nothing breaks "only `2xx` means saved", which the not-confirmed path relies on; an exclusion constraint: D7 forbids refusing |
| 4. Draft in the tab | `sessionStorage` key `fairy.booking-draft` = `{ tenantId, submissionId, patientName, patientPhone, day, localStart, durationMinutes, workplaceId }`, written on every change, removed on `201`, `200`, "Fechar" and "Sair de todos os aparelhos"; restored on `/agendar` only when `tenantId` equals the signed-in tenant, else removed. Key `fairy.last-workplace` = a workplace id (AD-012). Nothing else of the API goes to browser storage | Memory only: "Entrar com Google" is a full page load, so the form could not come back (design: "the form returns for the same dentist"); `localStorage`: outlives the tab, which D4 forbids for patient data |
| 5. Phone shape | stored as 10 or 11 digits, first two the area code (`^[1-9]{2}[0-9]{8,9}$`), or `null`; the shared schema strips spaces, `-`, `.`, `(` and `)` and refuses anything else (AD-011) | The text as typed: Agenda's call and WhatsApp links need digits, and a later backfill would have to parse free text |

- Door 2, settled in review: the tenant lock is `for no key update`, not `for update`. It still makes bookings of one tenant take turns, and no longer blocks inserts that reference the tenant, such as a sign-in's session (the-judge on #33, F2)
- New problem `type` code `overlap` (409) with the `collisions` member, added to `src/shared/problem.ts` and `framework.md`
- The tenant-row lock serialises two bookings of one tenant, so of two different bookings saved at the same instant the second sees the first and warns. This settles the design's open default 1 ("both save and may miss the warning") in the stricter direction, at no cost for one writer
- Nothing else in this change is hard to reverse

## Criteria

### S1: The day list at `/` (P1)

The start page lists one day's appointments, so a saved booking can be seen.

**Acceptance Criteria**

1. WHEN a signed-in dentist with a workplace opens `/` THEN the system SHALL show today in the tenant's `timeZone`: the date line (e.g. "Quarta, 2 de dezembro"), the title "Hoje", and that day's appointments, each with "HH:MM – HH:MM", the patient name, and its workplace's colour dot and full name, in the order of `GET /appointments`
   - tenant zone `America/Sao_Paulo`, browser clock 2026-12-03 01:30 UTC → today is 2 December; zone `America/Noronha` at the same instant → 2 December; at 03:30 UTC → 3 December for São Paulo
2. WHEN the dentist uses "‹" or "›" THEN the system SHALL show the day before or after at `/?dia=AAAA-MM-DD`, with the title "Ontem", "Hoje" or "Amanhã" for those days and the date line alone otherwise; opening `/?dia=2026-12-10` directly SHALL show 10 December
3. WHILE the day loads THEN the list SHALL show "Carregando…"; IF it has no appointments THEN it SHALL show "Nenhuma consulta neste dia." with "+ Agendar"; IF the load fails THEN it SHALL show "Não foi possível carregar." with "Tentar de novo", never the empty text
4. The header SHALL show the siso logo, "+ Agendar" and the Ajustes button on the desktop, without "Cancelados" (AD-010); on the phone the header SHALL show the logo and the Ajustes button, and "+ Agendar" SHALL float at the bottom right of the day list
5. WHEN the dentist uses "+ Agendar" on the day list THEN the system SHALL open the booking form at `/agendar` with that day selected ("Hoje", "Amanhã", or "Outro dia…" set to that date)
6. IF `/?dia=` carries something that is not a real date THEN the system SHALL show today
   - `?dia=2026-02-30` → today; `?dia=ontem` → today

### S2: Booking in one screen (P1)

The dentist books while talking to the patient.

**Acceptance Criteria**

7. WHEN the dentist uses "+ Agendar" THEN the system SHALL show "Nova consulta" as in `.specs/features/appointment/captures/09-agendar.png` (`agendar.dc.html`) on the phone, full screen, and `27-desktop-agendar.png` (`desktop-agendar.dc.html`) on the desktop, as a dialog over the day list, with "Paciente" focused and empty, "Telefone (opcional)" empty with the placeholder "(11) 90000-0000", "Início" empty
8. WHEN the form opens THEN "Duração" SHALL offer "30 min", "45 min", "60 min", "90 min", "120 min" with the tenant's `defaultDurationMinutes` selected, changeable in one tap
   - default 45 → "45 min"; a tenant who never changed it → "60 min"
9. WHEN the form opens THEN "Local" SHALL list every workplace in creation order with its colour dot and full name, and preselect the workplace of the last booking saved in this tab, else the first created (AD-012)
   - new tab → the first workplace; after saving at "Odonto Centro" → "Odonto Centro" on the next form; the remembered workplace no longer listed → the first
10. WHEN the dentist uses "Hoje" or "Amanhã" THEN that day in the tenant's zone SHALL be selected; WHEN they use "Outro dia…" THEN the system SHALL open the browser's date picker, any past or future date allowed, and the chip SHALL read the chosen date as "Qui, 10/12"
11. WHILE the day, "Início" and "Local" are set THEN the line above "Salvar" SHALL read "<day>, <start> – <end> · <workplace>", where day is "Hoje", "Amanhã" or "Qui, 10/12", and end is start plus the length
    - Hoje, 14:30, 60 min, Clínica Bela Vista → "Hoje, 14:30 – 15:30 · Clínica Bela Vista"; 23:30, 90 min → "Hoje, 23:30 – 01:00 · …"
12. WHEN the dentist uses "Salvar" with valid fields THEN the system SHALL send `POST /appointments` with the draft's `submissionId` and `overlapConfirmed: false`, and on `201` show the day list of the booked date with the new appointment in it
13. IF "Salvar" is used with an empty or blank "Paciente", no "Início", or no "Local" THEN the system SHALL send nothing and show under the field "Digite o nome do paciente.", "Escolha o horário." or "Escolha o local."
14. IF "Telefone" holds something other than 10 or 11 digits once spaces, dashes, dots and parentheses are removed THEN the system SHALL send nothing and show "Telefone com DDD, só números." under it (AD-011)
    - "(11) 98765-4321" → sent as `11987654321`; "11 3456-7890" → `1134567890`; "98765-4321" → refused; "+55 11 98765-4321" → refused
15. WHILE a save is in flight THEN "Salvar" (and "Salvar mesmo assim", "Tentar de novo") SHALL be disabled, so a double tap sends once
16. WHEN the dentist uses "Fechar" THEN the system SHALL discard the draft without asking and show the day list it came from

### S3: Overlaps warn and never refuse (P1)

**Acceptance Criteria**

17. IF the save answers `409 overlap` THEN the system SHALL show "Esse horário já tem consulta" as in `.specs/features/appointment/captures/10-sobreposicao.png` (`sobreposicao.dc.html`) on the phone and `29-desktop-sobreposicao.png` (`desktop-sobreposicao.dc.html`) on the desktop, listing every collision with "HH:MM – HH:MM", the patient name and the workplace dot and name, then "Nada foi salvo ainda. Você pode manter as duas consultas ou ajustar o horário."
18. WHEN the dentist uses "Salvar mesmo assim" THEN the system SHALL resend the same `submissionId` and fields with `overlapConfirmed: true`, and on `201` show the day list of the booked date
19. WHEN the dentist uses "Voltar e ajustar" THEN the system SHALL show the form with everything typed, and the next "Salvar" SHALL send `overlapConfirmed: false` with the same `submissionId`

### S4: A repeat never duplicates; a lost answer keeps the form (P1)

**Acceptance Criteria**

20. IF the save answers `200` (the `submissionId` was already stored) THEN the system SHALL show "Essa consulta já estava salva" as in `.specs/features/appointment/captures/11-ja-salvo.png` (`ja-salvo.dc.html`) on the phone and `30-desktop-ja-salvo.png` (`desktop-ja-salvo.dc.html`) on the desktop, with "O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:" and the stored appointment's day, start, patient and workplace, and "Ver na agenda" only, without "Corrigir esta consulta" (AD-010)
21. WHEN the dentist uses "Ver na agenda" THEN the system SHALL show the day list of the stored appointment's date
22. IF the save gets no answer within 15 seconds, a network error, or a `5xx` THEN the system SHALL never show it as saved, and SHALL show "Não conseguimos confirmar o salvamento" as in `.specs/features/appointment/captures/12-nao-confirmado.png` (`nao-confirmado.dc.html`) on the phone and `31-desktop-nao-confirmado.png` (`desktop-nao-confirmado.dc.html`) on the desktop
23. WHEN the dentist uses "Tentar de novo" THEN the system SHALL resend with the same `submissionId`; WHEN they use "Voltar ao formulário" THEN it SHALL show the form with everything typed, and a later "Salvar", even edited, SHALL send the same `submissionId`
24. WHEN the page reloads, or the dentist opens `/agendar` again in the same tab before the draft is saved or closed THEN the form SHALL show the draft as typed, with the same `submissionId`

### S5: A session that ends mid-save brings the form back (P1)

**Acceptance Criteria**

25. IF the save answers `401` THEN the system SHALL show "Sua sessão terminou" as in `.specs/features/appointment/captures/13-sessao-expirada.png` (`sessao-expirada.dc.html`) on the phone and `32-desktop-sessao-expirada.png` (`desktop-sessao-expirada.dc.html`) on the desktop, and SHALL NOT go to Entrar first
26. WHEN the dentist uses "Entrar com Google" there and signs in as the same tenant THEN the system SHALL return to `/agendar` with the form as typed and the same `submissionId`, so a save that did land answers "Já salvo"
27. IF a different tenant signs in in that tab THEN the system SHALL remove the draft and show an empty form at `/agendar`
28. WHEN the dentist uses "Sair de todos os aparelhos" THEN the system SHALL remove `fairy.booking-draft` and `fairy.last-workplace` from the tab

### S6: The API holds the rules and isolation (P1)

**Acceptance Criteria**

29. WHEN `POST /appointments` receives a new `submissionId` with valid fields and no overlap THEN the system SHALL store one row and answer `201` with the appointment; the patient name SHALL be stored in Unicode NFC, without format characters, trimmed and with inner whitespace collapsed
    - `"  Fernanda   Dias "` → `"Fernanda Dias"`
30. IF the body is invalid THEN the system SHALL answer `400 validation_error` and store nothing
    - name blank → 400; 80 characters → 201; 81 → 400; `localDate` `2026-02-30` → 400; `localStart` `24:00` or `14:30:15` → 400; `durationMinutes` 50 → 400; `submissionId` not a UUID → 400; an unknown field → 400; `overlapConfirmed` missing → 400; `patientPhone` `""` or absent → stored `null`
31. IF `workplaceId` is not one of the caller's workplaces THEN the system SHALL answer `400 validation_error` with `errors: [{ path: "workplaceId", code: "not_found" }]` and store nothing
    - another tenant's workplace id → 400; a random UUID → 400
32. IF the `submissionId` is already stored for the tenant THEN the system SHALL answer `200` with the stored appointment as it is, store nothing, and not check overlap, whatever the other fields hold
    - same body twice → 201 then 200, one row; second send with another name and time → 200 with the first name and time; second send overlapping something → 200, not 409; tenant B sending tenant A's `submissionId` → B's own new appointment (201)
33. WHEN two `POST /appointments` with the same `submissionId` run at the same time THEN exactly one row SHALL exist, one answer SHALL be `201` and the other `200` with the same `id`, never `409`
34. IF `overlapConfirmed` is false and an appointment of the tenant at any workplace intersects the new one THEN the system SHALL answer `409 overlap` with every such appointment in `collisions`, ordered by date and start, and store nothing; WHEN `overlapConfirmed` is true THEN it SHALL store it and answer `201`
    - existing 14:00-15:00, new 14:30/60 → 409; new 15:00/30 → 201 (touching); new 13:00/60 → 201; existing 23:30/90 on 2 Dec, new 00:30/30 on 3 Dec → 409; same time at another workplace → 409; another tenant's 14:00 → 201
35. WHEN `GET /appointments?from=…&to=…` is called THEN the system SHALL return only the caller's appointments whose `localDate` is in the range, ordered by date, start, then creation
    - `from=2026-12-02&to=2026-12-02` → only 2 Dec; `to` before `from` → 400; 43 days → 400; 42 days → 200; missing `to` → 400; `from=2026-13-01` → 400
36. WHILE running as `fairy_app` with tenant A set THEN the system SHALL NOT read, insert, update or delete tenant B's `appointments`, with or without a `where tenant_id`, SHALL NOT insert an appointment with tenant B's `tenant_id`, and SHALL NOT insert one referencing tenant B's workplace
37. The schema checks SHALL cover `appointments`: RLS enabled and forced, its policy through `app_tenant_id()`, `fairy_app` not owning it, and `fairy_app` holding only `select, insert` on it
38. The logging canary SHALL send a fake patient name and phone through `POST /appointments` on the `201`, `200`, `409 overlap`, `400` and a check-violation path, and through `GET /appointments`, and fail if either appears in the captured logs
39. The routes in Surface SHALL answer `401 unauthorized` without a live session and send `Cache-Control: no-store`
40. WHEN the slice is merged THEN the deploy workflow SHALL run the migration and deploy to `fairy.obogoni.dev`, and the smoke check SHALL get `401` from `GET /appointments?from=2026-12-02&to=2026-12-02` without a session

## Out of scope

| Excluded | Why |
| --- | --- |
| Hoje and Semana, call and WhatsApp links, the "Agora" marker | Agenda (#8) replaces the day list (AD-009) |
| Moving, correcting, cancelling, "faltou", "Cancelados", "Corrigir esta consulta" | Appointment changes (#9); hidden until then (AD-010) |
| Archived workplaces refused for new bookings | Appointment changes (#9) adds archiving |
| A patient list or name suggestions | the design's scope: names are typed each time |
| Offline booking or a queue of unsent saves | out of the design's scope; a lost answer keeps the form instead |
| Lengths other than the five the capture offers, or a free length | the capture draws five; adding one is a new migration |
| International phones | AD-011 |
| Showing the phone on the day list | the day list is plain (AD-009); Agenda shows it with the links |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| What `/` shows until Agenda | the plain day list with "‹" "›", opening on today, and on the booked day after a save | user chose "Day list with ‹ › (Recommended)" (AD-009) | y |
| "Corrigir esta consulta" and "Cancelados" | hidden until #9 | user chose "Hide both until #9 (Recommended)" (AD-010) | y |
| Phone rule | Brazilian, 10-11 digits, stored as digits | user chose "Brazilian, 10-11 digits (Recommended)" (AD-011) | y |
| Preselected workplace | last saved in this tab, else the first created | user chose "Last used in this tab" (AD-012) | y |
| Booking lengths | 30, 45, 60, 90, 120 minutes | the capture's dropdown; the settings keep their four | n |
| "Início" on open | empty and required | the capture's 14:30 is sample data; a prefilled time invites a wrong booking | n |
| Patient name length | 1 to 80 characters after normalising | room for full names; same normalising as workplaces | n |
| No-answer timeout | 15 seconds | Neon's cold first query is about 2 s; 15 s leaves room on 4G without leaving the dentist waiting | n |
| `5xx` on save | treated as "not confirmed", never as "not saved" | a gateway `502`/`504` can come after the commit; the retry is safe (door 2) | n |
| Fechar with typed data | closes and discards with no confirmation | the capture draws none; quick as paper | n |
| Error and empty texts | "Digite o nome do paciente.", "Escolha o horário.", "Escolha o local.", "Telefone com DDD, só números.", "Nenhuma consulta neste dia." | no capture draws them; same tone as Workplace's texts | n |
| Day labels | "Ontem", "Hoje", "Amanhã", else the date line ("Quinta, 10 de dezembro"); chip and summary use "Qui, 10/12" | capture 04 draws "Segunda, 30 de novembro" over "Hoje" | n |
| Desktop presentation | form and its warnings as a centred dialog over the day list; on the phone the form is full screen and warnings are bottom sheets | the screens README's desktop layout and the captures | n |
| Range of `GET /appointments` | at most 42 days | six weeks covers Agenda's week and a month view without unbounded reads | n |
| Past bookings | allowed with no warning | the design: "Book, including in the past" | n |
| Two different bookings at the same instant | the second waits on the tenant lock and sees the first's overlap | the lock is already needed for door 2; stricter than the design's default 1 and costless for one writer | n |

**Open questions:** none - all resolved or logged above.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| The desktop dialogs over the week (Hoje, Semana, week navigation) | the dialogs over the day list | y - AD-009 |
| "Corrigir esta consulta" on Já salvo | "Ver na agenda" only | y - AD-010 |
| "Cancelados" in the desktop header | logo, "+ Agendar" and Ajustes only | y - AD-010 |
| The phone's form closes to Hoje | closes to the day list it came from | y - AD-009 |

## Sources

- Issue #7 and [.design/first-version.md#appointment](../../../.design/first-version.md#appointment) - binding - behaviour, contract, data, flow, D4-D7
- `docs/conventions/*`, `.specs/STATE.md` AD-001 to AD-012 - binding - RLS, grants, composite references, problem types, ids, tests, logging
- [Agenda screens README](../../../docs/design/agenda-screens/README.md), canvas exported 2026-12-02 - binding - palette, desktop layout, the screens below
- ![Agendar](captures/09-agendar.png) - binding - the booking form, phone
- ![Agendar desktop](captures/27-desktop-agendar.png) - binding - the booking form, desktop dialog (over the day list, AD-009)
- ![Sobreposição](captures/10-sobreposicao.png) - binding - overlap warning, phone
- ![Sobreposição desktop](captures/29-desktop-sobreposicao.png) - binding - overlap warning, desktop
- ![Já salvo](captures/11-ja-salvo.png) - binding - repeat answered, phone (without "Corrigir esta consulta", AD-010)
- ![Já salvo desktop](captures/30-desktop-ja-salvo.png) - binding - repeat answered, desktop (AD-010)
- ![Não confirmado](captures/12-nao-confirmado.png) - binding - no answer to a save, phone
- ![Não confirmado desktop](captures/31-desktop-nao-confirmado.png) - binding - no answer to a save, desktop
- ![Sessão expirada](captures/13-sessao-expirada.png) - binding - session ended during save, phone
- ![Sessão expirada desktop](captures/32-desktop-sessao-expirada.png) - binding - session ended during save, desktop
