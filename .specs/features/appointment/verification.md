# Appointment verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at bcf7622
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `appointment.spec.ts` `the day list shows today's appointments in start order` | yes - the browser clock is pinned to 2026-12-03 01:30 UTC, when the browser's own (UTC) date is the 3rd; it asserts "Quarta, 2 de dezembro", "Hoje", the 2nd's rows in start order and the 3rd's row absent, so a day list on the browser's date fails |
| C2 | `local-date.test.ts` `todayIn picks the calendar date in the tenant's zone` | yes |
| C3 | `appointment.spec.ts` `the arrows step one day and dia opens that day` | yes - clock pinned to 2026-12-02, dates fixed |
| C4 | `appointment.spec.ts` `the day list says when it is loading, empty or could not load` | yes - the loader is asserted inside `main.day` |
| C5 | `appointment.spec.ts` `the header offers Agendar and never Cancelados` | yes |
| C6 | `appointment.spec.ts` `Agendar from a day opens the form on that day` | yes - clock pinned to 2026-12-02 |
| C7 | `local-date.test.ts` `parseDay accepts only real calendar dates`; `appointment.spec.ts` `a dia that is not a real date shows today` | yes |
| C8 | `appointment.spec.ts` `Agendar opens Nova consulta with Paciente focused and empty` | yes |
| C9 | `appointment.spec.ts` `Duração offers five lengths with the tenant's default selected` | yes |
| C10 | `appointment.spec.ts` `Local preselects the last workplace saved in this tab, else the first` | yes |
| C11 | `appointment.spec.ts` `Outro dia picks any date and the chip shows it`; `format.test.ts` `dayLabel names yesterday, today, tomorrow and other dates` | yes - clock pinned to 2026-12-02; a future and a past date |
| C12 | `format.test.ts` `summaryLine shows day, time range and place` | yes |
| C13 | `appointment.spec.ts` `Salvar books and shows the day of the booking` | yes |
| C14 | `appointment.spec.ts` `Salvar with missing fields sends nothing and says what is missing` | yes |
| C15 | `appointment.test.ts` `normalisePhone keeps 10 or 11 digits with an area code`; `appointment.spec.ts` `a phone without area code is refused before sending` | yes |
| C16 | `appointment.spec.ts` `a double tap on Salvar sends once` | yes - double taps on all three buttons, each asserted disabled while held, with the send count; the back buttons are now disabled mid-send too (C49), so "Salvar" never shows enabled during a save |
| C17 | `appointment.spec.ts` `Fechar discards the draft and returns to the day` | yes |
| C18 | `appointment.spec.ts` `an overlap shows every collision and saves nothing` | yes |
| C19 | `appointment.spec.ts` `Salvar mesmo assim keeps both appointments` | yes |
| C20 | `appointment.spec.ts` `Voltar e ajustar keeps the form and its submission` | yes |
| C21 | `appointment.spec.ts` `a repeated submission shows Já salvo with the stored appointment` | yes |
| C22 | `appointment.spec.ts` `a save with no answer is never shown as saved` | yes |
| C23 | `appointment.spec.ts` `Tentar de novo and Voltar ao formulário keep the submission` | yes |
| C24 | `appointment.spec.ts` `a reload keeps the draft and its submission` | yes |
| C25 | `appointment.spec.ts` `a session that ended shows Sua sessão terminou over the form` | yes |
| C26 | `appointment.spec.ts` `signing in again brings the form back for the same dentist` | yes |
| C27 | `appointment.spec.ts` `another dentist signing in in the tab gets an empty form` | yes |
| C28 | `appointment.spec.ts` `Sair de todos os aparelhos forgets the draft` | yes |
| C29 | `appointment.int.test.ts` `POST /appointments stores a new booking with its name normalised` | yes |
| C30 | `appointment.int.test.ts` `POST /appointments refuses invalid bodies and stores nothing` | yes - but a name with a NUL character is an invalid body that answers 500, not 400 (finding) |
| C31 | `appointment.int.test.ts` `POST /appointments refuses a workplace the tenant does not have` | yes |
| C32 | `appointment.int.test.ts` `POST /appointments answers a repeated submission with the stored appointment` | yes |
| C33 | `appointment.int.test.ts` `a submission racing itself creates one appointment` | yes - `blockedOnLock` now waits until the API call is waiting on the held insert (and throws after about 2 s if it never does), so the commit always lands while the call is inside its transaction; the 23505 read-back and the twin calls are asserted as before |
| C34 | `appointment.int.test.ts` `POST /appointments warns of overlaps at any workplace and across midnight` | yes - the body is still asserted with `toEqual` as exactly `type`, `title`, `status`, `collisions`, so `OverlapException` rendering any other member, or losing `collisions` (the filter calls the subclass's `toProblem`), fails it |
| C35 | `appointment.int.test.ts` `GET /appointments returns the tenant's range in date and start order` | yes - the tied rows are created against insertion and id order, so dropping `created_at` or ordering by `id` fails |
| C36 | `isolation.int.test.ts` `isolation: tenant A reads only its own appointments`; `isolation: tenant A cannot write tenant B's appointments or book at B's workplace` | yes |
| C37 | `schema.int.test.ts` `schema: every tenant table has RLS enabled and forced`; `schema: every policy reads the tenant through app_tenant_id`; `schema: fairy_app holds only the appointment grants it needs` | yes - ownership is now proven by C45 |
| C38 | `logging.int.test.ts` `logging: no patient canary from appointments reaches the logs` | yes |
| C39 | `appointment.int.test.ts` `appointment routes need a session and answer no-store` | yes |
| C40 | `appointment-slice.test.ts` `deploy smoke check expects appointments to need a session` | yes |
| C41 | `appointment.int.test.ts` `POST /appointments refuses a form body` | yes |
| C42 | `workplace.spec.ts` `Continuar saves the first workplace and opens the week`; `Agenda on Ajustes opens the week` | yes |
| C43 | `appointment.int.test.ts` `two different bookings at once: the second sees the first` | yes - the API call must be seen waiting on a lock before the holder commits, so dropping the service's tenant lock fails the test instead of passing on timing; it asserts `409 overlap` naming the held row and one row stored |
| C44 | `sessions.spec.ts` `Sair de todos os aparelhos signs out every device` | yes |
| C45 | `schema.int.test.ts` `schema: fairy_app owns nothing and cannot bypass RLS` | yes - `pg_tables` owned by `fairy_app` must be empty, which covers `appointments`, and `rolbypassrls`/`rolsuper` are both false |
| C46 | `appointment.int.test.ts` `names with control characters are stored without them`; `workplace.test.ts` `normaliseTypedName drops control characters and keeps tabs as spaces` | yes - asserts the stored `"Ana Souza"`, the `400` for control-only, the workplace name and one row stored; throwaway names (`\u0085\u0085`, `\u001f`, `\u007f`, 100 NULs + "Ana", 80 chars + NUL) all answered as the rule says |
| C47 | `appointment.spec.ts` `Salvar with missing fields sends nothing and says what is missing` | yes - zero-width-only name shows "Digite o nome do paciente." with nothing sent; `maxlength` 80 asserted (a throwaway paste of 85 characters sent 80 and saved) |
| C48 | `appointment.spec.ts` `a double tap on Salvar sends once` | yes - each sheet button is asserted disabled while held and the send count rises by one per double click |
| C49 | `appointment.spec.ts` `a double tap on Salvar sends once` | yes - with the send held, "Voltar e ajustar" and "Voltar ao formulário" are asserted disabled, which fails without `disabled={busy}`; a throwaway retry that failed again re-enabled both and the next save kept one `submissionId` |
| C50 | `appointment.int.test.ts` `a booking in progress does not hold up a sign-in` | no - the test takes the lock with its own copy of the SQL (`select 1 from tenants ... for no key update` on a holder connection) and never runs `AppointmentService.book`; it would still pass if the service went back to `for update` |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| Three e2e tests are pinned to the real date and will fail on 9-11 December 2026 | `tests/e2e/appointment.spec.ts:198-199` (C3), `:271-276` (C6), `:380-384` (C11) use `2026-12-10` and expect "Quinta, 10 de dezembro" / "Qui, 10/12"; a throwaway run with the browser clock at 2026-12-10 15:00 UTC showed the heading "Hoje" and no "Qui, 10/12" chip | derive the "other day" from `dayIn(8)` with the label computed, or pin the browser clock with `page.clock.setFixedTime` in those tests | `3a2beb2` - C3, C6, C11 pin the browser clock to 2026-12-02 |
| A patient name containing NUL answers 500, not 400, and the form then shows "Não conseguimos confirmar o salvamento" and invites endless retries | throwaway `POST /appointments` with `patientName: "Ana\u0000Souza"` -> `500 internal_error` (Postgres 22021); `src/shared/text.ts:8-11` removes only `\p{Cf}`, `src/shared/appointment.ts:48-51` accepts it; `src/client/features/appointment/api.ts:57` maps 5xx to not-confirmed | refuse (or strip) `\p{Cc}` control characters in the shared name schema so the body answers `400 validation_error`; add the example to C30 | `3a2beb2` - C46: control characters removed from typed names; only-control names answer 400 |
| The day-list loading assertion can pass on another screen's loader | `tests/e2e/appointment.spec.ts:223` `getByRole('status')` is page-wide; `signed-in.tsx` and `load-state.tsx` render the same "Carregando…" while the session and settings load | assert inside the day list (e.g. `page.locator('main.day').getByRole('status')`) after the header has rendered | `3a2beb2` - C4 asserts inside `main.day` |
| C1 does not hold "today in the tenant's zone" at the day list | `tests/e2e/appointment.spec.ts:146-173` uses the wall clock; the browser runs in UTC, so outside 21:00-24:00 São Paulo a day list using the browser's date would also pass (a throwaway run with the clock at 2026-12-03 01:30 UTC showed "Hoje" / "Quarta, 2 de dezembro" at HEAD, so the code holds) | pin the browser clock to 2026-12-03T01:30:00Z, the criterion's own example, and assert "Quarta, 2 de dezembro" and "Hoje" | `3a2beb2` - C1 pins the clock to 2026-12-03T01:30:00Z and asserts "Quarta, 2 de dezembro" and that the 3rd's appointment is absent |
| C35 does not prove the creation tie-break | `appointment.int.test.ts:337-347` inserts Ana before Carlos at the same date and start; `select ... order by local_date, local_start` (no `created_at`) on the same rows returns `Ana,Carlos,Beatriz` | insert the tied rows as the owner with `created_at` the reverse of insertion order (or of `id` order) and assert creation order | `3a2beb2` - C35 inserts Ana (older id) an hour after Carlos and expects Carlos first; fails without `created_at` |
| C16 proves the double-tap rule on "Salvar" only | `appointment.spec.ts:468-492`; the claim also names "Salvar mesmo assim" and "Tentar de novo" (throwaway double taps on each sent one request at HEAD) | add held-route double taps on "Salvar mesmo assim" and "Tentar de novo", asserting one request each | `3a2beb2` - C16/C48 double-tap "Salvar mesmo assim" and "Tentar de novo" under a held route |
| A name that is only format characters gets the generic refusal, not "Digite o nome do paciente." | `booking-page.tsx:197` checks `form.patientName.trim() === ''`; `"​"` passes it, the server normalises it to `""` and answers 400 (throwaway), so the form shows "Não foi possível salvar. Confira os campos." (AC 13: blank name -> the field message) | validate the client name with `normaliseTypedName(...) === ''` (and the 80 bound, which today also falls to the generic message) | `3a2beb2` - C47: the form checks `normaliseTypedName`, "Paciente" maxlength 80 |
| C37's proofs omit the ownership part of the claim | the claim says "is not owned by `fairy_app`"; only `schema.int.test.ts:77` `schema: fairy_app owns nothing and cannot bypass RLS` asserts it, and it is not a C37 proof | add that test's line as a C37 proof | `3a2beb2` - C45 adds `schema: fairy_app owns nothing and cannot bypass RLS` |
| "Voltar e ajustar" and "Voltar ao formulário" stay enabled while "Salvar mesmo assim" or "Tentar de novo" is in flight; using one shows the form with "Salvar" enabled during the save, a tap on it is silently dropped, and the form's edits are lost when the first send lands (AC 15) | `src/client/features/appointment/sheets.tsx` passes `busy` only to "Salvar mesmo assim" and "Tentar de novo"; `booking-page.tsx` `onBack` sets `{ name: 'editing' }` while `sending.current` is true, so `saving` is false. Throwaway at 541c9db (both widths): held "Salvar mesmo assim", "Voltar e ajustar" -> "Início" 16:00 -> "Salvar" was enabled, sent nothing; on release the day list opened with 14:30 stored | disable the sheets' back buttons while `busy` (or derive `saving` from the in-flight send, not the phase), and extend C48's test to assert them disabled | `bc5caed` - C49: both back buttons disabled while busy, asserted in C48's test at both widths |
| C50's test does not run the booking it names, so the service's lock mode is unproven | `appointment.int.test.ts` `a booking in progress does not hold up a sign-in` locks `tenants` from a holder with literal `for no key update`; `appointment.service.ts:111` is never reached. A throwaway at 4f24aa2 held a real `POST /appointments` inside its transaction (holder inserts the same `submissionId` uncommitted, so the API call takes the tenant lock and then waits on the unique index): `pg_locks` showed `RowShareLock` on `tenants`, and a session insert with `lock_timeout` 1 s succeeded, so the code holds; the same insert under the test's structure with `for update` failed `55P03`, which a service-level test would catch and C50's does not | drive the lock through the API as above (hold an uncommitted insert of the same `submissionId`, wait with `blockedOnLock`, then insert the session with `lock_timeout` 1 s and expect success; commit and expect `200`) | `9687f2a` - C50's test now books through `POST /appointments`, holding the booking's workplace row so the API waits inside its transaction with the tenant lock held; it fails with a lock timeout when the service uses `for update` |
