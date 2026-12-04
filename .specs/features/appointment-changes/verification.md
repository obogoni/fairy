# Appointment changes verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 2648570
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `changes-consulta.spec.ts` `a scheduled appointment offers its four changes` [phone] | yes - the four labels in order, below the phone card, Faltou disabled with its description |
| C2 | `changes-consulta.spec.ts` `a scheduled appointment offers its four changes` [desktop] | yes |
| C3 | `changes-editar.spec.ts` `Mover and Corrigir open the form filled with the stored values` [phone]; `format.test.ts` `editDay names another day by weekday, date and month` | yes - both controls, the URL, every stored value, `(11) 90000-0002`, "Ter, 1 dez" |
| C4 | `changes-editar.spec.ts` `Mover and Corrigir open the form filled with the stored values` [desktop] | yes - `inert` backdrop with the week, form centred within 2 px |
| C5 | `changes-editar.spec.ts` `the edit form keeps the booking form's field rules`; `changes.int.test.ts` `PATCH /appointments/:id refuses invalid bodies and writes nothing`; `appointment.test.ts` `updateAppointmentRequestSchema takes either every field or a status` | yes |
| C6 | `format.test.ts` `changeLine says what moved, and nothing when only the name or the length changed`; `changes-editar.spec.ts` `the form says what moves before it is saved` | yes - the drawn line exactly, name+length → none, place only → same day/time both sides, above the button |
| C7 | `changes-editar.spec.ts` `a saved change shows the appointment's screen and moves it in the agenda` [phone, desktop] | yes - new URL, new values, stored row, once in the week with the same id |
| C8 | `changes-editar.spec.ts` `an overlapping change warns and saves only when confirmed`; `changes.int.test.ts` `PATCH /appointments/:id warns of overlaps with others, cancelled ignored, missed counted, across midnight` | yes - all four examples, both buttons, typed value kept |
| C9 | `changes-editar.spec.ts` `a failed or unanswered save keeps the form and retries the same change` | yes - no sheet at 14 s, sheet at 15.5 s, three identical bodies |
| C10 | `changes-editar.spec.ts` `a session that ended keeps the typed change for the same dentist only` | yes - the other dentist's half is held by RLS (the appointment is 404 for them), so it would also pass with an unscoped draft; the claim as worded holds |
| C11 | `changes-editar.spec.ts` `the close button returns to the appointment and sends nothing` [phone, desktop] | yes |
| C12 | `changes-editar.spec.ts` `an archived place stays selectable for its own appointment only` | yes - order active then archived, selected, gone once another is chosen |
| C13 | `changes.int.test.ts` `the second of two saves to one appointment replaces every field` | yes - second body equals the opened values plus its own edits |
| C14 | `appointment.spec.ts` `a repeated submission shows Já salvo with the stored appointment` [phone, desktop] | yes - buttons in order, opens Editar for the stored id and values |
| C15 | `changes-cancelar.spec.ts` `Cancelar consulta cancels at once and says so where the appointment was` [phone, desktop] | yes - exact message text, Hoje for today, `/semana?de=` for another day, no dialog |
| C16 | `changes-cancelar.spec.ts` `the message leaves after 10 seconds or with the screen` [phone, desktop] | yes - paused clock at 9.9 s / 10.1 s, and another screen |
| C17 | `changes-cancelar.spec.ts` `a cancelled appointment leaves the agenda and frees its time`; `changes.int.test.ts` `POST /appointments ignores cancelled appointments and counts missed ones` | yes |
| C18 | `changes-cancelar.spec.ts` `Desfazer in the message brings the appointment back` [phone, desktop] | yes |
| C19 | `changes-cancelar.spec.ts` `restoring over a taken time warns, from the message and from Cancelados` | partly - "Salvar mesmo assim" is used only from Cancelados; from the message only "Manter cancelada" is exercised |
| C20 | `rules.test.ts` `cancelledLabel …`; `changes-cancelar.spec.ts` `Hoje links to Cancelados with today's count`; `agenda-desktop.spec.ts` `the header offers Cancelados and Agendar` [phone, desktop] | partly - agenda header order and phone count hold; the claim's "and on Ajustes" order is asserted by no test (`workplace.spec.ts` checks visibility only) |
| C21 | `changes-cancelar.spec.ts` `Cancelados lists the day's cancelled appointments in start order` [phone, desktop] | yes - cancelled out of start order, listed in start order, struck start, dot colours, both texts, other day excluded |
| C22 | `changes-cancelar.spec.ts` `the arrows on Cancelados step one day at a time` [phone, desktop] | yes - exact URLs anchored with `$` |
| C23 | `changes-cancelar.spec.ts` `the arrows on Cancelados step one day at a time` [phone] | yes |
| C24 | `changes-cancelar.spec.ts` `Cancelados loads with the tooth and fails without saying the day is empty` [phone, desktop] | yes - tooth, 500, nothing at 14 s, failure at 15.5 s, never the empty line |
| C25 | `changes-cancelar.spec.ts` `Desfazer in Cancelados brings the appointment back` [phone, desktop] | yes |
| C26 | `changes-cancelar.spec.ts` `a one-tap change that fails or gets no answer can be sent again` | no for the 15 s bound - at 14 s it checks only the URL; it passes with the save timeout at 8 s (probed). The 500 path, the five taps and the identical resends hold |
| C27 | `changes-cancelar.spec.ts` `a one-tap change after the session ended returns to its screen unsent` | yes |
| C28 | `rules.test.ts` `isPast is true from the start minute in the tenant's zone`; `changes-consulta.spec.ts` `Faltou waits for the start of the appointment` | no for "within 15 seconds" - the page loads at ~11:29:00 and the clock is resumed before the assertion, so it passes with the clock tick at 60 s (probed). `isPast` and the greyed state hold |
| C29 | `changes-consulta.spec.ts` `Faltou marks a past appointment and Desfazer falta takes it back` [phone, desktop] | yes - badge, card, bold disclaimer, Desfazer falta, hint, none of the four, stored `missed` |
| C30 | same e2e; `changes.int.test.ts` `PATCH /appointments/:id with a status applies only the allowed transitions` | yes - its time taken, no sheet, four controls back |
| C31 | `rules.test.ts` `statusOf counts a missed appointment as ended`, `hojeView never gives the card to a missed appointment`; `changes-consulta.spec.ts` `a missed appointment is tagged and never the card` [phone, desktop] | yes |
| C32 | `workplace.spec.ts` `Ajustes shows Locais with Arquivar, Agenda and Conta` [phone, desktop] | partly - "Arquivar" per row holds; "active only" has no archived place in this test and is held by C35's test instead |
| C33 | `archive-text.test.ts` `futureLine …`; `changes-arquivar.spec.ts` `Arquivar warns with the future appointments and archives only when confirmed` [phone, desktop] | yes - N = 4 (past and other place excluded), N = 1, bold line, both paragraphs, buttons, nothing archived |
| C34 | `changes-arquivar.spec.ts` `a place with nothing ahead still asks before archiving` | yes |
| C35 | `changes-arquivar.spec.ts` the two tests above | yes - Manter local leaves DB null and LOCAIS whole; archive removes it from LOCAIS, booking and edit chips |
| C36 | `changes-arquivar.spec.ts` `an archived place's appointments keep its name and colour and can still change` [phone, desktop] | partly - colour is asserted in Semana, the screen and Cancelados, not in Hoje (name only) |
| C37 | `changes-arquivar.spec.ts` `archiving the last place leads to Primeiro uso` | yes |
| C38 | `changes-arquivar.spec.ts` `a name taken only by an archived place is added with the next colour`; `archive.int.test.ts` `an archived place's name can be added again with the next position` | yes |
| C39 | `changes.int.test.ts` `GET /appointments answers the status and leaves cancelled out unless asked`; `appointment.test.ts` `appointmentsQuerySchema takes status=cancelled only` | yes |
| C40 | `changes.int.test.ts` `PATCH /appointments/:id replaces every field and keeps id, submission, status and creation` | yes |
| C41 | `changes.int.test.ts` `PATCH /appointments/:id warns of overlaps with others, …` | yes - collisions `[beatriz, marcos]` differ from creation order, so start order is held |
| C42 | `changes.int.test.ts` `PATCH /appointments/:id refuses a field change to a cancelled or missed appointment` | yes |
| C43 | `changes.int.test.ts` `an archived workplace is refused for a booking and for a move to it, and kept when already stored` | yes |
| C44 | `changes.int.test.ts` `PATCH /appointments/:id refuses a workplace the tenant does not have` | yes |
| C45 | `changes.int.test.ts` `PATCH /appointments/:id with a status applies only the allowed transitions` | yes |
| C46 | `changes.int.test.ts` `PATCH status missed waits for the start in the tenant's zone` | yes - all four examples |
| C47 | `changes.int.test.ts` `an unknown or another tenant's id is not found and changes nothing` | yes |
| C48 | `changes.int.test.ts` `POST /appointments ignores cancelled appointments and counts missed ones` and the overlap test | yes - missed at another workplace counted |
| C49 | `archive.int.test.ts` `GET /workplaces lists the active places, and every place with archived=include`; `workplace.int.test.ts` `GET /workplaces lists the tenant's workplaces in creation order with positions` | yes - position 3 with 2 archived |
| C50 | `archive.int.test.ts` `POST /workplaces/:id/archive counts the future appointments and archives only when confirmed` | yes - 13:59 → 1, 14:00 → 0, cancelled and other place excluded, idempotent with stamp unchanged (a missed one is always past, so its exclusion cannot be shown) |
| C51 | `archive.int.test.ts` `an archived place's name can be added again with the next position` | yes |
| C52 | `isolation.int.test.ts` `isolation: tenant A cannot change or archive tenant B's rows, cancelled and archived ones included` | yes |
| C53 | `changes.int.test.ts` `a change logs its id and field names, …`; `logging.int.test.ts` `logging: no patient canary from appointment changes reaches the logs` | yes |
| C54 | `schema.int.test.ts` the four `schema:` tests | yes |
| C55 | `changes.int.test.ts` `appointment change and archive routes need a session, answer no-store and refuse a form body` | yes |
| C56 | `changes-arquivar.spec.ts` `archiving the last place leads to Primeiro uso`, `an archived place's appointments keep its name and colour and can still change` | yes |
| C57 | `appointment-changes.test.ts` `the docs list the new problem types and mark the hidden controls ended by #9` | yes |
| C58 | `changes.int.test.ts` `a change waits for a booking holding the tenant lock and sees it` | yes |
| C59 | `changes-arquivar.spec.ts` `a failed archive says so and archives nothing` | added by the builder to close the archive-failure finding; not judged by the Verifier |
| C60 | `changes-cancelar.spec.ts` `a new cancel message starts without the last one's Desfazer` | added by the builder for the PR #36 review (F1); fails on the code before the fix; not judged by the Verifier |
| C61 | `changes-cancelar.spec.ts` `a one-tap change refused as it is says so and offers no retry` | added by the builder for the PR #36 review (F2, AD-025); fails with refusals mapped to the retry; not judged by the Verifier |
| C62 | `changes-editar.spec.ts` `a save refused as it is never offers a retry` | added by the builder for the PR #36 review (F2, AD-025); fails with refusals mapped to the retry; not judged by the Verifier |

