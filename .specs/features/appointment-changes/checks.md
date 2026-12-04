# Appointment changes checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`; `pnpm build`
Run unit: `pnpm vitest run --project unit --reporter=verbose`
Run int: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
Run e2e: `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test --reporter=list`
Plan: `.specs/features/appointment-changes/plan.md`

62 checks in 6 slices · 3 one-way doors · 0 open, of which 0 block

Proofs run with Node 26 on `PATH` and Docker available. Every e2e test runs in the `phone` (Pixel 7) and `desktop` projects; a test that belongs to one width skips itself in the other, so its proof names that project only. The browser sits in `Asia/Tokyo`, the tenant in `America/Sao_Paulo` (L-025), and every dated e2e test pins the browser clock. Integration tests set the server's clock through the `CLOCK` provider.

## Checks

### S1 - Move and correct

**C1** - On the phone a scheduled appointment's screen matches `.specs/features/appointment-changes/captures/08-consulta.png` (`.specs/features/appointment-changes/captures/consulta.dc.html`): under the phone card "Mover para outro horário", "Corrigir nome, telefone ou duração", "Cancelar consulta" and "Faltou" (AC 1)
Proof: browser - at 390 × 844 with the agenda captures' Monday and the clock at 30 November 2026 10:20 in São Paulo, open Juliana Rocha from Hoje, save `captures/08-consulta.running.png`
Proof: run e2e | ✓ [phone] › e2e/changes-consulta.spec.ts › a scheduled appointment offers its four changes

**C2** - On the desktop the side panel of a scheduled appointment matches `.specs/features/appointment-changes/captures/26-desktop-consulta.png` (`.specs/features/appointment-changes/captures/desktop-consulta.dc.html`), with the same four controls (AC 2)
Proof: browser - at 1440 × 900 with the captures' week and the clock at 30 November 2026 10:20 in São Paulo, open Juliana Rocha from the week, save `captures/26-desktop-consulta.running.png`
Proof: run e2e | ✓ [desktop] › e2e/changes-consulta.spec.ts › a scheduled appointment offers its four changes

**C3** - "Mover para outro horário" and "Corrigir nome, telefone ou duração" each open `/consulta/<id>/editar?dia=<localDate>` as in `.specs/features/appointment-changes/captures/14-editar.png` (`.specs/features/appointment-changes/captures/editar.dc.html`): "Editar consulta", "×", every field filled with the stored values, the phone `11900000002` shown as `(11) 90000-0002`, the other day's chip as "Ter, 1 dez", and "Salvar alterações" (AC 3)
Proof: browser - at 390 × 844 with the captures' week and the clock at 30 November 2026 10:20, open Juliana Rocha, "Mover para outro horário", choose 1 December, save `captures/14-editar.running.png`
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › Mover and Corrigir open the form filled with the stored values
Proof: run unit | ✓ editDay names another day by weekday, date and month

**C4** - On the desktop either control shows the same form as a centred dialog over the agenda as in `.specs/features/appointment-changes/captures/28-desktop-editar.png` (`.specs/features/appointment-changes/captures/desktop-editar.dc.html`), with the agenda behind it inert (AC 4)
Proof: browser - at 1440 × 900 with the captures' week and the clock at 30 November 2026 10:20, open Juliana Rocha from the week, "Mover para outro horário", choose 1 December, save `captures/28-desktop-editar.running.png`
Proof: run e2e | ✓ [desktop] › e2e/changes-editar.spec.ts › Mover and Corrigir open the form filled with the stored values

**C5** - The edit form applies the booking form's field rules and messages: a name of only spaces → "Digite o nome do paciente." under "Paciente", nothing sent; phone `1234` → "Telefone com DDD, só números." under "Telefone", nothing sent; the server refuses a `PATCH` whose name, phone, start, length or workplace break the `POST` rules with `400 validation_error` and writes nothing (AC 5)
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › the edit form keeps the booking form's field rules
Proof: run int | ✓ PATCH /appointments/:id refuses invalid bodies and writes nothing
Proof: run unit | ✓ updateAppointmentRequestSchema takes either every field or a status

**C6** - While the chosen day, start or place differs from the stored one the form shows "Era <wd> <D>, <HH:MM> → agora <wd> <D>, <HH:MM> · <place>" above "Salvar alterações": 30 Nov 11:30 → 1 Dec 11:30 at Odonto Centro → "Era seg 30, 11:30 → agora ter 1, 11:30 · Odonto Centro"; only the name or the length changed → no line; only the place changed → the line with the same day and time on both sides (AC 6)
Proof: run unit | ✓ changeLine says what moved, and nothing when only the name or the length changed
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › the form says what moves before it is saved

**C7** - "Salvar alterações" answered `200` shows `/consulta/<id>?dia=<new localDate>` with the new values, and Hoje and Semana show the appointment once, at its new day and time, with the same id (AC 7)
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › a saved change shows the appointment's screen and moves it in the agenda
Proof: run e2e | ✓ [desktop] › e2e/changes-editar.spec.ts › a saved change shows the appointment's screen and moves it in the agenda

