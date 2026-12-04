# Appointment checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`; `pnpm build`
Run unit: `pnpm vitest run --project unit --reporter=verbose`
Run int: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
Run e2e: `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test --reporter=list`
Plan: `.specs/features/appointment/plan.md`

50 checks in 6 slices · 5 one-way doors · 0 open, of which 0 block

Proofs run with Node 26 on `PATH` and Docker available. In this cloud session Playwright's 1255 browser directory points at the preinstalled Chromium, which does not change the repo. Proofs at `68a8901` ran against a mock issuer built locally from the same 7.0.2 release on Maven Central (GitHub's container host was blocked then); from `3a2beb2` on they run against the pulled `ghcr.io/navikt/mock-oauth2-server:7.0.2`.

## Checks

### S1 - The day list at `/`

**C1** - Signed in with workplaces, `/` shows today in the tenant's time zone: the date line, the title "Hoje", and today's appointments in start order, each with "HH:MM – HH:MM", the patient name and the workplace's colour dot and full name; another day's appointments are not shown (AC 1)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › the day list shows today's appointments in start order
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › the day list shows today's appointments in start order

**C2** - "Today" in a zone: 2026-12-03 01:30 UTC is 2026-12-02 in `America/Sao_Paulo` and in `America/Noronha`; 03:30 UTC is 2026-12-03 in `America/Sao_Paulo`; tomorrow and yesterday step one calendar day across month and year ends (AC 1)
Proof: run unit | ✓ todayIn picks the calendar date in the tenant's zone

**C3** - "‹" and "›" show the day before and after at `/?dia=AAAA-MM-DD`, titled "Ontem", "Hoje", "Amanhã" for those days and with the date line alone otherwise; opening `/?dia=2026-12-10` shows 10 December (AC 2)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › the arrows step one day and dia opens that day
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › the arrows step one day and dia opens that day

**C4** - While `GET /appointments` is pending the list shows "Carregando…"; with no appointments it shows "Nenhuma consulta neste dia." and "+ Agendar"; when the load fails (`503`) it shows "Não foi possível carregar." and "Tentar de novo", which reloads, and never the empty text (AC 3)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › the day list says when it is loading, empty or could not load

**C5** - The desktop header shows the siso logo, "+ Agendar" and the Ajustes button and no "Cancelados"; on the phone the header shows the logo and Ajustes, and "+ Agendar" floats over the list (AC 4)
Note: #9 (appointment-changes C20, C32) ended the omission of "Cancelados"; the proof below is the renamed test.
Proof: run e2e | ✓ [phone] › e2e/agenda-desktop.spec.ts › the header offers Cancelados and Agendar
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › the header offers Cancelados and Agendar

**C6** - "+ Agendar" on today's list opens `/agendar` with "Hoje" pressed; on tomorrow's list with "Amanhã" pressed; on 10 December's list with the "Outro dia…" chip reading that date (AC 5)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Agendar from a day opens the form on that day

**C7** - `?dia=2026-02-30`, `?dia=ontem` and `?dia=2026-13-01` each show today (AC 6)
Proof: run unit | ✓ parseDay accepts only real calendar dates
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a dia that is not a real date shows today

### S2 - Booking in one screen

**C8** - "+ Agendar" shows "Nova consulta" as in `.specs/features/appointment/captures/09-agendar.png` (`agendar.dc.html`) on the phone and `27-desktop-agendar.png` (`desktop-agendar.dc.html`) on the desktop, as a dialog over the day list, with "Paciente" focused and empty, "Telefone (opcional)" empty with the placeholder "(11) 90000-0000", and "Início" empty (AC 7)
Proof: browser - book from the day list at 390 × 844 and 1440 × 900 with the capture's three workplaces, save `captures/09-agendar.running.png` and `captures/27-desktop-agendar.running.png`
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Agendar opens Nova consulta with Paciente focused and empty
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › Agendar opens Nova consulta with Paciente focused and empty

**C9** - "Duração" offers exactly "30 min", "45 min", "60 min", "90 min", "120 min"; a tenant with default 45 sees "45 min" selected and a new tenant "60 min" (AC 8)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Duração offers five lengths with the tenant's default selected

**C10** - "Local" lists every workplace in creation order with its colour dot; a new tab preselects the first; after a booking saved at the second workplace the next form preselects the second; when the remembered id is no workplace of the tenant the first is preselected (AC 9)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Local preselects the last workplace saved in this tab, else the first

