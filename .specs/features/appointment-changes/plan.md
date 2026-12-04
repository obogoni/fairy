# Appointment changes

**Approved**: 2026-12-04 - user: "plan approved. Go ahead"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

Once an appointment is in Fairy, nothing about it can change. When a patient asks for another time, a name was mistyped, a patient cancels or does not show up, the dentist cannot record any of it: the appointment screen shows only the place, the patient, the time and the phone (AD-013), the API has no update (`grant select, insert on appointments`), and a workplace the dentist stops going to stays offered in every booking form forever (AD-007). So the paper notebook stays the source of truth for every change, and the design says real data cannot start until this exists: "Real data waits for all five, because the notebook cannot be dropped before appointments can be changed."

Evidence: issue #9 and the design's [Appointment changes](../../../.design/first-version.md#appointment-changes) section, with D2, D4, D5, D7, D8 and D10. Nothing has been measured; the app has no real users yet.

When this ships, the dentist opens an appointment and moves it, corrects it, cancels it or marks "Faltou", each with the same overlap warning booking has, and each undoable: a cancellation from its message or later from "Cancelados", a "Faltou" with "Desfazer falta". A workplace she no longer uses is archived from Ajustes and leaves the forms, while its appointments keep its name. Nothing is ever deleted (D8).

## Shape

This reuses `AppointmentController` and `AppointmentService` (the overlap query, the tenant-row lock, the `409 overlap` problem), the booking form's fields, rules and sheets (`OverlapSheet`, `NotConfirmedSheet`, `SessionEndedSheet`, the tab draft), the agenda's pages and read hooks, `WorkplaceController`/`WorkplaceService`, `LocaisSection` and `TenantDb.withTenant`; it adds one migration and no new module on the server. The rules that change an outcome run where the repo's tests reach them: the status transitions, "past", the future count, the overlap set (cancelled excluded, the appointment itself excluded) and the archived-workplace refusals in `AppointmentService` and `WorkplaceService`, against real Postgres in integration tests with an injectable clock; "missed counts as ended" and the "Faltou" tag in `AgendaRules`, in Vitest unit tests; the screens in Playwright at both widths with the browser clock pinned and the browser zone different from the tenant's (L-025).

1. the appointment screen, "Editar consulta", "Cancelados" and Ajustes' "Arquivar" -> `AgendaPage` (exists), `BookingPage` (exists), `AjustesPage` (exists) - each gesture becomes one request; the edit form keeps a draft in the tab like the booking form
2. `PATCH /appointments/{id}` -> `AppointmentController` (exists) -> `AppointmentService` (exists) - under the tenant-row lock: finds the row (404 when RLS hides it), decides the transition or field change, checks the workplace, runs the overlap query unless confirmed, updates the row (door 1) and answers it
3. `GET /appointments?from&to[&status=cancelled]` -> `AppointmentService` (exists) - adds `status` to each row and filters cancelled in or out
4. `POST /workplaces/{id}/archive` -> `WorkplaceController` (exists) -> `WorkplaceService` (exists) - counts future appointments at that place; unconfirmed answers the count, confirmed sets `archived_at` (door 2)
5. `GET /workplaces[?archived=include]`, `POST /workplaces` -> `WorkplaceService` (exists) - active places by default, every place with `archivedAt` when asked; a name is unique among active places only (door 3)
6. out: the agenda reads workplaces with `archived=include` so an archived place keeps its name and colour on its appointments; the booking and edit forms, Ajustes and the first-use check use the active list; `AgendaRules` (exists) treats a missed appointment as ended and tags it

