# Move and cancel Specification

**Approved**: 2026-12-14 - user: "Okay, you can build it."; the plan review's changes (MC-01, MC-04, MC-05, MC-11, MC-19, MC-36, MC-41) approved 2026-12-14 - user: "Apply all three (Recommended)" and "Fairy narrows, server-enforced (Recommended)"

## Problem Statement

Patients write to the dentist to reschedule or cancel far more often than to book from scratch, and the assistant (FRY-41, FRY-42) only books. Today the dentist reads "Remarcar a Juliana de quinta para sexta" and finds Juliana in the agenda, opens her appointment, taps "Mover para outro horário" and types the new day. This slice lets the assistant find the appointment, ask what is missing, and hand the move to the edit screen or the cancel to the appointment screen, where the dentist's tap saves it as today (D1).

## Goals

- [ ] A request to move or cancel one patient's appointment opens the edit screen filled in, or the appointment with "Cancelar consulta" at hand, in one turn when the request names the patient, the day and the time.
- [ ] Moves and cancels that start from a proposal are counted apart from the form's, with whether the dentist changed a field, so the design's day-30 review can read them.
- [ ] ADR 0020's "What goes to Anthropic" names the appointment facts a search sends (D3 already allows them), in the same pull request.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Moving or cancelling several appointments in one request | As for bookings, the assistant takes the first one the request asks for |
| Correcting a patient's name or phone from a message | The design's slice is moving and cancelling; "Corrigir nome, telefone ou duração" stays the form's |
| "Faltou" or undoing a cancel from a message | The design leaves "Faltou" out; the undo stays the one tap it is today |
| Appointments before today or more than 41 days ahead | Design default: the search reads today to 42 days ahead, the agenda's longest range |
| Finding an appointment by phone, place or time with no name | The design's tool searches by name; a day, time or place the request gives only narrows what the name finds (MC-01) |
| Restyling the edit form's group spacing, the assistant banner or the week grid to captures 12, 28 to 31 | They are today's screens, shared with Nova consulta and the agenda; obogoni accepted them as they are (Q12) |
| Attaching a screenshot | Screenshots (FRY-44); the image controls stay hidden (AD-033) |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | An appointment moved or cancelled without the dentist's tap | MC-18 |
| N2 | Another tenant's appointment searched or offered | MC-03 |
| N3 | A cancelled or missed appointment offered | MC-02 |
| N4 | A patient phone, or anything beyond the name, date, time and place of matching appointments, sent to Anthropic | MC-05 |
| N5 | A move proposed to a date before today | MC-09 |
| N6 | Message text or a patient name in logs, metrics or the database | MC-19 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| `tool_choice: { type: 'any', disable_parallel_tool_use: true }` makes the model call exactly one of the request's tools in a response | doc | Tool use overview, tool_choice options and "disable_parallel_tool_use ... at most one tool per response": https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview.md and https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use.md, read 2026-12-14 |
| `claude-haiku-5-5` accepts forced `tool_choice` (`tool` and `any`); only Fable 5.1/5.2, Mythos 5.1/5.2, Opus 5.5 and Sonnet 5.5 reject it | test | The assistant's turn calls `claude-haiku-5-5` with `tool_choice: { type: 'tool' }`, and the real eval passed in CI (`.specs/features/assistant/proofs.md`, FRY-41); the model list is in the Tool use reference, read 2026-12-14 |
| A response that calls a tool ends with `stop_reason: 'tool_use'`; the next request continues it with the assistant's content and a user message holding one `tool_result` per `tool_use` id | doc | https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview.md, read 2026-12-14 |
| `messages.create` keeps no conversation: every request carries the whole history, so a search result exists at Anthropic only inside that turn's requests | doc | Messages API is stateless; threads are an opt-in beta Fairy does not send (ADR 0020), read 2026-12-14 |
| A refusal comes back as `200` with `stop_reason: 'refusal'`, with no server-side fallback on Haiku 5.5 | doc | Model migration guide, "Migrating to Claude Haiku 5.5", read 2026-12-14; the turn already answers it `503` (FRY-41) |

## Assumptions & Open Questions