**C11** - "Hoje" and "Amanhã" select today and tomorrow in the tenant's zone; "Outro dia…" opens a date input that accepts a past and a future date, and the chip then reads e.g. "Qui, 10/12" (AC 10)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Outro dia picks any date and the chip shows it
Proof: run unit | ✓ dayLabel names yesterday, today, tomorrow and other dates

**C12** - The summary line: Hoje, 14:30, 60 min, "Clínica Bela Vista" → "Hoje, 14:30 – 15:30 · Clínica Bela Vista"; 23:30 and 90 min → "Hoje, 23:30 – 01:00 · Clínica Bela Vista"; another date → "Qui, 10/12, 14:30 – 15:30 · …"; with no start or no workplace there is no line (AC 11)
Proof: run unit | ✓ summaryLine shows day, time range and place

**C13** - "Salvar" with valid fields sends `POST /appointments` with the draft's `submissionId`, the phone as digits ("(11) 98765-4321" → `11987654321`) and `overlapConfirmed: false`; on `201` the day list of the booked date shows the new appointment (AC 12, AC 14)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Salvar books and shows the day of the booking
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › Salvar books and shows the day of the booking

**C14** - "Salvar" with a blank "Paciente", no "Início" or (with several workplaces and none remembered after clearing) no "Local" sends nothing and shows "Digite o nome do paciente.", "Escolha o horário." or "Escolha o local." (AC 13)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Salvar with missing fields sends nothing and says what is missing

**C15** - The phone rule: "(11) 98765-4321" → `11987654321`; "11 3456-7890" → `1134567890`; "11.3456.7890" → `1134567890`; "" → `null`; "98765-4321" → refused; "+55 11 98765-4321" → refused; "(01) 98765-4321" → refused; "11 98765-43210" → refused (AC 14)
Proof: run unit | ✓ normalisePhone keeps 10 or 11 digits with an area code
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a phone without area code is refused before sending

**C16** - While a save is in flight "Salvar", "Salvar mesmo assim" and "Tentar de novo" are disabled, and a double click on "Salvar" sends `POST /appointments` once (AC 15)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a double tap on Salvar sends once

**C17** - "Fechar" discards the draft without asking, shows the day list it came from, and a new "+ Agendar" opens an empty form with a new `submissionId` (AC 16)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Fechar discards the draft and returns to the day

### S3 - Overlaps warn and never refuse

**C18** - A `409 overlap` shows "Esse horário já tem consulta" as in `.specs/features/appointment/captures/10-sobreposicao.png` (`sobreposicao.dc.html`) and `29-desktop-sobreposicao.png` (`desktop-sobreposicao.dc.html`), listing each collision with its time range, patient and workplace, then "Nada foi salvo ainda. Você pode manter as duas consultas ou ajustar o horário.", and nothing is stored (AC 17)
Proof: browser - book Fernanda Dias at 14:30 for 60 min over Marcos Pereira 14:00-15:00 at "Consultório Jardins", at 390 × 844 and 1440 × 900, save `captures/10-sobreposicao.running.png` and `captures/29-desktop-sobreposicao.running.png`
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › an overlap shows every collision and saves nothing
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › an overlap shows every collision and saves nothing

**C19** - "Salvar mesmo assim" resends the same `submissionId` and fields with `overlapConfirmed: true`, and on `201` the day list of the booked date shows both appointments (AC 18)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Salvar mesmo assim keeps both appointments

**C20** - "Voltar e ajustar" shows the form with everything typed; changing "Início" and using "Salvar" sends the same `submissionId` with `overlapConfirmed: false` (AC 19)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Voltar e ajustar keeps the form and its submission

### S4 - A repeat never duplicates; a lost answer keeps the form