**C8** - A change intersecting a scheduled or missed appointment at any workplace saves nothing and shows "Esse horário já tem consulta" with the collisions, "Salvar mesmo assim" (saves) and "Voltar e ajustar" (back with what was typed): 30 minutes later over only its own old time → no sheet; onto a cancelled one → no sheet; onto a missed one → the sheet; 23:30 for 60 min against 00:00 the next day → the sheet (AC 8)
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › an overlapping change warns and saves only when confirmed
Proof: run int | ✓ PATCH /appointments/:id warns of overlaps with others, cancelled ignored, missed counted, across midnight

**C9** - A save answered with an error other than `409 overlap` or `401` (a `500`), or with no answer in 15 seconds, shows "Não conseguimos confirmar o salvamento" with "Tentar de novo" and "Voltar ao formulário", keeps what was typed, never shows the appointment changed, and "Tentar de novo" sends the same change again (AC 9)
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › a failed or unanswered save keeps the form and retries the same change
Note: since AD-025 a `4xx` other than `409 overlap` and `401` is refused, not retried (C61, C62); this check's `500` and no answer stand.

**C10** - A save after the session ended shows "Sua sessão terminou" with "Entrar com Google"; signing in as the same dentist brings the edit form of that appointment back with what was typed; another dentist signing in in that tab never sees it (AC 10)
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › a session that ended keeps the typed change for the same dentist only

**C11** - "×" returns to `/consulta/<id>?dia=<stored localDate>` with nothing sent (AC 11)
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › the close button returns to the appointment and sends nothing
Proof: run e2e | ✓ [desktop] › e2e/changes-editar.spec.ts › the close button returns to the appointment and sends nothing

**C12** - The "Local" chips are the active workplaces in creation order; when the appointment's place is archived its chip shows selected after them, and once another chip is chosen it no longer shows (AC 12)
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › an archived place stays selectable for its own appointment only

**C13** - Two saves to the same appointment one after the other: the second replaces every field of the first and both answer `200` (AC 13)
Proof: run int | ✓ the second of two saves to one appointment replaces every field

**C14** - "Essa consulta já estava salva" shows "Corrigir esta consulta" under "Ver na agenda" as in `.specs/features/appointment-changes/captures/11-ja-salvo.png` (`.specs/features/appointment-changes/captures/ja-salvo.dc.html`) and `.specs/features/appointment-changes/captures/30-desktop-ja-salvo.png` (`.specs/features/appointment-changes/captures/desktop-ja-salvo.dc.html`), and using it opens "Editar consulta" for that appointment (AC 14)
Proof: browser - at 390 × 844 and 1440 × 900 with the clock at 30 November 2026 10:20, book Fernanda Dias today at 14:30 with the first answer lost, send again, save `captures/11-ja-salvo.running.png` and `captures/30-desktop-ja-salvo.running.png`
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appointment
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appointment

### S2 - Cancel and undo

**C15** - "Cancelar consulta" cancels without asking and shows "Consulta de <name> cancelada. O horário ficou livre." with "Desfazer": on the phone at Hoje for an appointment dated today and at Semana on its week otherwise, as in `.specs/features/appointment-changes/captures/15-cancelada.png` (`.specs/features/appointment-changes/captures/cancelada.dc.html`); on the desktop with the panel closed over the agenda, as in `.specs/features/appointment-changes/captures/33-desktop-cancelada.png` (`.specs/features/appointment-changes/captures/desktop-cancelada.dc.html`) (AC 15)
Proof: browser - at 390 × 844 and 1440 × 900 with the captures' week, Rafael Gomes cancelled, and the clock at 30 November 2026 10:20, cancel Juliana Rocha, save `captures/15-cancelada.running.png` and `captures/33-desktop-cancelada.running.png`
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › Cancelar consulta cancels at once and says so where the appointment was
Proof: run e2e | ✓ [desktop] › e2e/changes-cancelar.spec.ts › Cancelar consulta cancels at once and says so where the appointment was

**C16** - The message disappears 10 seconds after it appears or when another screen opens: shown at 9.9 s, gone at 10.1 s (paused clock); opening Semana while it shows removes it (AC 16)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › the message leaves after 10 seconds or with the screen
Proof: run e2e | ✓ [desktop] › e2e/changes-cancelar.spec.ts › the message leaves after 10 seconds or with the screen

**C17** - A cancelled appointment is out of Hoje and Semana, and a booking or a change over its time gets no overlap sheet (AC 17)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › a cancelled appointment leaves the agenda and frees its time
Proof: run int | ✓ POST /appointments ignores cancelled appointments and counts missed ones

**C18** - "Desfazer" in the message schedules the appointment again, it shows in Hoje and Semana, and the message disappears (AC 18)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › Desfazer in the message brings the appointment back
Proof: run e2e | ✓ [desktop] › e2e/changes-cancelar.spec.ts › Desfazer in the message brings the appointment back