```mermaid
sequenceDiagram
    participant B as AgendaPage / BookingPage / AjustesPage
    participant A as AppointmentController / AppointmentService
    participant W as WorkplaceController / WorkplaceService
    participant T as TenantDb.withTenant (Postgres, RLS)
    participant R as AgendaRules
    B->>A: 2. PATCH /appointments/{id} (fields or status, overlapConfirmed)
    A->>T: 2. lock tenant row, read row, check workplace, overlap query
    alt overlap and not confirmed
        A-->>B: 2. 409 overlap, collisions, nothing written
    else refused
        A-->>B: 2. 409 not_past / not_scheduled / invalid_transition / workplace_archived, 404
    else
        A->>T: 2. update appointments (door 1)
        A-->>B: 2. 200 appointment
    end
    B->>A: 3. GET /appointments?from&to[&status=cancelled]
    A-->>B: 3. 200 appointments with status
    B->>W: 4. POST /workplaces/{id}/archive {confirmed}
    W->>T: 4. count future, or set archived_at (door 2)
    W-->>B: 4. 409 archive_unconfirmed {futureAppointments} or 200 workplace
    B->>W: 5. GET /workplaces[?archived=include]
    W-->>B: 5. 200 workplaces
    B->>R: 6. rows + now: missed = ended, "Faltou" tag
    R-->>B: 6. card, Depois, Mais cedo
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | An appointment gains `status`: `scheduled`, `cancelled` or `missed`. "Occupies time" now means scheduled or missed: `collisions` (booking and changes) ignores cancelled. A workplace is **active** while `archived_at` is null; "the tenant's workplaces" in forms and in the first-use check now means the active ones. A colour position still counts every workplace, archived included. |
| API | `GET /appointments` omits cancelled unless `status=cancelled`; `GET /workplaces` omits archived unless `archived=include`; `POST /appointments` refuses an archived place. New problem types: `not_past`, `not_scheduled`, `invalid_transition`, `workplace_archived`, `archive_unconfirmed`. |
| stored data | Existing appointments become `scheduled` through the column default; existing workplaces are active (null). No backfill. The unique name index becomes partial with the same name. |
| agenda | `AgendaRules` counts a missed appointment as ended (never the card, folded into "Mais cedo" once earlier) and the rows show a "Faltou" tag (AD-023). The agenda's workplace read moves to `archived=include`; `noWorkplace` counts active places. A cancelled appointment opened by its address shows the existing "Consulta não encontrada.". |
| hidden controls | AD-007 ("Arquivar"), AD-010 ("Corrigir esta consulta", desktop "Cancelados") and AD-013 (Hoje's "Cancelados", the four controls of the appointment screen) end: their "until #9" condition is met. Their status in `.specs/STATE.md` becomes `ended by #9`. |
| readers | The existing e2e and integration tests that assert those omissions (Agenda criteria 1, 24, 28; Appointment criterion 4; Workplace's LOCAIS rows) are updated to the drawn screens. |
| docs | `framework.md` lists the new problem types; `data-access.md` nothing; the design's Appointment changes status becomes "built in #9"; `.specs/STATE.md` holds AD-022 to AD-024. |

```mermaid
erDiagram
    tenants ||--o{ workplaces : owns
    tenants ||--o{ appointments : owns
    workplaces ||--o{ appointments : "takes place at"
```

New: `appointments.status` (door 1) and `workplaces.archived_at` (door 2); no new entity or relation. One-way constraints: status in three values, default `scheduled` (door 1); name unique per tenant among active workplaces (door 3).

```mermaid
stateDiagram-v2
    [*] --> Scheduled : book
    Scheduled --> Scheduled : move or correct (overlap warns)
    Scheduled --> Cancelled : Cancelar consulta
    Cancelled --> Scheduled : Desfazer (overlap warns)
    Scheduled --> Missed : Faltou, only once its start has passed
    Missed --> Scheduled : Desfazer falta
```

```mermaid
stateDiagram-v2
    [*] --> Active : Adicionar / Primeiro uso
    Active --> Archived : Arquivar (always asks, AD-024)
    Archived --> [*] : never back; the same name can be added as a new place
```

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `PATCH /appointments/{id}` | either `{ patientName, patientPhone, workplaceId, localDate, localStart, durationMinutes, overlapConfirmed }` (every field, the rules of `POST`) or `{ status, overlapConfirmed }` with `status` one of `scheduled`, `cancelled`, `missed` | `{ appointment }` with `status`; `409 overlap` with `collisions` | `200`, `400 validation_error`, `404 not_found`, `409 overlap`, `409 not_past`, `409 not_scheduled`, `409 invalid_transition`, `409 workplace_archived`; `401` without a session | the signed-in dentist, on their own appointments; another tenant's id is `404` |
| `GET /appointments` | `from`, `to`, optional `status=cancelled` | `{ appointments }`, each with `status` | `200`, `400 validation_error`; `401` without a session | the signed-in dentist |
| `GET /workplaces` | optional `archived=include` | `{ workplaces }`, each with `archivedAt` (`null` when active) | `200`, `400 validation_error`; `401` without a session | the signed-in dentist |
| `POST /workplaces/{id}/archive` | `{ confirmed: boolean }` | `{ workplace }`; `409 archive_unconfirmed` with `futureAppointments` | `200`, `400 validation_error`, `404 not_found`, `409 archive_unconfirmed`; `401` without a session | the signed-in dentist, on their own workplaces; another tenant's id is `404` |
| `POST /appointments` | unchanged | unchanged, plus `status` | `201`, `200`, `400 validation_error`, `409 overlap`, adds `409 workplace_archived`; `401` without a session | the signed-in dentist |

Client routes added: `/consulta/<id>/editar?dia=AAAA-MM-DD` (Editar consulta) and `/cancelados?dia=AAAA-MM-DD` (Cancelados). Neither reuses an API path, and neither carries patient data (D4).

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Appointment status | migration `0005_appointment_changes.sql`: `alter table appointments add column status text not null default 'scheduled' constraint appointments_status check (status in ('scheduled', 'cancelled', 'missed'));` `grant update (status, workplace_id, patient_name, patient_phone, local_date, local_start, duration_minutes) on appointments to fairy_app;` (never `delete`, D8); the JSON field is `status` with the same three strings | `cancelled_at` and `missed_at` timestamps: two nullable columns can both be set, and the design names one status with no history; a history table: the design says "same appointment, no history"; a column-level `update` on every column: `tenant_id`, `submission_id`, `id` and `created_at` must never change |
| 2. Archived workplaces | same migration: `alter table workplaces add column archived_at timestamptz;` `grant update (archived_at) on workplaces to fairy_app;` (never `delete`); null means active; set once with `clock_timestamp()` and never cleared | a boolean `archived`: loses when it happened, and the design names `archived_at`; deleting the workplace: its appointments reference it (D8 keeps them) |
| 3. Name unique among active places (AD-008) | same migration: `drop index workplaces_tenant_name; create unique index workplaces_tenant_name on workplaces (tenant_id, lower(name collate pg_unicode_fast)) where archived_at is null;` - the same name, so the version still serving during the blue-green switch keeps mapping the violation to `409 workplace_name_taken` | keeping the full index: an archived place could never be added again by name, which the design's "add it again by name" needs; a new index name: the running version would answer a duplicate with `500` until the switch |

- The migration only adds or loosens (a defaulted column, a nullable column, a partial index replacing a full one), so it is safe with the previous version still serving (ADR 0005)
- The new problem types and query parameters are consumed only by Fairy's own client, deployed with the server; changing them is a refactor
- Nothing else in this change is hard to reverse

## Criteria

"Now" and "today" are the clock time and date in the tenant's `timeZone`. An appointment starts at `localDate` + `localStart`. It is **past** once now is at or after its start (the design's "Past"). A **future appointment** of a workplace is a `scheduled` one there whose start is after now. An **active** workplace has no `archivedAt`. "Phone" is a window under 768 px wide and "desktop" one of 768 px or more; the captures are 390 × 844 and 1440 × 900. A sample name in a capture is not data to copy; labels and sentences are copied character for character.