## Own examples

Run at 2648570 as a throwaway integration file, then deleted; all passed:

- AC 46 on the other side of the zone: tenant in `America/Noronha` (ahead of São Paulo), start 10:00, now 09:30 São Paulo → `200`; now 08:59 São Paulo → `409 not_past`.
- AC 50 in `America/Rio_Branco`: now 13:59 São Paulo (11:59 there), at the place 12:30 / 11:30 / 11:59 → `futureAppointments: 1`; an empty place → `0`.
- AC 8 / 41 from the other side of midnight: a 23:00 + 120 min appointment collides with a move to 00:30 the next day and with a restore at 00:15; touching ends (01:00, and 22:30 + 30) do not.

Two mutation probes, reverted and rebuilt: the clock tick at 60 s keeps C28's e2e green; the save timeout at 8 s keeps C26's e2e green.

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| C28's test does not hold "usable within 15 seconds of the start minute" | `changes-consulta.spec.ts:39` loads at ~11:29:00, so a tick at any interval up to ~60 s lands before 11:30:15, and `page.clock.resume()` precedes `toBeEnabled()`; with `CLOCK_INTERVAL_MS = 60_000` the test passes | install the clock off the minute (e.g. 11:29:40), keep it paused, fast-forward to 11:30:15 and assert enabled without resuming | `dcddd06` - C28: starts at 11:29:40, stays paused; fails with `CLOCK_INTERVAL_MS = 60_000` |
| C26's test does not hold the 15-second bound for one-tap changes | `changes-cancelar.spec.ts:470` checks only the URL at 14 s; with `SAVE_TIMEOUT_MS = 8_000` the test passes (C9 catches it today only because both share the constant) | at 14 s assert the retry button is still disabled / no new failure state, as C9 does with its sheet | `dcddd06` - C26: retry disabled at 14 s; fails with `SAVE_TIMEOUT_MS = 8_000` |
| C19: "Salvar mesmo assim" restoring from the message is never exercised | `changes-cancelar.spec.ts:191-202` uses only "Manter cancelada" on the message's sheet; confirm is used only from Cancelados | confirm from the message once and assert stored `scheduled` and the message gone | `dcddd06` - C19: Marcos Pereira restored from the message over Paulo Mendes |
| C20 claims "Cancelados" before "+ Agendar" on Ajustes; no test asserts that order | C20's proofs are agenda routes only; `workplace.spec.ts` checks the link's visibility, not its position | add the x-order assertion on desktop Ajustes and name that test in C20 | `dcddd06` - C20: `the header offers Cancelados and Agendar` now checks the order on desktop Ajustes |
| C36: an archived place's colour in Hoje is not asserted | `changes-arquivar.spec.ts:178` checks only `toContainText('Odonto Centro')` in Hoje | assert the dot/stripe colour of Juliana's Hoje row is `COLOURS[1]` | `dcddd06` - C36: the Hoje row's dot is `COLOURS[1]` |
| An archive failure line exists with no criterion and no test | `locais-section.tsx` shows "Não foi possível arquivar. Tente de novo." on a non-401 error; no criterion or check names it | add it to the plan as a decided default and cover it with a 500 on `POST /workplaces/:id/archive` (line shown, nothing archived) | `dcddd06` - C59 `a failed archive says so and archives nothing`; plan Assumptions row |