**C19** - When the restored time intersects a scheduled or missed appointment, "Desfazer" in the message and in Cancelados restores nothing and shows the overlap sheet with the collisions, "Salvar mesmo assim" (restores) and "Manter cancelada" (leaves it cancelled) (AC 19)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › restoring over a taken time warns, from the message and from Cancelados

**C20** - On the phone Hoje shows "Cancelados (<N>)" beside the title, N being today's cancelled appointments, and "Cancelados" when N is 0; on the desktop the header shows "Cancelados" before "+ Agendar", on the agenda and on Ajustes (AC 20)
Proof: run unit | ✓ cancelledLabel counts today's cancelled appointments and drops the count at zero
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › Hoje links to Cancelados with today's count
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › the header offers Cancelados and Agendar
Proof: run e2e | ✓ [phone] › e2e/agenda-desktop.spec.ts › the header offers Cancelados and Agendar

**C21** - "Cancelados" shows `/cancelados?dia=<today>` as in `.specs/features/appointment-changes/captures/16-cancelados.png` (`.specs/features/appointment-changes/captures/cancelados.dc.html`) on the phone with "‹ Hoje" back to `/`, and as the side panel of `.specs/features/appointment-changes/captures/34-desktop-cancelados.png` (`.specs/features/appointment-changes/captures/desktop-cancelados.dc.html`) on the desktop: the date line, "Cancelados", the intro text, that day's cancelled appointments in start order with the start struck through, the name, the place's dot and name and "Desfazer", then the overlap note (AC 21)
Proof: browser - at 390 × 844 and 1440 × 900 with the captures' week, Juliana Rocha and Rafael Gomes (16:30 today, Clínica Bela Vista) cancelled, the clock at 30 November 2026 10:20, use "Cancelados", save `captures/16-cancelados.running.png` and `captures/34-desktop-cancelados.running.png`
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › Cancelados lists the day's cancelled appointments in start order
Proof: run e2e | ✓ [desktop] › e2e/changes-cancelar.spec.ts › Cancelados lists the day's cancelled appointments in start order

**C22** - Cancelados shows "‹" and "›" beside its date line, each stepping one day and changing only `dia` in the address (AC 22)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › the arrows on Cancelados step one day at a time
Proof: run e2e | ✓ [desktop] › e2e/changes-cancelar.spec.ts › the arrows on Cancelados step one day at a time

**C23** - A day with no cancelled appointment shows "Nenhuma consulta cancelada neste dia." in place of the rows, with the date line, the arrows and both texts (AC 23)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › the arrows on Cancelados step one day at a time

**C24** - While Cancelados loads it shows the agenda's tooth loader; a read answering `500`, or with no answer in 15 seconds, shows the agenda's failure with "Tentar de novo", never "Nenhuma consulta cancelada neste dia." (AC 24)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › Cancelados loads with the tooth and fails without saying the day is empty
Proof: run e2e | ✓ [desktop] › e2e/changes-cancelar.spec.ts › Cancelados loads with the tooth and fails without saying the day is empty

**C25** - "Desfazer" in Cancelados removes the row and the appointment shows in Hoje and Semana (AC 25)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › Desfazer in Cancelados brings the appointment back
Proof: run e2e | ✓ [desktop] › e2e/changes-cancelar.spec.ts › Desfazer in Cancelados brings the appointment back

**C26** - Each one-tap change ("Cancelar consulta", "Desfazer" in the message and in Cancelados, "Faltou", "Desfazer falta") answered `500`, or with no answer in 15 seconds, leaves the screen as it was and shows "Não conseguimos confirmar. Confira a conexão e tente de novo." with "Tentar de novo", which sends the same change again (AC 26)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › a one-tap change that fails or gets no answer can be sent again
Note: since AD-025 a `4xx` other than `409 overlap` and `401` is refused, not retried (C61, C62); this check's `500` and no answer stand.

**C27** - A one-tap change answered `401` shows Entrar, and signing in as the same dentist returns to the screen it was made from with the change not sent (AC 27)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › a one-tap change after the session ended returns to its screen unsent

### S3 - Faltou

**C28** - Before the start "Faltou" shows greyed with "Disponível depois do horário da consulta" and does nothing; within 15 seconds of the start minute it becomes usable: start 11:30, 11:29:59 → greyed; 11:30:15 → usable (paused clock) (AC 28)
Proof: run unit | ✓ isPast is true from the start minute in the tenant's zone
Proof: run e2e | ✓ [phone] › e2e/changes-consulta.spec.ts › Faltou waits for the start of the appointment