### S1: Move and correct (P1)

The dentist opens an appointment and changes its time, place, name, phone or length, and it is the same appointment afterwards.

**Acceptance Criteria**

1. WHEN the dentist opens a scheduled appointment on the phone THEN the system SHALL show its screen as in `.specs/features/appointment-changes/captures/08-consulta.png` (`.specs/features/appointment-changes/captures/consulta.dc.html`), now with "Mover para outro horário", "Corrigir nome, telefone ou duração", "Cancelar consulta" and "Faltou" under the phone card (AD-013 ends)
2. WHEN the dentist opens a scheduled appointment on the desktop THEN the system SHALL show the side panel as in `.specs/features/appointment-changes/captures/26-desktop-consulta.png` (`.specs/features/appointment-changes/captures/desktop-consulta.dc.html`), with the same four controls
3. WHEN the dentist uses "Mover para outro horário" or "Corrigir nome, telefone ou duração" on the phone THEN the system SHALL open `/consulta/<id>/editar?dia=<localDate>` as in `.specs/features/appointment-changes/captures/14-editar.png` (`.specs/features/appointment-changes/captures/editar.dc.html`): the title "Editar consulta", "×", and "Paciente", "Telefone (opcional)", "Dia", "Início", "Duração" and "Local" filled with the appointment's stored values (the phone shown as `(11) 90000-0002`), and "Salvar alterações"
4. WHEN the dentist uses either control on the desktop THEN the system SHALL show the same form as a centred dialog over the agenda as in `.specs/features/appointment-changes/captures/28-desktop-editar.png` (`.specs/features/appointment-changes/captures/desktop-editar.dc.html`)
5. The edit form SHALL apply the booking form's field rules and messages unchanged: a patient name of 1 to 80 characters after normalising, an optional Brazilian phone (AD-011), a start `HH:MM`, a length of 30, 45, 60, 90 or 120 minutes, and one place
   - a name of only spaces → the "Paciente" field's own message, nothing sent; phone `1234` → the "Telefone" field's own message, nothing sent
