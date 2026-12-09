# Message box

**Approved**: 2026-12-08 - user: "Approve the plan. Don't build yet"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

A patient's request for a time arrives as a WhatsApp message, and the dentist has to read it and
retype its name, place, date, time and length into the booking form, one field at a time, on the
phone. The assistant that reads such a message and proposes a booking exists since #41
(`POST /assistant/turns`), but nothing in the app calls it: the dentist cannot reach it, answer its
questions, or turn its proposal into a saved appointment. Nobody can tell either whether a booking
came from a proposal, so the design's first measure (at least 50% of new bookings from a proposal,
at most 20% of them corrected) cannot be read. The source gives no observed evidence: requests
arriving mostly on WhatsApp is obogoni's account of the pilot dentist (design, Context and problem).

When this ships, the dentist writes a request or pastes a patient's message on Hoje or the week,
answers the assistant's questions with a tap or a few words, and gets the booking screen already
filled in, which they check and save as always. Each new booking is counted as from the form or
from a proposal, and whether a field was changed.

## Shape

This reuses the turn endpoint and its contract from #41 (`src/shared/assistant.ts`), the booking
screen with its tab draft, submission id, overlap warning and landing (AD-016), the agenda's
sheets and side panel, and the metrics setup the assistant already uses. Every rule that changes
what the dentist sees runs in pure client modules covered by Vitest unit tests, as the agenda's
`rules.ts` is: the wording and labels of a question, what each turn outcome shows, when the
conversation ends, whether a save was edited, and when the unsaved-booking sheet appears. The
`origin` contract and the new counter run in the shared Zod schema and `AppointmentService`, where
integration tests against real Postgres reach them. Playwright drives the screens at both widths
with `POST /assistant/turns` answered by a route that parses every request with the turn schema, as
the server would; the endpoint itself stays proven by #41's integration tests with its fake provider.
A client slice imports no other slice, so the conversation, its rules and the proposal mark live in
`client/common/`, and the bar, box and panel in the agenda slice, which draws Hoje and the week.