None - every default was asked with the spec and answered; the replies are quoted under `## Answers`.

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 A move found with no new day or time: "Ask in the conversation" - criteria MC-07, MC-08
- Q2 What the appointment screen shows under a cancel proposal: "Today's screen, minus the row (Recommended)" - AD-039, criteria MC-33, MC-34
- Q3 What "Nenhuma destas" and "Não é esta" do: "Ask for the name (Recommended)" - criteria MC-26, MC-36
- Q4 What must never happen: "That list is complete (Recommended)" - criteria MC-02, MC-03, MC-05, MC-09, MC-18, MC-19
- Q5 Day chips on the move hand-off (captures 12, 30 draw four): "Three chips as today (Recommended)" - AD-040, criterion MC-40
- Q6 The sheet for an unsaved edit when a move arrives: "Yes, that sheet and wording (Recommended)" - criteria MC-32, MC-39
- Q8 Whether the day, time or place a request gives narrows the matches (plan review R2): "Fairy narrows, server-enforced (Recommended)" - criteria MC-01, MC-11, MC-41
- Q9 Three spec fixes from the plan review (R4, R5, R9): "Apply all three (Recommended)" - criteria MC-04, MC-05, MC-19, MC-36
- Q10 The change line on a move's edit form (captures 12, 30 draw the new date in full and bold): "Today's line everywhere" - AD-041, criterion MC-28
- Q11 The back link on the appointment a cancel opens (captures 13, 31 draw "‹ Hoje"): "Keep today's rule (Recommended)" - AD-042
- Q12 Screen rows from screens FRY-43 does not change (the edit form's group spacing, the assistant banner, the week grid's line wrap): "Accept all three (Recommended)" - Out of Scope
- Q7 Seven defaults (name matching, the 6 soonest, the tapped answer, "Procurar na agenda", the count in words, the change counter, 12 eval cases): "Accept all seven (Recommended)" - criteria MC-04, MC-11, MC-24, MC-27, MC-23, MC-22, MC-38


## User Stories

### P1: Move one appointment ⭐ MVP

**User Story**: As the dentist, I want to write or paste a request to reschedule and get the edit screen filled in, so that I check and save instead of finding the appointment and retyping the day.

**Why P1**: Moving is the slice's most frequent request and needs the search every other story uses.

**Acceptance Criteria**:

1. **MC-01** WHEN a turn's conversation asks to move or cancel an appointment of a named patient THEN the assistant SHALL search the signed-in tenant's appointments whose patient name matches that name, dated from today to 41 days after today in the tenant's time zone, keeping only those on the current day, at the current start and at the place the conversation gives for the appointment when it gives them, before it proposes or asks about an appointment.
2. **MC-02** The search SHALL return only appointments whose status is `scheduled`, so a cancelled or missed appointment SHALL never appear in a question's choices or a proposal.
3. **MC-03** The search SHALL read under the signed-in tenant only, in a transaction of its own that closes before the next provider call, so an appointment of another tenant SHALL never appear in a search result, a question's choices or a proposal.
4. **MC-04** The search SHALL match an appointment when each word of the searched name begins a word of its patient name, ignoring case and accents: "juliana" and "Jul Roc" match "Juliana Rocha", "Ana" does not, and a searched word of fewer than 2 letters matches nothing.
5. **MC-05** The provider SHALL receive, for each appointment a search returns, only its id, patient name, date with its weekday, start time and workplace name, for at most the 6 soonest matches and the count of the rest, never its phone, its length or an appointment the search did not return.
6. **MC-06** WHEN exactly one appointment matches and the conversation gives the new day and the new start time THEN the turn SHALL answer `200` with outcome `proposal`, `kind: 'move'`, the appointment's id and the form's fields: the new date and start, the workplace and length the conversation names or else the appointment's own, and the appointment's own patient name and phone.
7. **MC-07** IF exactly one appointment matches and the conversation gives no new day THEN the turn SHALL answer outcome `question` on `localDate`.
8. **MC-08** IF exactly one appointment matches and the conversation gives a new day but neither a new start time nor that the time stays ("mesmo horário") THEN the turn SHALL answer outcome `question` on `localStart`.
9. **MC-09** IF a move's new date is before today in the tenant's time zone THEN the turn SHALL answer outcome `question` on `localDate`, and today's weekday named alone SHALL be asked with today and a week later as choices, as for a booking (AD-028, AD-032).
10. **MC-28** WHEN a `move` proposal arrives THEN the client SHALL open "Editar consulta" for that appointment filled with the proposal, with the banner "Remarcação pedida na mensagem. Confira e salve." and "Ver conversa", and the change line every edit writes ("Era qui 3, 11:30 → agora sex 4, 11:30 · Odonto Centro", AD-041), full screen on the phone as in `.specs/features/move-and-cancel/captures/12-editar.png` and as the dialog on the desktop as in `.specs/features/move-and-cancel/captures/30-desktop-editar.png`.
11. **MC-29** WHEN the dentist taps "Ver conversa" on that banner THEN the client SHALL show the agenda page the conversation was on with the conversation open, and the edit SHALL stay the tab's unsaved edit.
12. **MC-40** WHEN "Editar consulta" opens from a move proposal THEN its day field SHALL show three chips, "Hoje", "Amanhã" and a third that reads the proposal's day ("Sex, 4 dez") and reopens the picker, as the edit form does today (AD-040).
13. **MC-30** WHILE "Editar consulta" holds an edit that came from a move proposal, a reload SHALL keep the banner and the proposal it came from.
14. **MC-31** WHEN the dentist saves an edit that came from a move proposal THEN `PATCH /appointments/{id}` SHALL carry `origin` `{ kind: 'assistant', edited }`, with `edited` `true` when a field differs from the proposal as the endpoint normalises it; an edit opened any other way SHALL carry no `origin`.