**C29** - "Faltou" on a past scheduled appointment marks it missed and shows `.specs/features/appointment-changes/captures/17-faltou.png` (`.specs/features/appointment-changes/captures/faltou.dc.html`) on the phone and `.specs/features/appointment-changes/captures/35-desktop-faltou.png` (`.specs/features/appointment-changes/captures/desktop-faltou.dc.html`) on the desktop: the "Faltou" badge, the phone card, the disclaimer, "Desfazer falta", "Para mover ou cancelar, desfaça a falta primeiro.", and none of the four controls (AC 29)
Proof: browser - at 390 × 844 and 1440 × 900 with the captures' week, Ana Souza's phone `11900000004`, the clock at 30 November 2026 10:20, open Ana Souza, "Faltou", save `captures/17-faltou.running.png` and `captures/35-desktop-faltou.running.png`
Proof: run e2e | ✓ [phone] › e2e/changes-consulta.spec.ts › Faltou marks a past appointment and Desfazer falta takes it back
Proof: run e2e | ✓ [desktop] › e2e/changes-consulta.spec.ts › Faltou marks a past appointment and Desfazer falta takes it back

**C30** - "Desfazer falta" schedules the appointment again and the screen shows the four controls of C1, with no overlap sheet even when its time is taken (AC 30)
Proof: run e2e | ✓ [phone] › e2e/changes-consulta.spec.ts › Faltou marks a past appointment and Desfazer falta takes it back
Proof: run int | ✓ PATCH /appointments/:id with a status applies only the allowed transitions

**C31** - A missed appointment's row in Hoje and Semana carries a "Faltou" tag, and Hoje counts it as ended: 10:00–11:00 marked missed at 10:20 → the card goes to the next one; with none after → "Sem mais consultas hoje." (AC 31)
Proof: run unit | ✓ statusOf counts a missed appointment as ended
Proof: run unit | ✓ hojeView never gives the card to a missed appointment
Proof: run e2e | ✓ [phone] › e2e/changes-consulta.spec.ts › a missed appointment is tagged and never the card
Proof: run e2e | ✓ [desktop] › e2e/changes-consulta.spec.ts › a missed appointment is tagged and never the card

### S4 - Archive a workplace

**C32** - Ajustes shows "Arquivar" on each LOCAIS row as in `.specs/features/appointment-changes/captures/18-ajustes.png` (`.specs/features/appointment-changes/captures/ajustes.dc.html`) and `.specs/features/appointment-changes/captures/36-desktop-ajustes.png` (`.specs/features/appointment-changes/captures/desktop-ajustes.dc.html`), and LOCAIS lists the active workplaces only (AC 32)
Proof: browser - at 390 × 844 and 1440 × 900 with the three workplaces, open Ajustes, save `captures/18-ajustes.running.png` and `captures/36-desktop-ajustes.running.png`
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Ajustes shows Locais with Arquivar, Agenda and Conta
Proof: run e2e | ✓ [desktop] › e2e/workplace.spec.ts › Ajustes shows Locais with Arquivar, Agenda and Conta

**C33** - "Arquivar" on a place with future appointments shows, without archiving, the sheet of `.specs/features/appointment-changes/captures/19-arquivar.png` (`.specs/features/appointment-changes/captures/arquivar.dc.html`) on the phone and the dialog of `.specs/features/appointment-changes/captures/37-desktop-arquivar.png` (`.specs/features/appointment-changes/captures/desktop-arquivar.dc.html`) on the desktop: "Arquivar <name>?", "Há <N> consultas futuras nesse local." in bold then its sentence, the second paragraph, "Arquivar mesmo assim" and "Manter local"; N = 1 → "Há 1 consulta futura nesse local." (AC 33)
Proof: browser - at 390 × 844 and 1440 × 900 with four future appointments at Odonto Centro, use its "Arquivar", save `captures/19-arquivar.running.png` and `captures/37-desktop-arquivar.running.png`
Proof: run unit | ✓ futureLine counts one future appointment in the singular and more in the plural
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › Arquivar warns with the future appointments and archives only when confirmed
Proof: run e2e | ✓ [desktop] › e2e/changes-arquivar.spec.ts › Arquivar warns with the future appointments and archives only when confirmed

**C34** - "Arquivar" on a place with no future appointment shows the same sheet without the "Há …" paragraph and with "Arquivar" in place of "Arquivar mesmo assim" (AC 34)
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › a place with nothing ahead still asks before archiving

**C35** - "Manter local" closes the sheet with nothing changed; "Arquivar mesmo assim" and "Arquivar" remove the place from LOCAIS and from the booking and edit forms' "Local" chips (AC 35)
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › Arquivar warns with the future appointments and archives only when confirmed
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › a place with nothing ahead still asks before archiving

**C36** - An archived place's appointments keep its full name and colour in Hoje, Semana, the appointment screen and Cancelados, and can still be moved within it, corrected, cancelled, restored and marked "Faltou" (AC 36)
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › an archived place's appointments keep its name and colour and can still change
Proof: run e2e | ✓ [desktop] › e2e/changes-arquivar.spec.ts › an archived place's appointments keep its name and colour and can still change

**C37** - Archiving the last active workplace shows Primeiro uso, and the agenda, "+ Agendar" and Ajustes show Primeiro uso until a workplace is added (AC 37)
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › archiving the last place leads to Primeiro uso

