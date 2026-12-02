# Appointment verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 68a8901
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `appointment.spec.ts` `the day list shows today's appointments in start order` | partly - order, time ranges, names, workplace names and a dot colour are asserted; "today in the tenant's zone" is not: the browser clock is not pinned, so a day list using the browser's date would pass outside 21:00-24:00 in São Paulo (the zone rule itself is held by C2's unit) |
| C2 | `local-date.test.ts` `todayIn picks the calendar date in the tenant's zone` | yes |
| C3 | `appointment.spec.ts` `the arrows step one day and dia opens that day` | yes today - but `/?dia=2026-12-10` expecting the heading "Quinta, 10 de dezembro" fails when today is 9, 10 or 11 December 2026 |
| C4 | `appointment.spec.ts` `the day list says when it is loading, empty or could not load` | partly - empty and failed hold; `getByRole('status')` is not scoped to the day list, and `SignedIn` and `LoadState` show the same "Carregando…", so the loading assertion can pass before the day list renders |
| C5 | `appointment.spec.ts` `the header offers Agendar and never Cancelados` | yes |
| C6 | `appointment.spec.ts` `Agendar from a day opens the form on that day` | yes today - but the "Qui, 10/12" chip expectation fails when today is 9 or 10 December 2026 |
| C7 | `local-date.test.ts` `parseDay accepts only real calendar dates`; `appointment.spec.ts` `a dia that is not a real date shows today` | yes |
| C8 | `appointment.spec.ts` `Agendar opens Nova consulta with Paciente focused and empty` | yes |
| C9 | `appointment.spec.ts` `Duração offers five lengths with the tenant's default selected` | yes |
| C10 | `appointment.spec.ts` `Local preselects the last workplace saved in this tab, else the first` | yes |
| C11 | `appointment.spec.ts` `Outro dia picks any date and the chip shows it`; `format.test.ts` `dayLabel names yesterday, today, tomorrow and other dates` | yes today - but filling `2026-12-10` and expecting the chip "Qui, 10/12" fails when today is 9 or 10 December 2026 |
| C12 | `format.test.ts` `summaryLine shows day, time range and place` | yes |
| C13 | `appointment.spec.ts` `Salvar books and shows the day of the booking` | yes |
| C14 | `appointment.spec.ts` `Salvar with missing fields sends nothing and says what is missing` | yes |
| C15 | `appointment.test.ts` `normalisePhone keeps 10 or 11 digits with an area code`; `appointment.spec.ts` `a phone without area code is refused before sending` | yes |
| C16 | `appointment.spec.ts` `a double tap on Salvar sends once` | partly - proves one of the three buttons the claim names; "Salvar mesmo assim" and "Tentar de novo" are untested (a throwaway double tap on each sent once at HEAD) |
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
| C33 | `appointment.int.test.ts` `a submission racing itself creates one appointment` | yes |
| C34 | `appointment.int.test.ts` `POST /appointments warns of overlaps at any workplace and across midnight` | yes |
| C35 | `appointment.int.test.ts` `GET /appointments returns the tenant's range in date and start order` | partly - date, start, range and refusals hold; "then creation" does not: the two 08:30 rows are inserted in the order expected, and the same query without `created_at` returns that order too |
| C36 | `isolation.int.test.ts` `isolation: tenant A reads only its own appointments`; `isolation: tenant A cannot write tenant B's appointments or book at B's workplace` | yes |
| C37 | `schema.int.test.ts` `schema: every tenant table has RLS enabled and forced`; `schema: every policy reads the tenant through app_tenant_id`; `schema: fairy_app holds only the appointment grants it needs` | partly - "not owned by `fairy_app`" is asserted only by `schema: fairy_app owns nothing and cannot bypass RLS`, which no C37 proof names |
| C38 | `logging.int.test.ts` `logging: no patient canary from appointments reaches the logs` | yes |
| C39 | `appointment.int.test.ts` `appointment routes need a session and answer no-store` | yes |
| C40 | `appointment-slice.test.ts` `deploy smoke check expects appointments to need a session` | yes |
| C41 | `appointment.int.test.ts` `POST /appointments refuses a form body` | yes |
| C42 | `workplace.spec.ts` `Continuar saves the first workplace and opens the week`; `Agenda on Ajustes opens the week` | yes |
| C43 | `appointment.int.test.ts` `two different bookings at once: the second sees the first` | yes |
| C44 | `sessions.spec.ts` `Sair de todos os aparelhos signs out every device` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| Three e2e tests are pinned to the real date and will fail on 9-11 December 2026 | `tests/e2e/appointment.spec.ts:198-199` (C3), `:271-276` (C6), `:380-384` (C11) use `2026-12-10` and expect "Quinta, 10 de dezembro" / "Qui, 10/12"; a throwaway run with the browser clock at 2026-12-10 15:00 UTC showed the heading "Hoje" and no "Qui, 10/12" chip | derive the "other day" from `dayIn(8)` with the label computed, or pin the browser clock with `page.clock.setFixedTime` in those tests || `3a2beb2` - C3, C6, C11 pin the browser clock to 2026-12-02 |
| A patient name containing NUL answers 500, not 400, and the form then shows "Não conseguimos confirmar o salvamento" and invites endless retries | throwaway `POST /appointments` with `patientName: "Ana\u0000Souza"` -> `500 internal_error` (Postgres 22021); `src/shared/text.ts:8-11` removes only `\p{Cf}`, `src/shared/appointment.ts:48-51` accepts it; `src/client/features/appointment/api.ts:57` maps 5xx to not-confirmed | refuse (or strip) `\p{Cc}` control characters in the shared name schema so the body answers `400 validation_error`; add the example to C30 || `3a2beb2` - C46: control characters removed from typed names; only-control names answer 400 |
| The day-list loading assertion can pass on another screen's loader | `tests/e2e/appointment.spec.ts:223` `getByRole('status')` is page-wide; `signed-in.tsx` and `load-state.tsx` render the same "Carregando…" while the session and settings load | assert inside the day list (e.g. `page.locator('main.day').getByRole('status')`) after the header has rendered || `3a2beb2` - C4 asserts inside `main.day` |
| C1 does not hold "today in the tenant's zone" at the day list | `tests/e2e/appointment.spec.ts:146-173` uses the wall clock; the browser runs in UTC, so outside 21:00-24:00 São Paulo a day list using the browser's date would also pass (a throwaway run with the clock at 2026-12-03 01:30 UTC showed "Hoje" / "Quarta, 2 de dezembro" at HEAD, so the code holds) | pin the browser clock to 2026-12-03T01:30:00Z, the criterion's own example, and assert "Quarta, 2 de dezembro" and "Hoje" || `3a2beb2` - C1 pins the clock to 2026-12-03T01:30:00Z and asserts "Quarta, 2 de dezembro" and that the 3rd's appointment is absent |
| C35 does not prove the creation tie-break | `appointment.int.test.ts:337-347` inserts Ana before Carlos at the same date and start; `select ... order by local_date, local_start` (no `created_at`) on the same rows returns `Ana,Carlos,Beatriz` | insert the tied rows as the owner with `created_at` the reverse of insertion order (or of `id` order) and assert creation order || `3a2beb2` - C35 inserts Ana (older id) an hour after Carlos and expects Carlos first; fails without `created_at` |
| C16 proves the double-tap rule on "Salvar" only | `appointment.spec.ts:468-492`; the claim also names "Salvar mesmo assim" and "Tentar de novo" (throwaway double taps on each sent one request at HEAD) | add held-route double taps on "Salvar mesmo assim" and "Tentar de novo", asserting one request each || `3a2beb2` - C16/C48 double-tap "Salvar mesmo assim" and "Tentar de novo" under a held route |
| A name that is only format characters gets the generic refusal, not "Digite o nome do paciente." | `booking-page.tsx:197` checks `form.patientName.trim() === ''`; `"​"` passes it, the server normalises it to `""` and answers 400 (throwaway), so the form shows "Não foi possível salvar. Confira os campos." (AC 13: blank name -> the field message) | validate the client name with `normaliseTypedName(...) === ''` (and the 80 bound, which today also falls to the generic message) || `3a2beb2` - C47: the form checks `normaliseTypedName`, "Paciente" maxlength 80 |
| C37's proofs omit the ownership part of the claim | the claim says "is not owned by `fairy_app`"; only `schema.int.test.ts:77` `schema: fairy_app owns nothing and cannot bypass RLS` asserts it, and it is not a C37 proof | add that test's line as a C37 proof || `3a2beb2` - C45 adds `schema: fairy_app owns nothing and cannot bypass RLS` |