6. WHILE the chosen day, start or place differs from the stored one THEN the form SHALL show above "Salvar alterações" the line "Era <wd> <D>, <HH:MM> → agora <wd> <D>, <HH:MM> · <place name>", as drawn ("Era seg 30, 11:30 → agora ter 1, 11:30 · Odonto Centro"); WHILE none of the three differs, it SHALL show no such line
   - only the name changed → no line; only the place changed → the line, with the same day and time on both sides
7. WHEN "Salvar alterações" is answered `200` THEN the system SHALL show the appointment's screen at `/consulta/<id>?dia=<new localDate>` with the new values, and Hoje and Semana SHALL show it once, at its new day and time, with the same id
8. IF the change intersects a scheduled or missed appointment at any workplace THEN the system SHALL save nothing and show the overlap sheet of booking ("Esse horário já tem consulta", the collisions, "Salvar mesmo assim", "Voltar e ajustar"); "Salvar mesmo assim" SHALL save it; "Voltar e ajustar" SHALL return to the form with what was typed
   - moved 30 minutes later, overlapping only its own old time → no sheet; onto the time of a cancelled appointment → no sheet; onto the time of a missed one → the sheet; 23:30 for 60 minutes against 00:00 the next day → the sheet
9. IF a save is answered with a `5xx`, fails to connect, or gets no answer in 15 seconds, THEN the system SHALL show the "Não conseguimos confirmar o salvamento" sheet with "Tentar de novo" and "Voltar ao formulário", keep what was typed, and never show the appointment as changed; "Tentar de novo" SHALL send the same change again; IF it is answered with any other `4xx` but `409 overlap` and `401` THEN the system SHALL read the appointments and places again, return to the appointment's screen when it is no longer scheduled, and otherwise keep the form with "Não foi possível salvar. Confira os campos.", never offering "Tentar de novo" (AD-025)
10. IF the session ended before the save THEN the system SHALL show the "Sua sessão terminou" sheet with "Entrar com Google"; after signing in as the same dentist the edit form of that appointment SHALL return with what was typed; another dentist signing in in that tab SHALL never see it
11. WHEN the dentist uses "×" THEN the system SHALL return to the appointment's screen with nothing sent
12. The "Local" chips SHALL be the active workplaces in creation order; WHERE the appointment's place is archived, its chip SHALL show selected after them, and once another chip is chosen the archived chip SHALL no longer show
13. WHEN two devices save changes to the same appointment one after the other THEN the second save SHALL replace every field of the first (last save wins), with no conflict shown
14. WHEN a resent booking shows "Essa consulta já estava salva" THEN the sheet SHALL show "Corrigir esta consulta" under "Ver na agenda" as in `.specs/features/appointment-changes/captures/11-ja-salvo.png` (`.specs/features/appointment-changes/captures/ja-salvo.dc.html`) and `.specs/features/appointment-changes/captures/30-desktop-ja-salvo.png` (`.specs/features/appointment-changes/captures/desktop-ja-salvo.dc.html`), and using it SHALL open "Editar consulta" for that appointment (AD-010 ends)

### S2: Cancel and undo (P1)

A cancellation frees the time at once and can be taken back from its message, or later from "Cancelados".

**Acceptance Criteria**