**C38** - Adding a name equal to an archived place's adds a new place with the next colour, counted over every place, and the archived place's appointments keep the old colour (AC 38)
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › a name taken only by an archived place is added with the next colour
Proof: run int | ✓ an archived place's name can be added again with the next position

### S5 - The API's rules and isolation

**C39** - `GET /appointments?from&to` answers each appointment with `status` and leaves cancelled ones out; with `status=cancelled` only cancelled ones; `status=missed`, `status=scheduled` or `status=` → `400 validation_error` (AC 39)
Proof: run int | ✓ GET /appointments answers the status and leaves cancelled out unless asked
Proof: run unit | ✓ appointmentsQuerySchema takes status=cancelled only

**C40** - An accepted `PATCH /appointments/{id}` with fields replaces every field, keeps the id, `submission_id`, `status` and `created_at`, and answers `200` with the appointment (AC 40)
Proof: run int | ✓ PATCH /appointments/:id replaces every field and keeps id, submission, status and creation

**C41** - A field change intersecting a scheduled or missed appointment other than itself, at any workplace, with `overlapConfirmed: false` answers `409 overlap` with `collisions` in start order and writes nothing; confirmed, it saves (AC 41)
Proof: run int | ✓ PATCH /appointments/:id warns of overlaps with others, cancelled ignored, missed counted, across midnight

**C42** - A field change to a cancelled or a missed appointment answers `409 not_scheduled` and writes nothing (AC 42)
Proof: run int | ✓ PATCH /appointments/:id refuses a field change to a cancelled or missed appointment

**C43** - A field change naming an archived workplace other than the stored one, and `POST /appointments` naming an archived workplace, answer `409 workplace_archived` and write nothing; keeping the stored archived workplace is accepted (AC 43)
Proof: run int | ✓ an archived workplace is refused for a booking and for a move to it, and kept when already stored

**C44** - A `PATCH` naming a workplace id the tenant does not have answers `400 validation_error` with `workplaceId` `not_found` (AC 44)
Proof: run int | ✓ PATCH /appointments/:id refuses a workplace the tenant does not have

**C45** - `PATCH` with `status` applies scheduled → cancelled, cancelled → scheduled (`409 overlap` when its time is taken and not confirmed), scheduled → missed, missed → scheduled, each `200` with the appointment; cancelled → missed and missed → cancelled → `409 invalid_transition`; to its own status → `200` unchanged (AC 45)
Proof: run int | ✓ PATCH /appointments/:id with a status applies only the allowed transitions

**C46** - `status: "missed"` on an appointment that is not past answers `409 not_past` and writes nothing: start 10:00, now 09:59 → `409`; now 10:00 → `200`; yesterday 23:30 at 00:10 → `200`; tenant in `America/Manaus` at 10:30 São Paulo time with start 10:00 → `409` (AC 46)
Proof: run int | ✓ PATCH status missed waits for the start in the tenant's zone

**C47** - An unknown id, a non-UUID id, or another tenant's id answers `404 not_found` on `PATCH /appointments/{id}` and `POST /workplaces/{id}/archive`, and the other tenant's row is unchanged (AC 47)
Proof: run int | ✓ an unknown or another tenant's id is not found and changes nothing

**C48** - `POST /appointments` and every overlap check ignore cancelled appointments and count missed ones (AC 48)
Proof: run int | ✓ POST /appointments ignores cancelled appointments and counts missed ones
Proof: run int | ✓ PATCH /appointments/:id warns of overlaps with others, cancelled ignored, missed counted, across midnight

**C49** - `GET /workplaces` answers the active workplaces in creation order with `position` counted over every workplace and `archivedAt` null; with `archived=include` every workplace, archived ones with their `archivedAt`; `archived=only` → `400 validation_error` (AC 49)
Proof: run int | ✓ GET /workplaces lists the active places, and every place with archived=include
Proof: run int | ✓ GET /workplaces lists the tenant's workplaces in creation order with positions

**C50** - `POST /workplaces/{id}/archive` with `confirmed: false` answers `409 archive_unconfirmed` with `futureAppointments` and writes nothing; `confirmed: true` sets `archivedAt` and answers `200`; on an archived place `200` unchanged: now 13:59 with one at 14:00 today → counted; now 14:00 → not; a cancelled or missed one → not; one at another place → not (AC 50)
Proof: run int | ✓ POST /workplaces/:id/archive counts the future appointments and archives only when confirmed

**C51** - `POST /workplaces` answers `409 workplace_name_taken` for a name equal to an active place's (ignoring case and spaces) and `201` for one equal only to an archived place's (AC 51)
Proof: run int | ✓ an archived place's name can be added again with the next position

**C52** - As `fairy_app` with tenant A set, Postgres neither returns nor updates tenant B's appointments and workplaces with the filter left out: `update` of status and fields on both tables, the `status = 'cancelled'` read and the read of archived workplaces (AC 52)
Proof: run int | ✓ isolation: tenant A cannot change or archive tenant B's rows, cancelled and archived ones included