**Independent Test**: With one scheduled "Juliana Rocha" on Thursday at 11:30, send "Remarcar a Juliana de quinta para sexta, mesmo horário"; "Editar consulta" opens on Friday 11:30 with the banner, and "Salvar alterações" moves it.

---

### P1: Cancel one appointment

**User Story**: As the dentist, I want a patient's cancel message to open that appointment with "Cancelar consulta" at hand, so that I confirm the right one and free the time in one tap.

**Why P1**: Cancels are the other half of the slice and reuse the same search.

**Acceptance Criteria**:

1. **MC-10** WHEN exactly one appointment matches and the conversation asks to cancel it THEN the turn SHALL answer outcome `proposal` with `kind: 'cancel'`, the appointment's id and its date.
2. **MC-33** WHEN a `cancel` proposal arrives THEN the client SHALL open that appointment's screen with the card "Pedido para cancelar esta consulta.", "Confira o dia e o horário. O horário fica livre, e dá para desfazer.", "Cancelar consulta" and "Não é esta", full screen on the phone as in `.specs/features/move-and-cancel/captures/13-cancelar.png` and as the side panel on the desktop as in `.specs/features/move-and-cancel/captures/31-desktop-cancelar.png`.
3. **MC-34** WHILE that card shows, the screen's list of changes SHALL hold no "Cancelar consulta" row, and the rest of the screen SHALL be today's (AD-039).
4. **MC-35** WHEN the dentist taps the card's "Cancelar consulta" THEN the client SHALL send `PATCH /appointments/{id}` with status `cancelled` and `origin` `{ kind: 'assistant', edited: false }`, and SHALL land, announce and offer the undo as today's "Cancelar consulta" does.
5. **MC-36** WHEN the dentist taps "Não é esta" THEN the client SHALL show the agenda page the conversation was on with the conversation open on the no-match question of MC-25, and SHALL send the dentist's next typed reply with the conversation's last transcript followed by the `appointmentId` question with no choices.
6. **MC-37** The card SHALL show only on the screen the proposal opened; the same appointment opened from the agenda SHALL show today's screen.

**Independent Test**: With one scheduled "Teresa Lima" tomorrow, paste "Oi, aqui é a Teresa. Vou precisar desmarcar a de amanhã"; her appointment opens with the card, and its "Cancelar consulta" cancels it with the undo message.

---

### P1: Choose the appointment

**User Story**: As the dentist, I want to pick the right appointment when the name matches several, and to type the name when it matches none, so that the assistant never guesses which patient.

**Why P1**: Two Julianas on the same week is common; a guess here moves the wrong patient.

**Acceptance Criteria**:

1. **MC-11** WHEN two or more appointments match the search of MC-01 THEN the turn SHALL answer outcome `question` on the field `appointmentId`, with the matching ids as choices, soonest first, at most 6.
2. **MC-12** IF no appointment matches THEN the turn SHALL answer outcome `question` on `appointmentId` with no choices.
3. **MC-13** IF the conversation asks to move or cancel and names no patient THEN the turn SHALL answer outcome `question` on `patientName` and SHALL run no search.
4. **MC-14** WHEN the dentist answers an `appointmentId` question with a choice THEN the turn SHALL take that appointment as the one to move or cancel.
5. **MC-41** The turn SHALL answer a move or cancel proposal only for the appointment that was the single match of the turn's last search or the one the dentist chose on an `appointmentId` question, and SHALL answer any other with the `appointmentId` question of MC-11 or MC-12 for that last search.
6. **MC-15** IF the appointment of a move or cancel proposal, or a chosen one, is not a scheduled appointment of the signed-in tenant within the search range when read again before the turn answers THEN the turn SHALL answer outcome `question` on `appointmentId` with no choices instead.
7. **MC-23** WHEN a question on `appointmentId` has choices THEN the conversation SHALL show "Qual consulta?", "Encontrei <n> com esse nome." with the count in words, one card per choice with the patient name, the weekday, date and start ("Quinta, 3 dez · 11:30") and the workplace's colour dot and name, in the order given, then "Nenhuma destas" and the reply box reading "Ou escreva a resposta", as in `.specs/features/move-and-cancel/captures/10-varias.png` and `.specs/features/move-and-cancel/captures/28-desktop-varias.png`.
8. **MC-24** WHEN the dentist taps a card THEN the client SHALL send that appointment's id as the choice, and the thread SHALL show the answer on the dentist's side as "Juliana Rocha · Qui, 3 dez · 11:30".
9. **MC-25** WHEN a question on `appointmentId` has no choices THEN the conversation SHALL show "Qual consulta?", "Não encontrei consulta marcada com esse nome nas próximas 6 semanas. Escreva o nome como está na agenda.", "Procurar na agenda" and the reply box reading "Nome do paciente", as in `.specs/features/move-and-cancel/captures/11-nenhuma.png` and `.specs/features/move-and-cancel/captures/29-desktop-nenhuma.png`.
10. **MC-26** WHEN the dentist taps "Nenhuma destas" THEN the conversation SHALL show the question of MC-25 in place of the cards without sending a turn, and SHALL send the dentist's next typed reply as the answer to the `appointmentId` question.
11. **MC-27** WHEN the dentist taps "Procurar na agenda" THEN the client SHALL close the conversation's sheet or panel, keep the conversation, and show Semana on the phone.

**Independent Test**: With "Juliana Rocha" and "Juliana Moraes" both on Thursday, send "Remarcar a Juliana de quinta para sexta, mesmo horário"; two cards show, and tapping "Juliana Rocha" opens her edit on Friday.

---

### P1: The turn stays inside its bounds

**User Story**: As the project owner, I want the search to keep the assistant's rules on writes, spend, logs and the eval, so that moving and cancelling add no new way for data or money to leak.

**Why P1**: D1, D3, D6 and D7 bind every slice of the assistant.

**Acceptance Criteria**:

1. **MC-16** The turn SHALL run at most 3 searches; once it has, the next provider call SHALL offer only the outcome tool.
2. **MC-17** IF a move or cancel turn passes its 30 s budget, is refused by the provider or hits the daily cap THEN it SHALL answer `503 service_unavailable` or `429 too_many_requests` as a booking turn does.
3. **MC-18** The turn SHALL write nothing: the tenant's appointments SHALL be the same after any turn as before it.
4. **MC-19** The `assistant.turn` log line SHALL add `searches`, the number of searches the turn ran, and neither that line nor an attribute of the assistant's metrics SHALL hold a patient name, message text or appointment id.
5. **MC-20** WHEN a turn ends in a move or cancel proposal THEN the assistant's proposals counter SHALL count it with `kind` `move` or `cancel`.
6. **MC-21** The endpoint `PATCH /appointments/{id}` SHALL accept an optional `origin` `{ kind: 'assistant', edited: boolean }` beside either every field or a status, SHALL refuse a malformed `origin` with `400 validation_error`, and SHALL never store it (AD-035).
7. **MC-22** WHEN `PATCH /appointments/{id}` answers `200` for a change of fields or a change to `cancelled` THEN the server SHALL add 1 to `fairy.appointment.changes` with `change` `edit` or `cancel` and `origin` `form` when the request had none, else `assistant` with `edited`; any other status change and any refusal SHALL add nothing.
8. **MC-38** The assistant's eval set SHALL hold at least 12 fake move and cancel cases, each with its own fixed appointments, and the CI `assistant-eval` job SHALL pass the whole set at the 90% bar with no wrong date proposed where a question was expected.