15. WHEN the dentist uses "Cancelar consulta" THEN the system SHALL cancel the appointment without asking and show the message "Consulta de <patient name> cancelada. O horário ficou livre." with "Desfazer": on the phone at Hoje when the appointment is dated today and at Semana on its week otherwise, as in `.specs/features/appointment-changes/captures/15-cancelada.png` (`.specs/features/appointment-changes/captures/cancelada.dc.html`); on the desktop with the panel closed over the agenda, as in `.specs/features/appointment-changes/captures/33-desktop-cancelada.png` (`.specs/features/appointment-changes/captures/desktop-cancelada.dc.html`)
16. The message SHALL disappear 10 seconds after it appears, or as soon as the dentist opens another screen, whichever comes first
   - still shown at 9.9 s; gone at 10.1 s (paused clock, L-026)
17. WHILE an appointment is cancelled the system SHALL leave it out of Hoje, Semana and the overlap check: a booking or a change over its time gets no overlap sheet
18. WHEN the dentist uses "Desfazer" in the message THEN the appointment SHALL be scheduled again and show in Hoje and Semana, and the message SHALL disappear
19. IF the time of the appointment being restored intersects a scheduled or missed appointment THEN "Desfazer" (in the message or in Cancelados) SHALL restore nothing and show the overlap sheet with the collisions, "Salvar mesmo assim" and "Manter cancelada"; "Salvar mesmo assim" SHALL restore it; "Manter cancelada" SHALL leave it cancelled
20. On the phone, Hoje SHALL show the link "Cancelados (<N>)" beside the title, where N is the number of today's cancelled appointments, and "Cancelados" with no count when N is 0; on the desktop the header SHALL show "Cancelados" before "+ Agendar", as in captures 15 and 33 (AD-010 and AD-013 end)
21. WHEN the dentist uses "Cancelados" THEN the system SHALL show `/cancelados?dia=<today>` as in `.specs/features/appointment-changes/captures/16-cancelados.png` (`.specs/features/appointment-changes/captures/cancelados.dc.html`) on the phone, with "‹ Hoje" back to Hoje, and as the side panel of `.specs/features/appointment-changes/captures/34-desktop-cancelados.png` (`.specs/features/appointment-changes/captures/desktop-cancelados.dc.html`) on the desktop: the date line, the title "Cancelados", "Consultas canceladas liberam o horário e saem da agenda. Nada é apagado: você pode desfazer.", each cancelled appointment of that day in start order with its start struck through, the patient name, the place's dot and full name and "Desfazer", then "Se o horário já foi ocupado, desfazer mostra o aviso de sobreposição antes de devolver a consulta."
22. The Cancelados screen SHALL show "‹" and "›" beside its date line, each stepping one day and changing only the `dia` in the address (AD-022)
23. WHILE the shown day has no cancelled appointment THEN Cancelados SHALL show "Nenhuma consulta cancelada neste dia." in place of the rows, and keep the date line, the arrows and both texts
24. WHILE Cancelados is loading THEN it SHALL show the agenda's tooth loader; IF its read fails or gets no answer in 15 seconds THEN it SHALL show the agenda's failure screen with "Tentar de novo", never "Nenhuma consulta cancelada neste dia."
25. WHEN "Desfazer" in Cancelados restores an appointment THEN its row SHALL leave the list and the appointment SHALL show in Hoje and Semana
26. IF a one-tap change ("Cancelar consulta", either "Desfazer", "Faltou", "Desfazer falta") is answered with a `5xx`, fails to connect, or gets no answer in 15 seconds, THEN the screen SHALL stay as it was and show "Não conseguimos confirmar. Confira a conexão e tente de novo." with "Tentar de novo", which sends the same change again; IF it is answered with any other `4xx` but `409 overlap` and `401` THEN the system SHALL show "Esta consulta já tinha mudado. Confira como ela está agora." with no "Tentar de novo" and read the appointments again (AD-025)
27. IF a one-tap change is answered `401` THEN the system SHALL show Entrar, and after signing in as the same dentist return to the screen the change was made from, with that change not sent

### S3: Faltou (P1)

The dentist marks a past appointment as a no-show, and the agenda says it is only a marker.

**Acceptance Criteria**

28. WHILE now is before an appointment's start THEN "Faltou" SHALL show greyed with "Disponível depois do horário da consulta" and do nothing when used; within 15 seconds of the start minute it SHALL become usable
   - start 10:00: at 09:59:59 greyed; at 10:00:15 usable (paused clock)