**C53** - The server logs `appointment.changed` with `appointmentId` and the changed field names, `appointment.status` with `appointmentId`, `from` and `to`, and `workplace.archived` with `workplaceId`, and a canary patient name, phone and workplace name sent through those routes never reaches the logs (AC 53)
Proof: run int | ✓ a change logs its id and field names, a status its old and new, an archive its id
Proof: run int | ✓ logging: no patient canary from appointment changes reaches the logs

### S6 - Added while deriving

**C54** - Migration `0005_appointment_changes.sql` is the literal of doors 1 to 3: `status` defaults to `scheduled` and takes only the three values, `fairy_app` may update only the seven appointment columns and `workplaces.archived_at`, never delete, and the name index `workplaces_tenant_name` is partial on `archived_at is null` (Landing, doors 1-3)
Proof: run int | ✓ schema: fairy_app holds only the appointment grants it needs
Proof: run int | ✓ schema: fairy_app holds only the workplace and settings grants it needs
Proof: run int | ✓ schema: appointment status defaults to scheduled and takes three values
Proof: run int | ✓ schema: workplace names are unique among active places only

**C55** - The routes added need a session (`401`), answer `Cache-Control: no-store`, and refuse a form body with `400 bad_request` (Surface, Who)
Proof: run int | ✓ appointment change and archive routes need a session, answer no-store and refuse a form body

**C56** - The screens that read workplaces count only active ones as "has a workplace": the agenda, "+ Agendar" and Ajustes go to Primeiro uso with none active, and the agenda still names an archived place (Changes underneath, agenda; AC 36 and 37)
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › archiving the last place leads to Primeiro uso
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › an archived place's appointments keep its name and colour and can still change

**C57** - `docs/conventions/framework.md` lists `not_past`, `not_scheduled`, `invalid_transition`, `workplace_archived` and `archive_unconfirmed`; `.design/first-version.md` marks Appointment changes "built in #9"; `.specs/STATE.md` marks AD-007, AD-010 and AD-013 `ended by #9` (Changes underneath, docs and hidden controls)
Proof: run unit | ✓ the docs list the new problem types and mark the hidden controls ended by #9

**C58** - A change made while a booking holds the tenant's lock waits for it and sees it: the booking at the same time commits first and the change answers `409 overlap` with it (Shape, path hop 2: under the tenant-row lock)
Proof: run int | ✓ a change waits for a booking holding the tenant lock and sees it

**C59** - An archive answered `500` shows "Não foi possível arquivar. Tente de novo." and archives nothing: the first "Arquivar" on Ajustes, with no sheet; "Arquivar mesmo assim" in the sheet, which stays open (Verifier finding, plan Assumptions)
Proof: run e2e | ✓ [phone] › e2e/changes-arquivar.spec.ts › a failed archive says so and archives nothing