**C21** - A `200` answer shows "Essa consulta já estava salva" as in `.specs/features/appointment/captures/11-ja-salvo.png` (`ja-salvo.dc.html`) and `30-desktop-ja-salvo.png` (`desktop-ja-salvo.dc.html`) with "O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:" and the stored appointment (its day, start, patient and workplace, not the form's edited values), "Ver na agenda" and no "Corrigir esta consulta"; "Ver na agenda" shows the day list of the stored date (AC 20, AC 21)
Proof: browser - store Fernanda Dias at 14:30 at "Clínica Bela Vista" under the draft's submission id, then use "Salvar", at 390 × 844 and 1440 × 900, save `captures/11-ja-salvo.running.png` and `captures/30-desktop-ja-salvo.running.png`
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appointment
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appointment

**C22** - A save whose connection is aborted, one answered `503`, and one with no answer for 15 seconds each show "Não conseguimos confirmar o salvamento" as in `.specs/features/appointment/captures/12-nao-confirmado.png` (`nao-confirmado.dc.html`) and `31-desktop-nao-confirmado.png` (`desktop-nao-confirmado.dc.html`), and never the day list (AC 22)
Proof: browser - abort the save's request at 390 × 844 and 1440 × 900, save `captures/12-nao-confirmado.running.png` and `captures/31-desktop-nao-confirmado.running.png`
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a save with no answer is never shown as saved
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › a save with no answer is never shown as saved

**C23** - "Tentar de novo" resends the same `submissionId`; "Voltar ao formulário" shows the form as typed, and an edited "Salvar" sends the same `submissionId` (AC 23)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Tentar de novo and Voltar ao formulário keep the submission

**C24** - A reload of `/agendar`, and leaving to `/` and opening "+ Agendar" again, show the draft as typed with the same `submissionId` (AC 24)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a reload keeps the draft and its submission

### S5 - A session that ends mid-save brings the form back

**C25** - A `401` from the save shows "Sua sessão terminou" as in `.specs/features/appointment/captures/13-sessao-expirada.png` (`sessao-expirada.dc.html`) and `32-desktop-sessao-expirada.png` (`desktop-sessao-expirada.dc.html`), and the page stays on `/agendar`, not Entrar (AC 25)
Proof: browser - end the session in the database, then use "Salvar", at 390 × 844 and 1440 × 900, save `captures/13-sessao-expirada.running.png` and `captures/32-desktop-sessao-expirada.running.png`
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a session that ended shows Sua sessão terminou over the form
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › a session that ended shows Sua sessão terminou over the form

**C26** - "Entrar com Google" there, signing in as the same dentist, returns to `/agendar` with the form as typed and the same `submissionId`; a save that had landed under it answers "Já salvo", one that had not answers `201` (AC 26)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › signing in again brings the form back for the same dentist

**C27** - When another invited dentist signs in in that tab, `/agendar` shows an empty form and `fairy.booking-draft` no longer holds the first dentist's draft (AC 27)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › another dentist signing in in the tab gets an empty form

**C28** - "Sair de todos os aparelhos" removes `fairy.booking-draft` and `fairy.last-workplace` from the tab's `sessionStorage` (AC 28)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Sair de todos os aparelhos forgets the draft

### S6 - The API holds the rules and isolation

**C29** - `POST /appointments` with a new `submissionId` answers `201 { appointment }` with an `id`, `patientName: "Fernanda Dias"` for `"  Fernanda   Dias "`, `patientPhone`, `workplaceId`, `localDate`, `localStart: "14:30"`, `durationMinutes`; one row is stored and `GET /appointments` returns it unchanged (AC 29)
Proof: run int | ✓ POST /appointments stores a new booking with its name normalised

**C30** - Each invalid body answers `400 validation_error` and stores nothing: blank name, 81-character name, `2026-02-30`, `24:00`, `14:30:15`, duration 50, a non-UUID `submissionId`, an unknown field, `overlapConfirmed` missing, phone `98765-4321`; an 80-character name answers `201`; `""` and an absent phone store `null` (AC 30)
Proof: run int | ✓ POST /appointments refuses invalid bodies and stores nothing

**C31** - A `workplaceId` of another tenant, and a random UUID, answer `400` with `errors: [{ "path": "workplaceId", "code": "not_found" }]` and store nothing (AC 31)
Proof: run int | ✓ POST /appointments refuses a workplace the tenant does not have

**C32** - A known `submissionId` answers `200` with the stored appointment and stores nothing: the same body twice gives 201 then 200 with one row; a repeat with another name and time returns the first name and time; a repeat that would overlap answers 200, not 409; tenant B sending tenant A's `submissionId` gets its own `201` (AC 32)
Proof: run int | ✓ POST /appointments answers a repeated submission with the stored appointment

**C33** - Two sends of one `submissionId`: with the first insert held open in its transaction while the API call runs, the call answers `200` with the held row's `id` once it commits; and two simultaneous API calls end with one row, one `201` and one `200` with the same `id`, never `409` (AC 33)
Proof: run int | ✓ a submission racing itself creates one appointment

**C34** - Overlap: existing 14:00-15:00, new 14:30/60 → `409 overlap` with that appointment in `collisions`; new 15:00/30 → 201; new 13:00/60 → 201; existing 23:30/90 on 2 Dec, new 00:30/30 on 3 Dec → 409; same time at another workplace → 409; another tenant's 14:00 → 201; two collisions come ordered by date and start; `overlapConfirmed: true` stores it with `201` (AC 34)
Proof: run int | ✓ POST /appointments warns of overlaps at any workplace and across midnight

**C35** - `GET /appointments?from&to` returns only the caller's appointments with `localDate` in range, ordered by date, start, then creation: `from=to=2026-12-02` → only 2 Dec; `to` before `from` → 400; 43 days → 400; 42 days → 200; missing `to` → 400; `from=2026-13-01` → 400 (AC 35)
Proof: run int | ✓ GET /appointments returns the tenant's range in date and start order

**C36** - As `fairy_app` with tenant A set: `appointments` reads only A's rows with or without `where tenant_id`; update and delete are denied; inserting with B's `tenant_id` fails `42501`; inserting for A with B's workplace fails the composite reference; with no tenant set no rows are seen (AC 36)
Proof: run int | ✓ isolation: tenant A reads only its own appointments
Proof: run int | ✓ isolation: tenant A cannot write tenant B's appointments or book at B's workplace

**C37** - Schema: `appointments` has RLS enabled and forced, its policy through `app_tenant_id()`, is not owned by `fairy_app`, and `fairy_app` holds exactly `select, insert` on it (AC 37)
Proof: run int | ✓ schema: every tenant table has RLS enabled and forced
Proof: run int | ✓ schema: every policy reads the tenant through app_tenant_id
Proof: run int | ✓ schema: fairy_app holds only the appointment grants it needs

**C38** - A fake patient name and phone sent through `POST /appointments` on the `201`, `200`, `409 overlap`, `400` and a check-violation path, and a `GET /appointments`, never appear in the captured logs (AC 38)
Proof: run int | ✓ logging: no patient canary from appointments reaches the logs

**C39** - Without a session `GET /appointments` and `POST /appointments` answer `401 unauthorized`; with one, both answer `Cache-Control: no-store` (AC 39)
Proof: run int | ✓ appointment routes need a session and answer no-store

**C40** - The deploy's smoke check also calls `GET /appointments?from=2026-12-02&to=2026-12-02` without a session and requires `401` (AC 40)
Proof: run unit | ✓ deploy smoke check expects appointments to need a session

### Added while deriving

**C41** - Mutations accept only `application/json`: `POST /appointments` with a form body answers `400` and stores nothing (framework.md, ADR 0013)
Proof: run int | ✓ POST /appointments refuses a form body

**C42** - Primeiro uso's "Continuar" and Ajustes' "‹ Agenda" now land on the day list at `/` (Workplace AC 2 and 10 under AD-009)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week
Proof: run e2e | ✓ [desktop] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Agenda on Ajustes opens the week

**C43** - Two different bookings of one tenant for the same time, the first held open in its transaction while the second is sent: the second waits for the tenant lock and answers `409 overlap` naming the first once it commits (Landing, the tenant-row lock)
Proof: run int | ✓ two different bookings at once: the second sees the first

**C44** - "Sair de todos os aparelhos" still signs out every device from the new day list (Tenant AC 24; the landing moved, AD-009)
Proof: run e2e | ✓ [phone] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device
Proof: run e2e | ✓ [desktop] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device

**C45** - `fairy_app` owns no table, `appointments` included, and has neither `rolbypassrls` nor `rolsuper` (AC 37; Verifier finding 8)
Proof: run int | ✓ schema: fairy_app owns nothing and cannot bypass RLS

**C46** - Control characters in a typed name are removed like format characters: patient `"Ana\u0000 Souza"` is stored `"Ana Souza"` (`201`), `"\u0000\u0007"` answers `400 validation_error`, a workplace `"Odonto\u0000 Norte"` is stored `"Odonto Norte"`; tabs and line breaks still collapse to one space (AC 29, AC 30; Verifier finding 2)
Proof: run int | ✓ names with control characters are stored without them
Proof: run unit | ✓ normaliseTypedName drops control characters and keeps tabs as spaces

**C47** - "Salvar" with a name of invisible characters only sends nothing and shows "Digite o nome do paciente."; "Paciente" takes at most 80 characters (AC 13; Verifier finding 7)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Salvar with missing fields sends nothing and says what is missing

**C48** - While "Salvar mesmo assim" or "Tentar de novo" is in flight its sheet stays up with that button disabled, and a double click sends once (AC 15; Verifier finding 6)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a double tap on Salvar sends once

**C49** - While "Salvar mesmo assim" or "Tentar de novo" is in flight, "Voltar e ajustar" and "Voltar ao formulário" are disabled too, so the form never shows while its save is pending (AC 15; Verifier finding 9)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a double tap on Salvar sends once
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › a double tap on Salvar sends once

**C50** - While a booking holds the tenant lock, a sign-in's session insert for that tenant does not wait: with the lock held and `lock_timeout` 1 s it succeeds (Landing, door 2; review F2 on #33)
Proof: run int | ✓ a booking in progress does not hold up a sign-in

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /appointments` statuses (3) | 200 C35 · 400 C35 · 401 C39 | - |
| `POST /appointments` statuses (5) | 201 C29 · 200 C32 C33 · 409 C34 C43 · 400 C30 C31 C41 · 401 C39 | - |
| Landing doors (5) | appointments table C29 C36 C37 · one submission C32 C33 · overlap answer C34 C43 · draft in the tab C24 C26 C27 C28 C10 · phone shape C15 C30 | - |
| overlap rule, AC 34 (6 examples) | inside C34 · touching end C34 · before C34 · across midnight C34 · other workplace C34 · other tenant C34 | - |
| validation, AC 30 (12 examples) | blank C30 · 80 C30 · 81 C30 · `2026-02-30` C30 · `24:00` C30 · `14:30:15` C30 · 50 C30 · non-UUID C30 · unknown field C30 · no `overlapConfirmed` C30 · `""` phone C30 · absent phone C30 | - |
| repeat rule, AC 32 (4 examples) | same body C32 · edited C32 · would overlap C32 · other tenant C32 | - |
| range rule, AC 35 (6 examples) | one day C35 · reversed C35 · 43 days C35 · 42 days C35 · missing `to` C35 · month 13 C35 | - |
| phone rule, AC 14 (8 examples) | mobile C15 C13 · landline C15 · dots C15 · empty C15 · no area code C15 · +55 C15 · area 01 C15 · 12 digits C15 | - |
| today in zone, AC 1 (3 examples) | 01:30 UTC São Paulo C2 · 01:30 UTC Noronha C2 · 03:30 UTC São Paulo C2 | - |
| summary line, AC 11 (3 examples) | 14:30/60 C12 · 23:30/90 C12 · other date C12 | - |
| lengths offered (5) | 30 C9 · 45 C9 · 60 C9 · 90 C9 · 120 C9 | - |
| source controls: Agendar (10) | "Fechar" C17 · "Paciente" C13 · "Telefone" C13 C15 · "Hoje" C11 · "Amanhã" C11 · "Outro dia…" C11 · "Início" C13 · "Duração" C9 · "Local" C10 · "Salvar" C13 C16 | - |
| source controls: Sobreposição (2) | "Salvar mesmo assim" C19 · "Voltar e ajustar" C20 | - |
| source controls: Já salvo, minus "Corrigir esta consulta" per AD-010 (1) | "Ver na agenda" C21 | - |
| source controls: Não confirmado (2) | "Tentar de novo" C23 · "Voltar ao formulário" C23 | - |
| source controls: Sessão expirada (1) | "Entrar com Google" C26 | - |
| day list controls (4) | "‹" C3 · "›" C3 · "+ Agendar" C6 · header Ajustes C44 | - |
| day list states (4) | loading C4 · empty C4 · failed C4 · loaded C1 | - |
| save outcomes (5) | 201 C13 · 200 C21 · 409 C18 · 401 C25 · none/5xx C22 | - |
| startup config: `AppointmentModule` registered (2 assemblies) | app entry point C40 (deploy smoke on the built app) · test harness C39 | - |

## Swept

- validation: C30, C31, C15, C41, C46, C47
- failure modes: C22, C23 (no answer, aborted, 5xx), C4
- idempotency: C32, C33, C21, C26
- authorization: C36, C39; throttling n/a - every route needs a session and one dentist writes
- concurrency: C33, C43, C16, C48, C49, C50
- data lifecycle: C29 (what is entered comes back normalised), C24, C27, C28 (the draft's life in the tab); deletion n/a - appointments are never deleted (D8), update waits for #9
- dependency failure: existing - `ProblemFilter` maps an unreachable database to `503 service_unavailable` (errors.int.test.ts); the client's answer to it is C22
- state transitions: C13, C18-C26 (the booking form's states in the plan's state diagram)
- observability: C38; existing - the request line logs route patterns only (logging.int.test.ts)

## Handoff

- **Settled mid-build:** screens round 2 flagged 09 and 27 ("02:30 PM", a picture taken without `LANG=pt_BR.UTF-8`); after the retake, the user said "Run a third round then" (2026-12-02); the gate's last two lines (round 3, and screens judged at `fe6e55c` before `bc5caed` and `4717611`, whose ten pictures are byte-identical) - user chose "Accept, open the PR (Recommended)"
- **Dispatched:** Verifier at `68a8901` (returned: FAIL, 8 findings); screens round 1 at `68a8901` (returned: 10 match); screens round 2 at `541c9db` (returned: 8 match, 09 and 27 `differs - regression`: the time field read "02:30 PM"); Verifier resumed for C45-C48 at `541c9db` (returned: FAIL, 1 new finding); screens round 3 at `fe6e55c` (returned: 09 and 27 match, all ten match); pictures retaken at `bc5caed` are byte-identical to those judged; Verifier resumed for C49 at `bc5caed` (returned: PASS); Verifier resumed for C50 and the review fixes at `4f24aa2` (returned: FAIL, 1 finding on C50, closed at `9687f2a`)
- **Boundary:** C1-C49 closed at `4717611`, proofs 78/78; review of #33 (F1-F5) fixed at `4f24aa2` with C50, and the ten pictures retaken there are byte-identical to those judged
- **Abandoned:** none
- **Walked:** built app on :3200 against the mock issuer (`scripts/e2e-server.mjs`), Chromium launched with `--lang=pt-BR` (the time field takes its 24-hour format from the browser's language, as on a Brazilian phone), locale `pt-BR`, zone `America/Sao_Paulo`, at 390 × 844 and 1440 × 900, scale 2. Signed in as a new invited dentist, named "Clínica Bela Vista" on Primeiro uso → the day list at `/` titled "Hoje" with "Nenhuma consulta neste dia."; added "Odonto Centro" and "Consultório Jardins". "+ Agendar" (floating on the phone, in the header on the desktop) → Nova consulta, "Paciente" focused; typed "Fernanda Dias" and 14:30 → `09-agendar.running.png`, `27-desktop-agendar.running.png` (the summary line reads "Hoje, 14:30 – 15:30 · Clínica Bela Vista"). With Marcos Pereira booked 14:00-15:00 at "Consultório Jardins", "Salvar" → the overlap sheet → `10-sobreposicao.running.png`, `29-desktop-sobreposicao.running.png`. With the draft's submission id stored beforehand, "Salvar" → Já salvo, "Ver na agenda" only → `11-ja-salvo.running.png`, `30-desktop-ja-salvo.running.png`. With the save's request aborted → Não confirmado → `12-nao-confirmado.running.png`, `31-desktop-nao-confirmado.running.png`. With the session deleted in the database → Sua sessão terminou → `13-sessao-expirada.running.png`, `32-desktop-sessao-expirada.running.png`. The first pictures, taken in an English browser, showed "02:30 PM"; retaken in pt-BR. The round-2 retake at `541c9db` ran with `--lang=pt-BR` but without `LANG=pt_BR.UTF-8` in the environment, and Chromium drew "02:30 PM" again in 09 and 27; both were retaken at `541c9db` with `LANG` set and read "14:30" (judged as `differs - regression` in round 2, the last; the retake is unjudged); screens round 3 at `a431204`, by the user's call. How the user reaches each state: "+ Agendar" (form); "Salvar" over a taken time (overlap); "Salvar" after a resend whose first send landed (Já salvo); "Salvar" with no connection (Não confirmado); "Salvar" after the session ended (Sessão expirada). The day list states with no capture are proven by C1-C7's e2e tests.