29. WHEN the dentist uses "Faltou" on a past scheduled appointment THEN the system SHALL mark it missed and show its screen as in `.specs/features/appointment-changes/captures/17-faltou.png` (`.specs/features/appointment-changes/captures/faltou.dc.html`) on the phone and `.specs/features/appointment-changes/captures/35-desktop-faltou.png` (`.specs/features/appointment-changes/captures/desktop-faltou.dc.html`) on the desktop: the "Faltou" badge, the phone card with "Ligar" and "WhatsApp", "**Isto é só um marcador na agenda.** Não substitui a anotação da falta no prontuário da paciente.", "Desfazer falta" and "Para mover ou cancelar, desfaça a falta primeiro.", and none of "Mover para outro horário", "Corrigir nome, telefone ou duração", "Cancelar consulta" and "Faltou"
30. WHEN the dentist uses "Desfazer falta" THEN the appointment SHALL be scheduled again and its screen SHALL show the four controls of criterion 1, with no overlap sheet
31. WHILE an appointment is missed THEN its row in Hoje and Semana SHALL carry a "Faltou" tag, and Hoje SHALL count it as ended: it never takes the purple card and folds into "Mais cedo" with the ended ones (AD-023)
   - 10:00–11:00 marked missed at 10:20 → the card goes to the next one, or to "Sem mais consultas hoje." when none follows (AD-017)

### S4: Archive a workplace (P1)

A place the dentist no longer works at leaves the forms; its appointments keep its name.

**Acceptance Criteria**

32. WHEN the dentist opens Ajustes THEN each LOCAIS row SHALL show "Arquivar" as in `.specs/features/appointment-changes/captures/18-ajustes.png` (`.specs/features/appointment-changes/captures/ajustes.dc.html`) and `.specs/features/appointment-changes/captures/36-desktop-ajustes.png` (`.specs/features/appointment-changes/captures/desktop-ajustes.dc.html`), and LOCAIS SHALL list the active workplaces only (AD-007 ends)
33. WHEN the dentist uses "Arquivar" on a place with future appointments THEN the system SHALL show, without archiving, the sheet of `.specs/features/appointment-changes/captures/19-arquivar.png` (`.specs/features/appointment-changes/captures/arquivar.dc.html`) on the phone and the dialog of `.specs/features/appointment-changes/captures/37-desktop-arquivar.png` (`.specs/features/appointment-changes/captures/desktop-arquivar.dc.html`) on the desktop: "Arquivar <name>?", "**Há <N> consultas futuras nesse local.** Elas continuam na agenda, com o nome do local.", "Depois de arquivado, o local não aparece para novas consultas nem para mover consultas. Para voltar a usar, adicione de novo pelo nome.", "Arquivar mesmo assim" and "Manter local"
   - N = 1 → "**Há 1 consulta futura nesse local.**"
34. WHEN the dentist uses "Arquivar" on a place with no future appointment THEN the system SHALL show the same sheet without the "Há …" paragraph, with "Arquivar" in place of "Arquivar mesmo assim" (AD-024)
35. WHEN the dentist uses "Manter local" THEN the sheet SHALL close with nothing changed; WHEN the dentist uses "Arquivar mesmo assim" or "Arquivar" THEN the place SHALL leave LOCAIS and the booking and edit forms' "Local" chips
36. WHILE a place is archived THEN its appointments SHALL keep its full name and colour in Hoje, Semana, the appointment screen and Cancelados, and can still be moved within it, corrected, cancelled, restored and marked "Faltou"
37. WHEN the dentist archives the last active workplace THEN the system SHALL show Primeiro uso, and opening the agenda, "+ Agendar" or Ajustes SHALL show Primeiro uso until a workplace is added
38. WHEN the dentist adds a name equal to an archived place's name THEN the system SHALL add it as a new place with the next colour (counted over every place, archived included), and the archived place's appointments SHALL keep the old colour

### S5: The API's rules and isolation (P1)

What the server accepts, refuses and lets each tenant see.

**Acceptance Criteria**