**C60** - A new cancel message never carries the last one's "Desfazer" state: after "Manter cancelada" on Juliana Rocha's restore, cancelling Marcos Pereira in the app shows his message with no overlap sheet, and its "Desfazer" restores Marcos, never Juliana (PR #36 review F1)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › a new cancel message starts without the last one's Desfazer

**C61** - A one-tap change answered with a `4xx` other than `409 overlap` and `401` shows "Esta consulta já tinha mudado. Confira como ela está agora." with no "Tentar de novo", sends nothing more, and the screen shows the appointment as it is now ("Cancelar consulta" on one marked "Faltou" elsewhere shows its "Faltou" badge); in the cancel message it still goes after 10 seconds (AC 26, AD-025)
Proof: run e2e | ✓ [phone] › e2e/changes-cancelar.spec.ts › a one-tap change refused as it is says so and offers no retry

**C62** - A save of the edit form answered with a `4xx` other than `409 overlap` and `401` never shows "Não conseguimos confirmar o salvamento": an appointment cancelled elsewhere returns to its screen unchanged; a place archived meanwhile keeps the form with "Não foi possível salvar. Confira os campos.", offers only the active places, and changes nothing (AC 9, AD-025)
Proof: run e2e | ✓ [phone] › e2e/changes-editar.spec.ts › a save refused as it is never offers a retry

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `PATCH /appointments/{id}` statuses (9) | 200 C40 C45 · 400 C5 C44 · 404 C47 · 409 overlap C41 C45 · 409 not_past C46 · 409 not_scheduled C42 · 409 invalid_transition C45 · 409 workplace_archived C43 · 401 C55 | - |
| `GET /appointments` statuses (3) | 200 C39 · 400 C39 · 401 C55 | - |
| `GET /workplaces` statuses (3) | 200 C49 · 400 C49 · 401 C55 | - |
| `POST /workplaces/{id}/archive` statuses (5) | 200 C50 · 400 C55 · 404 C47 · 409 archive_unconfirmed C50 · 401 C55 | - |
| `POST /appointments` statuses changed by this feature, `400` unchanged (5) | 201 C48 · 200 C14 · 409 overlap C48 · 409 workplace_archived C43 · 401 C55 | - |
| `POST /workplaces` statuses after door 3 (2) | 201 for an archived name C51 · 409 for an active name C51 | - |
| Landing doors (3) | status column C54 C40 · archived_at column C54 C50 · partial name index C54 C51 | - |
| status transitions (8) | scheduled→cancelled C45 · cancelled→scheduled C45 C18 · cancelled→scheduled overlap C45 C19 · scheduled→missed C45 C29 · missed→scheduled C45 C30 · cancelled→missed C45 · missed→cancelled C45 · same status C45 | - |
| past rule, AC 46 (4 examples) | 09:59 C46 · 10:00 C46 · yesterday 23:30 at 00:10 C46 · Manaus C46 | - |
| future count, AC 50 (4 examples) | 13:59 counted C50 · 14:00 not C50 · cancelled/missed not C50 · other place not C50 | - |
| overlap rule on a change, AC 8 (4 examples) | own old time C8 C41 · cancelled C8 C48 · missed C8 C48 · across midnight C8 C41 | - |
| change line, AC 6 (3 examples) | day moved C6 · name only C6 · place only C6 | - |
| Faltou timing, AC 28 (2 examples) | 11:29:59 C28 · 11:30:15 C28 | - |
| message lifetime, AC 16 (3) | 9.9 s C16 · 10.1 s C16 · another screen C16 | - |
| one-tap changes, AC 26 (5) | "Cancelar consulta" C26 · "Desfazer" message C26 · "Desfazer" Cancelados C26 · "Faltou" C26 · "Desfazer falta" C26 | - |
| failure causes of a save or one-tap change (3) | 500 C9 C26 · no answer 15 s C9 C26 · 4xx refusal C61 C62 | - |
| client routes (2) | `/consulta/<id>/editar?dia=` C3 · `/cancelados?dia=` C21 C22 | - |
| archive sheet, AC 33-34 (3 examples) | N = 4 C33 · N = 1 C33 · N = 0 C34 | - |
| source controls: `08-consulta.png`, new to this feature; back link, "Ligar" and "WhatsApp" are agenda C25 C26 (4) | "Mover para outro horário" C3 · "Corrigir nome, telefone ou duração" C3 · "Cancelar consulta" C15 · "Faltou" C28 C29 | - |
| source controls: `26-desktop-consulta.png`, new to this feature; the rest are agenda C33 (4) | "Mover…" C3 C4 · "Corrigir…" C4 · "Cancelar consulta" C15 · "Faltou" C29 | - |
| source controls: `14-editar.png` and `28-desktop-editar.png` (11) | "×" C11 · Paciente C5 · Telefone C5 · Hoje chip C7 · Amanhã chip C7 · other-day chip C3 · Início C7 · Duração C7 · Local chips C12 · "Salvar alterações" C7 · (desktop backdrop inert) C4 | - |
| source controls: `11-ja-salvo.png` and `30-desktop-ja-salvo.png` (2) | "Ver na agenda" existing (agenda C40) · "Corrigir esta consulta" C14 | - |
| source controls: `15-cancelada.png`, new to this feature; the rest of Hoje is agenda C1-C14 (2) | "Desfazer" C18 · "Cancelados (2)" C20 C21 | - |
| source controls: `33-desktop-cancelada.png` (2 new) | "Desfazer" C18 · header "Cancelados" C20 C21 | - |
| source controls: `16-cancelados.png` and `34-desktop-cancelados.png` (4) | "‹ Hoje" C21 · row "Desfazer" C25 · "‹" and "›" (AD-022) C22 · desktop close C21 | - |
| source controls: `17-faltou.png` and `35-desktop-faltou.png`, new to this feature; the phone card is agenda C25 (1) | "Desfazer falta" C30 | - |
| source controls: `18-ajustes.png` and `36-desktop-ajustes.png`, new or changed by this feature; the rest are the workplace checks (3) | "Arquivar" per row C33 C34 · header "Cancelados" C20 · "Adicionar" C38 | - |
| source controls: `19-arquivar.png` and `37-desktop-arquivar.png` (2) | "Arquivar mesmo assim" C33 C35 · "Manter local" C35 | - |
| widths (2) | 390 C1 C3 C15 C21 C29 C32 C33 · 1440 C2 C4 C15 C21 C29 C32 C33 | - |
| startup config: the server clock (2 assemblies) | `main.ts` through `AppModule.register` with the system clock C46 (e2e) · test harness `createTestApp` with a set clock C46 C50 | - |
| hidden-control decisions ended (3) | AD-007 C32 C57 · AD-010 C14 C20 C57 · AD-013 C1 C20 C57 | - |
| readers of the omissions (5) | agenda-hoje no "Cancelados" C20 · agenda-desktop header C20 · agenda-consulta actions C1 · workplace LOCAIS C32 · appointment Já salvo C14 | - |

## Swept

- validation: C5 (the edit form and `PATCH` body), C39 (`status` query), C49 (`archived` query), C44, C47 (non-UUID id); archive body is C55's form-body refusal plus `confirmed` typed by the shared schema
- failure modes: C9, C26 (500 and no answer), C61, C62 (a 4xx refusal is never retried, AD-025), C60 (a cancel message's undo state ends with it), C24 (Cancelados read), C19 (restore refused by overlap); nothing written on any refusal C41-C46, C50
- idempotency: C45 (a status already set answers `200` unchanged, so a resend of a one-tap change is safe), C50 (archiving an archived place answers `200` unchanged), C13 (a resent field change replaces with the same values)
- authorization: C47 (another tenant's id is `404`), C52 (RLS on `update` and the new reads), C55 (session, form body); throttling n/a - mutations behind a session, as `POST /appointments`
- concurrency: C58 (a change under the tenant lock sees a booking in flight), C13 (last save wins)
- data lifecycle: nothing is ever deleted (C54: no `delete` grant); a change comes back unchanged after save and reopen C7; archived places keep their appointments' names C36; the edit draft stays in the tab only and only for its dentist C10
- dependency failure: existing - `ProblemFilter` maps an unreachable database to `503`, which the client treats as C9's failure
- state transitions: C45 (8 transitions), C28-C31 (Faltou), C18, C19, C25 (restore), C50 and C37 (archive)
- observability: C53

## Handoff

- **Settled mid-build:** after the PR #36 review, the user said "Fix all comments and resolve them" (2026-12-04): a `4xx` refusal of a change is not retried (AD-025, plan AC 9 and AC 26, C61, C62); the stale undo state of the cancel message is C60
- **Dispatched:** round 1 at `2648570` - Verifier (fresh sub-agent) returned, screens sub-agent (fresh sub-agent) returned; round 2 at `4c649ed` - screens sub-agent (resumed) returned
- **After screens round 2:** the PR #36 fixes (`85bb5f8`, `0094213`) changed client code after round 2 judged `b0cf7d0`, and there is no third round, so the screens verdict goes to the user. Retaken at `0094213` in the same window, data and clock, 10 of the 16 pictures are pixel-identical to the judged ones: 08, 14, 15, 16, 26, 28, 30, 33, 34, 35 (the moved stylesheets, the shared form shell and the cancel message all draw in them). 11, 17, 18, 19, 36 and 37 were not retaken: their setup script was not kept. The moved CSS is the old rules unchanged, and no other selector touches them.
- **Boundary:** none closed
- **Abandoned:** none
- **Walked:** built app on :3100 against the mock issuer (`scripts/e2e-server.mjs`), Chromium with `--lang=pt-BR` and `LANG=pt_BR.UTF-8` (the time field takes its 24-hour format from the browser's language), locale `pt-BR`, zone `Asia/Tokyo` with the tenant in São Paulo, at 390 × 844 and 1440 × 900, scale 2, the browser clock at 30 November 2026 10:20 for the agenda states. The agenda captures' Monday booked through the API (Ana Souza 08:30, Carlos Lima 10:00, Juliana Rocha 11:30, Marcos Pereira 14:00, Beatriz Alves 15:30). Juliana Rocha from Hoje (phone) or the week (desktop) → `08-consulta`, `26-desktop-consulta`; "Mover para outro horário", "Amanhã" → `14-editar`, `28-desktop-editar` (the capture's chip reads "Ter, 1 dez" over a 30 November agenda, where 1 December is "Amanhã": the capture's sample is inconsistent, and the e2e test of C3 proves the "Ter, 1 dez" chip with the clock at 28 November); "+ Agendar", Fernanda Dias at 14:30, the first answer dropped, "Tentar de novo" → `11-ja-salvo`, `30-desktop-ja-salvo`; with Rafael Gomes (16:30, Clínica Bela Vista) cancelled, "Cancelar consulta" on Juliana → `15-cancelada`, `33-desktop-cancelada`; with Juliana and Rafael cancelled, "Cancelados" from Hoje (phone) or the header (desktop) → `16-cancelados`, `34-desktop-cancelados`; Ana Souza with phone `11900000004`, "Faltou" → `17-faltou`, `35-desktop-faltou`; a new dentist with the three workplaces, Ajustes → `18-ajustes`, `36-desktop-ajustes`; four appointments ahead at Odonto Centro, its "Arquivar" → `19-arquivar`, `37-desktop-arquivar`. The first round, in an English browser, drew "11:30 AM"; retaken in pt-BR. After screens round 1 the six desktop pictures with the agenda in view (26, 28, 30, 33, 34, 35) were retaken at `dcddd06` with the rest of the captures' week booked as well (Paulo Mendes and Renata Costa on 1 December, Tiago Nunes and Lúcia Freitas on 3, Rafael Gomes, Sônia Prado and Igor Matos on 4, Clara Ribeiro on 5, Helena Duarte on 6): with only Monday booked the week drew six wider columns. For 30, Fernanda Dias's first send is stored under the draft's submission id before "Salvar", since with the full week her 14:30 overlaps Marcos Pereira. How the user reaches each state: the controls named above, on the appointment screen, Hoje, the header and Ajustes.