1. in: the dentist's text from the bar (phone sheet or desktop bar, `features/agenda/assistant.tsx`, new) -> `AssistantScope` (new, `client/common/assistant.tsx`) - holds the conversation in the tab's memory above the routes (D2), and sends `POST /assistant/turns` `{ transcript, message }`
2. `AssistantController` (exists, #41) - answers `200 { transcript, outcome }`, or `429` / `503`
3. `AssistantScope` (new) - a `question` is worded in PT-BR by field and shown with its choices; `nothing`, `429` and every failure show their state; a `proposal` is handed to `/agendar` with its proposal mark, which `BookingPage` writes into the booking draft (`draft.ts`, exists)
4. `BookingPage` (exists) - shows the banner, or the unsaved-booking sheet when another typed draft is in the tab; on "Salvar" sends `POST /appointments` with `origin` when the draft came from a proposal
5. `AppointmentController` (exists) -> `AppointmentService` (exists) - validates `origin` (door 1), books as today, never stores `origin`, and on `201` adds 1 to `fairy.appointment.bookings` (door 2) through `AppointmentMetrics` (new)
6. out: `201 { appointment }`, the agenda lands where the booking is (AD-016), and the conversation ends

```mermaid
sequenceDiagram
    participant B as AssistantScope (tab memory)
    participant T as AssistantController (#41)
    participant F as BookingPage + draft.ts
    participant A as AppointmentController / AppointmentService
    participant M as AppointmentMetrics
    B->>T: 1. POST /assistant/turns { transcript, message }
    T-->>B: 2. 200 { transcript, outcome } / 429 / 503
    Note over B: 3. question → choices and reply box; nothing / 429 / failure → their state
    B->>F: 3. proposal → draft + proposal mark, open /agendar
    Note over F: 4. banner, or the unsaved-booking sheet
    F->>A: 4. POST /appointments { ..., origin: { kind: 'assistant', edited } }
    A->>M: 5. 201 → fairy.appointment.bookings +1
    A-->>F: 6. 201 { appointment } → agenda, conversation ends
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | "Booking draft" meant what the dentist typed in Nova consulta; now it may also carry the proposal it started from (the same six fields). `BookingPage` and the new sheet branch on it |
| contract | `POST /appointments` accepts an optional `origin` (door 1). Clients that send none are unchanged |
| stored data | nothing in Postgres. The tab's `fairy.booking-draft` gains an optional proposal mark; a draft written before this ships has none and reads as a form draft. Sign-out already forgets every `fairy.` key |
| readers | the booking form's day pill and summary line change format for every booking (criterion 23); the phone's "Agendar" button becomes the round "+" beside the bar (criterion 1); Grafana gains a counter no dashboard reads yet (`Out of scope`) |
| docs | the design's Message box contract names `POST /appointments` only, and Move and cancel gains `PATCH` (AD-035, amended with this plan); its status becomes "built in #42" when it ships; `observability.md` stays true (bounded attributes only) |

Data: none - no table or column is read or written beyond what `POST /appointments` already does; `origin` is never stored.

```mermaid
stateDiagram-v2
    [*] --> Empty: bar opened
    Empty --> Reading: Enviar
    Reading --> Asking: question
    Asking --> Reading: choice or typed answer
    Reading --> Proposed: proposal
    Reading --> Nothing: nothing
    Reading --> Unavailable: 503, failure or timeout
    Reading --> Capped: 429
    Unavailable --> Reading: Tentar de novo
    Proposed --> Proposed: Ver conversa / back from the form
    Proposed --> [*]: its booking saved
    Nothing --> Empty: Fazer outro pedido
    Empty --> [*]: ×
    Asking --> [*]: ×, reload, sign-out
    Proposed --> [*]: ×
    Nothing --> [*]: ×
    Unavailable --> [*]: ×
    Capped --> [*]: ×
```

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `POST /appointments` | as today, plus optional `origin: { kind: 'assistant', edited: boolean }` | as today | `201`, `200` (repeated submission), `400 validation_error` (also for a malformed `origin`), `401 unauthorized`, `409` as today | a signed-in tenant; anyone else `401` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. `origin` on the booking request | `origin?: { kind: 'assistant', edited: boolean }` in `createAppointmentRequestSchema`, strict, never stored or logged as a value, not echoed in the response. Absent means the form | A separate "proposal saved" call from the client: a second request can fail or be sent without a booking, so the counter would drift from what was saved. A column on `appointments`: the design keeps the table unchanged and needs only a count |
| 2. The bookings counter | `fairy.appointment.bookings`, a counter added on `201` only, with `origin` `form` or `assistant`, and `edited` `true` or `false` on `assistant` only | Counting in the assistant's own metrics: form bookings must be counted too, or the 50% share cannot be read. Counting `200` repeats: a retried submission would count twice |

- Nothing else in this change is hard to reverse: the conversation lives in memory, the proposal mark lives in the tab's storage beside a draft that already holds the same fields, and every screen is client code

## Criteria

### S1: A written or pasted request becomes a filled booking screen (P1)

The dentist sends a request from Hoje or the week, answers what the assistant asks, and checks and
saves the booking it filled in.

**Acceptance Criteria**

1. WHILE the window is phone width THEN Hoje and Semana SHALL show the bar "Peça ao assistente" / "Escreva ou cole do WhatsApp" with the assistant's mark and the round "+" beside it, as in `.specs/features/message-box/captures/01-hoje.png` and `.specs/features/message-box/captures/02-semana.png`, without the image button (AD-033); "+" opens Nova consulta as "Agendar" does today and is named "Agendar" for screen readers
2. WHEN the dentist taps the bar on the phone THEN the system SHALL open the sheet in `.specs/features/message-box/captures/03-aberto.png`: "Assistente", "O que você quer agendar, mudar ou cancelar?", the placeholder "Ex.: marcar Pedro na quinta às 15h no Odonto Centro", the line "Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente.", "Colar mensagem", "Enviar" and "O assistente preenche a consulta. Nada é salvo sem você.", without "Anexar print" (AD-033)
3. WHILE the window is desktop width THEN the agenda SHALL show the bar under the header with the placeholder "Peça ao assistente. Ex.: marcar Pedro na quinta às 15h no Odonto Centro" and "Enviar", without the image button, as in `.specs/features/message-box/captures/20-desktop-semana.png`; WHEN the bar has focus and holds no text (AD-037) THEN the line "Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente." SHALL show beneath it, as in `.specs/features/message-box/captures/21-desktop-aberto.png` (AD-033 drops "ou um print com Ctrl+V")
4. WHILE the box holds no text after trimming, or more than 4,000 characters after trimming, THEN "Enviar" SHALL be disabled
   - "" → disabled; "   " → disabled; "obrigado" → enabled; 4,000 characters → enabled; 4,001 → disabled, with "Mensagem longa demais. Corte um pedaço antes de enviar." under the box
5. WHEN the dentist uses "Colar mensagem" THEN the system SHALL put the clipboard's text in the box, show "MENSAGEM COLADA" above it and "Dá para acrescentar algo antes de enviar, como “é para a filha dela”." below it, as in `.specs/features/message-box/captures/04-colando.png` (without "Print", AD-033)
6. WHEN the dentist pastes with the keyboard into an empty box or an empty desktop bar THEN the system SHALL mark the text pasted as "Colar mensagem" does (`.specs/features/message-box/captures/04-colando.png`, `.specs/features/message-box/captures/22-desktop-colando.png`); WHEN the box is emptied THEN the mark SHALL go
7. IF the clipboard cannot be read (permission refused, not text, or empty) THEN "Colar mensagem" SHALL focus the box and change nothing else
8. WHEN the dentist uses "Enviar" THEN the system SHALL send `POST /assistant/turns` with `{ transcript: [], message: { text } }` and show the request (written: on the right in índigo; pasted: on the left under "MENSAGEM COLADA") and "Lendo o pedido" with "Preencher sem o assistente", as in `.specs/features/message-box/captures/05-lendo.png`; on the desktop the bar empties and the conversation opens as the side panel in `.specs/features/message-box/captures/23-desktop-lendo.png`
9. WHILE a turn is reading THEN the reply box SHALL take typing but its send button SHALL be disabled, and no second turn SHALL start
10. WHEN a turn answers `question` THEN the conversation SHALL show the question with the assistant's mark, its choices as taps, and the reply box "Ou escreva a resposta", as in `.specs/features/message-box/captures/06-pergunta.png` and `.specs/features/message-box/captures/24-desktop-pergunta.png`. The wording is fixed per field: `workplaceId` "Em qual local?", `patientName` "Qual o nome do paciente?", `localDate` "Em qual dia?", `localStart` "Em qual horário?", `durationMinutes` "Quanto tempo de consulta?"
11. The choices of a question SHALL be labelled from the form's own values: a workplace id by its colour dot and name; a date as the booking form's day pill names it (criterion 23); a time as `HH:MM`; a length as "60 min". A question with no choices SHALL show the reply box only
    - `workplaceId` choices `[id of Odonto Centro]` → "● Odonto Centro"; `localDate` `["2026-12-07", "2026-12-14"]` with today 2026-12-07 → "Hoje", "Seg, 14 dez"; `durationMinutes` `["45"]` → "45 min"
12. WHEN the dentist taps a choice THEN the system SHALL send `{ transcript, message: { choice } }` with the transcript the last turn returned and show the choice's label on the right in índigo, as in `.specs/features/message-box/captures/07-resposta.png` and `.specs/features/message-box/captures/25-desktop-resposta.png`; WHEN the dentist sends a typed answer THEN it SHALL be sent as `{ text }` the same way
13. WHEN a turn answers `proposal` THEN the system SHALL open Nova consulta filled with the proposal's patient, phone (formatted, or empty when `null`), day, start, length and place, a new submission id, and the banner "Preenchido pelo assistente. Confira e salve." with "Ver conversa", as in `.specs/features/message-box/captures/08-agendar.png` and `.specs/features/message-box/captures/26-desktop-agendar.png`
14. WHEN the dentist uses "Ver conversa" THEN the system SHALL show the agenda with the conversation open and keep the booking draft as it was
15. WHILE a conversation's proposal has been handed off THEN the conversation SHALL end, after its last exchange, with the assistant's mark, "Consulta pronta para conferir.", the proposal's summary in the booking form's format ("Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro") and "Abrir consulta"; WHEN the dentist uses "Abrir consulta" THEN Nova consulta SHALL open with that proposal as criterion 13 does (or as criteria 26 and 29 do when a draft is in the tab), and no turn SHALL be sent
16. WHEN the dentist saves a booking that came from a proposal THEN the client SHALL send `origin: { kind: 'assistant', edited }`, where `edited` is `true` when any of patient, phone, place, day, start or length differs from the proposal, each compared as the booking request normalises it
    - nothing changed → `false`; length 60 → 45 → `true`; changed to 45 and back to 60 → `false`; " Pedro  Martins " for "Pedro Martins" → `false`; "(11) 98765-4321" for `11987654321` → `false`; "pedro martins" for "Pedro Martins" → `true`
17. WHEN a booking without a proposal mark is saved THEN the client SHALL send no `origin`
18. WHEN a booking that came from a proposal is saved (`201` or `200`) THEN the conversation SHALL end, and the agenda SHALL land where the booking is, as AD-016 does
19. WHEN the page reloads on Nova consulta filled by a proposal THEN the form, the banner and the proposal mark SHALL remain, "Ver conversa" SHALL not show, and saving SHALL still send `origin`
20. IF `origin` is present and is not `{ kind: 'assistant', edited: <boolean> }` THEN `POST /appointments` SHALL answer `400 validation_error` and save nothing
    - absent → `201`; `{ kind: 'assistant', edited: false }` → `201`; `{ kind: 'form' }` → `400`; `{ kind: 'assistant' }` → `400`; `{ kind: 'assistant', edited: 'no' }` → `400`; `{ kind: 'assistant', edited: true, x: 1 }` → `400`
21. The server SHALL store no part of `origin`: the `appointments` rows after a booking with `origin` equal those after the same booking without it, and the response is the same `{ appointment }`
22. WHEN `POST /appointments` answers `201` THEN the server SHALL add 1 to `fairy.appointment.bookings` with `origin` `form` when the request had none, else `assistant` with `edited` `true` or `false`; a `200` repeat, a `400`, a `409` or a `401` SHALL add nothing
    - no origin → `{ origin: 'form' }`; edited false → `{ origin: 'assistant', edited: 'false' }`; the same submission sent twice → one count
23. The booking form SHALL name a day that is neither today nor tomorrow as "Qui, 3 dez" in its day pill and as "Quinta, 3 dez" in the summary above "Salvar", for every booking (user chose "Capture's, for all")
    - 2026-12-03 → "Qui, 3 dez" / "Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro"; today → "Hoje"; tomorrow → "Amanhã"; 2027-01-01 → "Sex, 1 jan" / "Sexta, 1 jan"
24. The conversation SHALL be held in the tab's memory only: after any turn, no message text, question or choice is in `sessionStorage`, `localStorage` or the URL, apart from the booking draft and its proposal mark, which hold the form's fields only
25. IF a booking sent with `origin` names a workplace of another tenant THEN `POST /appointments` SHALL refuse it exactly as it refuses the same booking without `origin`, and add nothing to `fairy.appointment.bookings`. This slice adds no other server read

### S2: An unsaved booking is never lost to a proposal (P1)

A proposal arriving while the tab holds another typed booking asks before replacing it.

**Acceptance Criteria**

26. IF the tab holds a typed booking draft (patient, phone or start typed) that did not come from this proposal WHEN a proposal arrives THEN the system SHALL show that draft in Nova consulta with the sheet "Você tem uma consulta sem salvar", the draft described in the booking form's summary format followed by "O que fazer com ela?" (AD-034), "Trocar pela do pedido", "Continuar com <patient>" and "Se trocar, a de <patient> é descartada. Se continuar, o pedido fica no assistente.", as in `.specs/features/message-box/captures/09-substituir.png` and `.specs/features/message-box/captures/27-desktop-substituir.png`
   - patient "Fernanda Dias", today, 14:30, 60 min, Clínica Bela Vista → "Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?"; no start typed → "Fernanda Dias · Hoje · Clínica Bela Vista. O que fazer com ela?"; only a phone typed → "Consulta sem nome · Hoje · Clínica Bela Vista. O que fazer com ela?", "Continuar com ela", "Se trocar, ela é descartada. Se continuar, o pedido fica no assistente."
27. WHEN the dentist uses "Trocar pela do pedido" THEN the form SHALL hold the proposal with the banner and a new submission id, and the earlier draft SHALL be gone
28. WHEN the dentist uses "Continuar com <patient>" THEN the form SHALL keep the earlier draft and its submission id without the banner, and the conversation SHALL keep the proposal with "Abrir consulta" (criterion 15)
29. WHEN the draft in the tab came from this same proposal (back through "Ver conversa") THEN Nova consulta SHALL open it as it was left, with no sheet

### S3: When the assistant cannot help, the request stays and the form is one tap away (P1)

**Acceptance Criteria**

30. WHEN a turn answers `nothing` THEN the conversation SHALL show "Não encontrei um pedido de consulta nesta mensagem." and "Ela não pede para marcar, mudar ou cancelar.", with "Fazer outro pedido" and "Agendar pelo formulário", as in `.specs/features/message-box/captures/15-nada.png` and `.specs/features/message-box/captures/33-desktop-nada.png`
31. WHEN the dentist uses "Fazer outro pedido" THEN the conversation SHALL end and the empty box SHALL open (phone) or the desktop bar SHALL take focus
32. IF a turn answers `503`, any status other than `200`, `401` and `429`, fails to connect, or has no answer in 35 s THEN the conversation SHALL show "O assistente não está disponível agora." and "Seu pedido continua aqui. Tente de novo em alguns minutos ou agende pelo formulário.", with "Agendar pelo formulário" and "Tentar de novo", as in `.specs/features/message-box/captures/16-indisponivel.png` and `.specs/features/message-box/captures/34-desktop-indisponivel.png`
33. WHEN the dentist uses "Tentar de novo" THEN the system SHALL send the same transcript and message again and show "Lendo o pedido"
34. IF a turn answers `429` THEN the conversation SHALL show "O assistente já leu muitos pedidos hoje." and "Ele volta amanhã. Seu pedido continua aqui, e o formulário funciona como sempre.", with "Agendar pelo formulário" only and no number, as in `.specs/features/message-box/captures/17-limite.png` and `.specs/features/message-box/captures/35-desktop-limite.png`
35. IF a turn answers `401` THEN the app SHALL sign out as any read answered `401` does today
36. WHEN the dentist uses "Agendar pelo formulário" THEN Nova consulta SHALL open as from "+" (the tab's draft, if any, as today), and the conversation SHALL be kept
37. WHEN the dentist uses "Preencher sem o assistente" while a turn is reading THEN the system SHALL abandon the turn (its answer, when it comes, changes nothing), end the conversation, and open Nova consulta as from "+"
38. WHEN the dentist closes the conversation with "×" THEN the conversation SHALL end, a turn still reading SHALL be abandoned, and the next tap on the bar SHALL open the empty box
39. WHEN the dentist closes Nova consulta with its "×" after reaching it from the conversation THEN the agenda SHALL show the conversation open again; a draft from a proposal is discarded as "×" discards any draft today, and the proposal stays in the conversation
40. WHEN a new request is sent from the desktop bar while a conversation exists THEN that conversation SHALL end and the new one SHALL start
41. WHEN the question, the proposal hand-off or a failure arrives THEN it SHALL be announced to screen readers through a polite live region, and "×", the choices, "Enviar" and the reply box SHALL work with the keyboard alone, Escape closing the sheet or panel as "×"

## Out of scope

| Excluded | Why |
| --- | --- |
| Screenshots, the image buttons and Ctrl+V of an image | Screenshots (#44); hidden until then (AD-033) |
| Moving and cancelling from a request, screens 10-13 | Move and cancel (#43) |
| Sharing from Android's menu, screens 18-19 | Share target (#45), after the spike (#40) |
| `origin` on `PATCH /appointments/{id}` | Move and cancel (#43), with its first caller (AD-035) |
| A Grafana panel or alert on `fairy.appointment.bookings` | the counter is queryable as soon as it ships; the day-30 review decides what to chart |
| A conversation that survives a reload or follows the dentist to another device | D2: the conversation lives in the tab |
| The bar on Cancelados, Ajustes and the appointment screen | the design puts it on Hoje and the week |
| Real patient messages | go-live waits on Anthropic's retention answer and the dentist's terms (#11); this deploys with fake data |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| What ends a conversation | "×" on the panel, its booking saved, "Fazer outro pedido", a new request from the desktop bar, reload and sign-out. Going to the booking form (a proposal, "Agendar pelo formulário") keeps it | user chose "× ends it (Recommended)" | y |
| A reload on a booking filled by a proposal | the proposal's fields are kept beside the draft in tab storage; banner and `origin` survive, "Ver conversa" hides | user chose "Mark survives (Recommended)" | y |
| The booking form's date format | "Qui, 3 dez" and "Quinta, 3 dez" for every booking | user chose "Capture's, for all (Recommended)" | y |
| The undrawn questions | "Em qual dia?", "Em qual horário?", "Quanto tempo de consulta?" | user chose "Em qual dia? / horário? (Recommended)" | y |
| The conversation after its proposal is handed off | "Consulta pronta para conferir.", the summary and "Abrir consulta", which costs no turn | user chose "Ready line + Abrir (Recommended)" | y |
| "Preencher sem o assistente" while reading | the turn is abandoned, the conversation ends, Nova consulta opens as from "+" | user chose "Abandon and end (Recommended)" | y |
| How long the client waits for a turn | 35 s, then the unavailable state | the server ends a turn within 30 s (#41); 5 s more covers the network | n |
| A request over 4,000 characters | "Enviar" disabled with "Mensagem longa demais. Corte um pedaço antes de enviar." | the turn contract refuses more than 4,000 (#41); cutting silently would drop part of the patient's message | n |
| Where Nova consulta's "×" returns after a hand-off | to the agenda with the conversation open | follows from keeping the conversation while the form is open; the conversation then offers the proposal again | n |
| What counts as a pasted message | text that arrives by "Colar mensagem" or a keyboard paste into an empty box; the server is not told, the transcript is plain `text` | the label is how the screens draw it; the assistant reads written and pasted text the same way (#41) | n |

**Open questions:** none - all resolved or logged above.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| "Anexar print" (03), "Print" (04), the image button on the phone bar, the desktop bar and the reply box, and "ou um print com Ctrl+V" in the desktop help line | nothing until Screenshots (#44) | y - AD-033 |
| the design's contract: `POST /appointments` and `PATCH /appointments/{id}` gain `origin` | `POST` only; `PATCH` in Move and cancel (#43) | y - AD-035 |
| "Fernanda Dias, hoje às 14:30, na Clínica Bela Vista. O que fazer com ela?" (09, 27) | "Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?", dropping what the draft lacks; "Consulta sem nome" and "Continuar com ela" without a patient | y - AD-034 |
| four day chips, the chosen day "Qui, 3 dez" beside "Outro dia…" (08, 26) | three: the third chip reads the chosen day in place of "Outro dia…" and reopens the picker, as today and as the edit form | y - AD-036 |
| no help line under the focused desktop bar once it holds a pasted message (22), against AC 3's "WHEN the bar has focus" | the help line while the focused bar is empty only; AC 3 narrowed | y - AD-037 |
| the sent message still in the desktop bar behind the unsaved-booking dialog (27) | the bar empty, as AC 8 and capture 23 draw | y - AD-038 |

## Sources

- [#42 Slice: Message box](https://github.com/obogoni/fairy/issues/42) - binding - what the slice delivers and its Done when
- [Design: Message box](../../../.design/ai-assistant.md#message-box) - binding - behaviour, contract and decisions D1, D2, D5, D6
- [Assistant screens README](../../../docs/design/assistant-screens/README.md) - binding - the desktop layout and the text rules; exported from the Claude Design canvas, page "Assistente", read 2026-12-08
- [Assistant plan](../assistant/plan.md) - binding - the turn contract this calls (AD-027, AD-030, AD-031)
- ![01 Hoje](captures/01-hoje.png) - binding - the bar on Hoje, phone
- ![02 Semana](captures/02-semana.png) - binding - the bar on the week, phone
- ![03 Aberto](captures/03-aberto.png) - binding - the box open and empty
- ![04 Colando](captures/04-colando.png) - binding - a pasted message before sending
- ![05 Lendo](captures/05-lendo.png) - binding - reading a written request
- ![06 Pergunta](captures/06-pergunta.png) - binding - a question with choices
- ![07 Resposta](captures/07-resposta.png) - binding - a choice tapped, a name typed
- ![08 Agendar](captures/08-agendar.png) - binding - the proposal on Nova consulta
- ![09 Substituir](captures/09-substituir.png) - binding - an unsaved booking already in the tab
- ![15 Nada](captures/15-nada.png) - binding - nothing to do
- ![16 Indisponível](captures/16-indisponivel.png) - binding - assistant unavailable
- ![17 Limite](captures/17-limite.png) - binding - the daily cap
- ![20 Desktop semana](captures/20-desktop-semana.png) - binding - the desktop bar
- ![21 Desktop aberto](captures/21-desktop-aberto.png) - binding - the desktop bar focused
- ![22 Desktop colando](captures/22-desktop-colando.png) - binding - a message pasted into the desktop bar
- ![23 Desktop lendo](captures/23-desktop-lendo.png) - binding - the side panel reading
- ![24 Desktop pergunta](captures/24-desktop-pergunta.png) - binding - a question in the side panel
- ![25 Desktop resposta](captures/25-desktop-resposta.png) - binding - answers in the side panel
- ![26 Desktop agendar](captures/26-desktop-agendar.png) - binding - the proposal in the booking dialog
- ![27 Desktop substituir](captures/27-desktop-substituir.png) - binding - the unsaved-booking dialog
- ![33 Desktop nada](captures/33-desktop-nada.png) - binding - nothing to do, desktop
- ![34 Desktop indisponível](captures/34-desktop-indisponivel.png) - binding - unavailable, desktop
- ![35 Desktop limite](captures/35-desktop-limite.png) - binding - the daily cap, desktop