39. The `GET /appointments?from&to` endpoint SHALL answer each appointment with `status` and SHALL omit cancelled ones; with `status=cancelled` it SHALL answer only cancelled ones; any other `status` value SHALL answer `400 validation_error`
40. WHEN a `PATCH /appointments/{id}` with fields is accepted THEN the system SHALL replace every field, keep the id, `submissionId`, `status` and creation, and answer `200` with the appointment
41. IF a field change intersects a scheduled or missed appointment other than itself, at any workplace, and `overlapConfirmed` is false THEN `PATCH` SHALL answer `409 overlap` with `collisions` in start order and write nothing
42. IF a field change targets a cancelled or missed appointment THEN `PATCH` SHALL answer `409 not_scheduled` and write nothing
43. IF a field change names an archived workplace other than the stored one, or `POST /appointments` names an archived workplace, THEN it SHALL answer `409 workplace_archived` and write nothing; keeping the stored archived workplace SHALL be accepted
44. IF a `PATCH` names a workplace id the tenant does not have THEN it SHALL answer `400 validation_error` with `workplaceId` `not_found`, as `POST` does
45. `PATCH` with `status` SHALL apply only these transitions and answer `200` with the appointment: scheduled → cancelled; cancelled → scheduled, or `409 overlap` when its time intersects a scheduled or missed one and `overlapConfirmed` is false; scheduled → missed; missed → scheduled
   - cancelled → missed and missed → cancelled → `409 invalid_transition`; to the status it already has → `200`, unchanged
46. IF `status: "missed"` targets an appointment that is not past THEN `PATCH` SHALL answer `409 not_past` and write nothing
   - start 10:00, now 09:59 → `409 not_past`; now 10:00 → `200`; dated yesterday 23:30, now 00:10 → `200`; tenant zone `America/Manaus` at 10:30 São Paulo time with start 10:00 → `409 not_past`
47. IF the id is unknown or belongs to another tenant THEN `PATCH /appointments/{id}` and `POST /workplaces/{id}/archive` SHALL answer `404 not_found` and the other tenant's row SHALL be unchanged
48. The `POST /appointments` endpoint and every overlap check SHALL ignore cancelled appointments and count missed ones
49. The `GET /workplaces` endpoint SHALL answer the active workplaces in creation order with `position` counted over every workplace, archived included, and `archivedAt` null; with `archived=include` it SHALL answer every workplace, archived ones with their `archivedAt`
50. The `POST /workplaces/{id}/archive` endpoint with `confirmed: false` SHALL answer `409 archive_unconfirmed` with `futureAppointments`, the count of that place's future appointments, and write nothing; with `confirmed: true` it SHALL set `archivedAt` and answer `200` with the workplace; on an archived place it SHALL answer `200` unchanged
   - now 13:59, scheduled today at 14:00 → counted; now 14:00 → not counted; a cancelled or missed one → not counted; one at another place → not counted
51. The `POST /workplaces` endpoint SHALL answer `409 workplace_name_taken` for a name equal to an active place's, compared as AD-008 says, and `201` for a name equal only to an archived place's
52. WHILE a query runs for tenant A THEN Postgres SHALL neither return nor update tenant B's appointments and workplaces, even with the filter left out of the query: the RLS proof covers `update` on both tables, `status=cancelled` and `archived=include`
53. The server SHALL log `appointment.changed` with the appointment id and the changed field names, `appointment.status` with the id and the old and new status, and `workplace.archived` with the workplace id, and never a patient name, a phone or a workplace name (D4)

## Out of scope