**Independent Test**: Run the integration tests: a move turn leaves the appointments table unchanged, a second tenant's "Juliana" is never offered, and the provider's requests hold no phone.

---

### P2: An unsaved edit already in the tab

**User Story**: As the dentist, I want the assistant never to throw away an edit I was typing, so that a proposal does not cost me work.

**Why P2**: Rare, and the existing edit form already keeps one draft; the design row asks for the Message box rule.

**Acceptance Criteria**:

1. **MC-32** IF the tab holds a typed unsaved edit that did not come from this proposal WHEN a move proposal arrives THEN the client SHALL show that edit's form with the sheet "Você tem uma alteração sem salvar", the edit in the booking form's summary format followed by "O que fazer com ela?", "Trocar pela do pedido", "Continuar com <paciente>" and "Se trocar, a alteração de <paciente> é descartada. Se continuar, o pedido fica no assistente.".
2. **MC-39** WHEN the dentist taps "Trocar pela do pedido" THEN the client SHALL discard the unsaved edit and open the proposal as in MC-28; WHEN they tap "Continuar com <paciente>" THEN the client SHALL keep the unsaved edit and keep the proposal in the conversation.

**Independent Test**: Type a new start on Ana's edit, close it, then send a move for Juliana; the sheet names Ana's edit, and either button keeps nothing lost.

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| The phone as one line "(11) 90000-0002 · Ligar ou WhatsApp" in the list (13, 31) | Today's phone block: the number, "Ligar", "WhatsApp" and "Abre o telefone ou o WhatsApp, sem mensagem pronta." | y - AD-039 |
| No "Faltou" row (13, 31) | Today's "Faltou" row, with "Disponível depois do horário da consulta" before the appointment's time | y - AD-039 |
| An image button beside the reply box (10, 11, 28, 29) and in the desktop bar (30) | No image control until Screenshots | y - AD-033 |
| Four day chips: "Hoje", "Amanhã", "Sex, 4 dez", "Outro dia…" (12, 30) | Three chips: "Hoje", "Amanhã", "Sex, 4 dez", the last reopening the picker | y - AD-040 |
| The change line "Era qui 3, 11:30 → agora sexta, 4 dez, 11:30 · Odonto Centro", the new date in bold (12, 30) | Today's edit line, "Era qui 3, 11:30 → agora sex 4, 11:30 · Odonto Centro", no bold | y - AD-041 |
| The back link "‹ Hoje" (13, 31) | Today's back link: "‹ Semana" for an appointment on another day than today | y - AD-042 |

## Sources

- FRY-43 (Linear) - the slice: what it delivers and its Done when
- `.design/ai-assistant.md` § Move and cancel, D1, D3, D4, D5 - behaviour rows, contract and the 42-day search range
- `docs/adr/0020-anthropic-as-the-assistants-provider.md` - what goes to Anthropic
- `.specs/STATE.md` AD-027, AD-028, AD-030 to AD-042 - the transcript, dates, limits, hidden image controls and the cancel screen
- The agenda screens' capture 08, "Consulta" (`docs/design/agenda-screens/`) - today's appointment screen that AD-039 keeps; a reference, not a capture this feature builds
- ![10 Várias](captures/10-varias.png) - binding - several matching appointments, "Nenhuma destas"
- ![11 Nenhuma](captures/11-nenhuma.png) - binding - no matching appointment, "Procurar na agenda"
- ![12 Editar](captures/12-editar.png) - binding - the move handed to "Editar consulta"
- ![13 Cancelar](captures/13-cancelar.png) - binding - the cancel handed to the appointment screen
- ![28 Desktop várias](captures/28-desktop-varias.png) - binding - several matches in the desktop panel
- ![29 Desktop nenhuma](captures/29-desktop-nenhuma.png) - binding - no match in the desktop panel
- ![30 Desktop editar](captures/30-desktop-editar.png) - binding - the move in the desktop dialog
- ![31 Desktop cancelar](captures/31-desktop-cancelar.png) - binding - the cancel in the desktop side panel