| Excluded | Why |
| --- | --- |
| A history of changes | the design: "same appointment, no history" |
| Un-archiving a workplace | the design: "Returning to an archived workplace. Default: add it again by name." |
| Renaming a workplace | not in the design or the captures; archive and add again |
| Cancelled appointments in Semana, or a range view of them | Cancelados shows one day (AD-022) |
| A conflict check between two devices | the design: last save wins; there is one writer |
| Deleting an appointment | never (D8) |
| An undo message for "Faltou" or archiving | not drawn; "Desfazer falta" is on the screen, and archiving asks first (AD-024) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Where Cancelados can reach | one day at a time, "‹" and "›" (AD-022) | user chose "Today, ‹ › to step days (Recommended)" | y |
| How a missed appointment shows in lists | "Faltou" tag, counts as ended (AD-023) | user chose "Tag on its row (Recommended)" | y |
| Archiving the only active workplace | allowed; Primeiro uso follows | user chose "Allow, then Primeiro uso" | y |
| Editing an appointment whose place is archived | the archived place stays selectable for it only | user chose "Keeps its place (Recommended)" | y |
| Where a saved edit lands | the appointment's own screen | user chose "The appointment's screen (Recommended)" | y |
| Whether cancelling asks first | no; undo in the message | user chose "At once, undo in message (Recommended)" | y |
| How long the cancel message stays | 10 seconds, or until another screen opens | user chose "10 seconds (Recommended)" | y |
| Archiving with no future appointment | still asks (AD-024) | user chose "Still ask (Recommended)" | y |
| "Mover" and "Corrigir" | both open the same "Editar consulta" form | the screens README: "move and correct: the same form" | n |
| Where cancelling lands | Hoje when dated today, else Semana on its week; the desktop stays on the agenda | captures 15 and 33; the same rule as a saved booking (AD-016) | n |
| The overlap sheet's second button when restoring | "Manter cancelada" | "Voltar e ajustar" has no form to go back to | n |
| The failure line of a one-tap change | "Não conseguimos confirmar. Confira a conexão e tente de novo." with "Tentar de novo" | not drawn; a resend is safe because a status already set answers unchanged | n |
| A one-tap change when the session ended | Entrar, then back to the same screen, nothing sent | not drawn; there is nothing typed to keep | n |
| The empty Cancelados day | "Nenhuma consulta cancelada neste dia." | not drawn; never confused with a failed load | n |
| The archive sheet's primary label with no future appointment | "Arquivar" | "Arquivar mesmo assim" answers a warning that is not there | n |
| The singular count | "Há 1 consulta futura nesse local." | Portuguese agreement | n |
| A cancelled appointment opened by its address | the existing "Consulta não encontrada." | the read omits cancelled ones; Cancelados is where they are | n |
| A one-tap change refused with a `4xx` | "Esta consulta já tinha mudado. Confira como ela está agora.", no retry; in the cancel message it goes after 10 seconds again | not drawn; added after the PR #36 review (AD-025) | n |
| An archive that fails | "Não foi possível arquivar. Tente de novo." on Ajustes, or in the sheet when the confirmed archive fails; nothing archived | not drawn; added after verification, as LOCAIS's "Não foi possível salvar. Tente de novo." | n |

**Open questions:** none - all resolved or logged above.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| Cancelados with one date line and no way to another day (16, 34) | "‹" and "›" beside the date line | y - AD-022 |
| The missed appointment's row unchanged in the week (35) | a "Faltou" tag on its row; never the Agora/Próxima card | y - AD-023 |
| The design: archiving "warns first if future ones exist" | it always asks; with none, the sheet has no count line | y - AD-024 |

## Sources

- Issue #9 and the design's [Appointment changes](../../../.design/first-version.md#appointment-changes) section - binding - behaviour, contract paths, data and defaults
- [Agenda screens](../../../docs/design/agenda-screens/README.md) - binding - desktop layout: forms and warnings as a centred dialog, the appointment, "faltou" and "cancelados" as a side panel
- ![Consulta](captures/08-consulta.png) - binding - the appointment screen with its four controls, phone
- ![Consulta desktop](captures/26-desktop-consulta.png) - binding - the same as a side panel
- ![Já salvo](captures/11-ja-salvo.png) - binding - "Corrigir esta consulta", phone
- ![Já salvo desktop](captures/30-desktop-ja-salvo.png) - binding - the same, desktop
- ![Editar](captures/14-editar.png) - binding - Editar consulta with the "Era … → agora …" line, phone
- ![Editar desktop](captures/28-desktop-editar.png) - binding - the same as a dialog
- ![Cancelada](captures/15-cancelada.png) - binding - the cancel message with "Desfazer" and "Cancelados (2)", phone
- ![Cancelada desktop](captures/33-desktop-cancelada.png) - binding - the same, desktop, with "Cancelados" in the header
- ![Cancelados](captures/16-cancelados.png) - binding - one day's cancelled appointments, phone
- ![Cancelados desktop](captures/34-desktop-cancelados.png) - binding - the same as a side panel
- ![Faltou](captures/17-faltou.png) - binding - a missed appointment with its disclaimer, phone
- ![Faltou desktop](captures/35-desktop-faltou.png) - binding - the same as a side panel
- ![Ajustes](captures/18-ajustes.png) - binding - LOCAIS with "Arquivar", phone
- ![Ajustes desktop](captures/36-desktop-ajustes.png) - binding - the same, desktop
- ![Arquivar](captures/19-arquivar.png) - binding - the archive warning, phone
- ![Arquivar desktop](captures/37-desktop-arquivar.png) - binding - the same as a dialog
