# Move and cancel Design

**Spec**: `.specs/features/move-and-cancel/spec.md`
**Status**: Draft
**Reviewed**: review.md

The spec binds captures, so the skill skips this review; obogoni asked for it anyway on 2026-12-14 ("Run it anyway (Recommended)"), because the server's tool loop and search carry most of the risk and no capture covers them.

---

## Architecture Overview

The turn becomes a short tool loop inside Fairy (D4). The model gets two tools: `find_appointments` and the existing `outcome`. Fairy runs each search in its own tenant transaction, closed before the next provider call, and answers it with a `tool_result`. When the model calls `outcome`, Fairy reads the chosen appointment again under the tenant and checks the proposal in the form's terms (D5), as it does for bookings today.

```mermaid
sequenceDiagram
  participant Tab as Message box (tab)
  participant S as AssistantService
  participant T as runTurn
  participant P as Claude API
  participant DB as Postgres (tenant tx)
  Tab->>S: POST /assistant/turns {transcript, message}
  S->>DB: context: settings + workplaces (tx 1, closed)
  S->>T: runTurn(context, agenda, transcript, message)
  T->>P: messages.create(tools: find_appointments + outcome, tool_choice any, one call)
  P-->>T: tool_use find_appointments {name}
  T->>DB: agenda.find(name) (tx 2, closed)
  T->>P: messages.create(... + tool_result: id, name, date + weekday, start, place)
  P-->>T: tool_use outcome {proposal kind move, appointmentId, localDate, localStart}
  T->>DB: agenda.get(appointmentId) (tx 3, closed)
  T-->>S: outcome (checked: scheduled, in range, date not past, fields valid)
  S-->>Tab: 200 {transcript, outcome}
  Tab->>Tab: move: open Editar consulta filled / cancel: open the appointment with the card
```

The client changes in three places: the conversation draws an `appointmentId` question as cards or as the no-match prompt; a `move` proposal opens "Editar consulta" through the same hand-off Nova consulta uses; a `cancel` proposal opens the appointment screen with the card. Saving stays on `PATCH /appointments/{id}`, which gains `origin`.

**Where the rules run.** Name matching, the search range, the `scheduled` filter, soonest-first order, the 6-choice cut, the re-read, the date checks and the fields a move keeps all run on the server, under unit tests (`outcome.test.ts`, `turn.test.ts`, `agenda-search.test.ts`) and integration tests (`move-and-cancel.int.test.ts`). The client only words and draws them: the count in words, the card line and the tapped label are pure functions in `assistant-rules.ts` with unit tests; the screens are proven by Playwright.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to use |
| --- | --- | --- |
| `runTurn`, `nextTranscript`, `TurnFailure`, the 30 s budget | `src/server/features/assistant/turn.ts` | Extend: the loop runs inside the same budget and abort signal; `nextTranscript` is unchanged |
| `checkOutcome`, `placeChoices`, `validChoices` | `src/server/features/assistant/outcome.ts` | Extend with `checkMove`, `checkCancel` and the `appointmentId` choices |
| `fromTheirWords` (AD-028, AD-032) | `turn.ts` | Applied to a move's date exactly as to a booking's |
| `buildRequest`, `outcomeTool`, `parseOutcomeInput` | `src/server/features/assistant/prompt.ts` | Extend the fixed instructions and the tool schema; add `findTool` |
| `TenantDb.withTenant` | `src/server/db/tenant-db.ts` | One short transaction per search and per re-read (D4) |
| `COLUMNS`, `Row`, `toAppointment`, `byId`'s UUID guard | `src/server/features/appointment/appointment.service.ts` | Export them for the search and the re-read; no second copy of the column list |
| `FakeProvider`, `toolReply` | `src/server/test-support/fake-assistant-provider.ts` | Add `findReply(name)`: a reply that calls `find_appointments` |
| `AppointmentMetrics` | `src/server/features/appointment/appointment.metrics.ts` | Add the `fairy.appointment.changes` counter beside `bookings` |
| `AssistantScope`, `handoff`, `back`, `openProposal` | `src/client/common/assistant.tsx` | The handoff holds a proposal of any kind; `toBooking` becomes `toScreen(path, state)` |
| `edited`, `unsavedLine`, `UnsavedSheet`, the `assisted` banner | `src/client/features/appointment/proposal.ts`, `booking-page.tsx` | Same banner markup and sheet for the edit form, with the edit's words |
| `EditPage`, `readEditDraft`, `writeEditDraft` | `edit-page.tsx`, `draft.ts` | The edit draft gains the move mark and the appointment's stored day |
| `useStatusChange`, `Changes` | `src/client/features/agenda/use-status-change.ts`, `parts.tsx` | The card's "Cancelar consulta" sends the same tap with `origin` |
| `stubTurns` | `tests/e2e/assistant-support.ts` | Gains move and cancel proposals and `appointmentId` questions with their appointments |
| Eval runner and cases | `src/server/features/assistant/eval/` | Cases gain fixed appointments; `runCase` passes an in-memory agenda; `Expected` gains move and cancel proposals, and `matches` compares `kind`, `appointmentId` and a move's six fields (R7) |

### Integration Points

| System | Integration method |
| --- | --- |
| Claude API | Same `messages.create`; two tools; `tool_choice: { type: 'any', disable_parallel_tool_use: true }` until the third search, then `{ type: 'tool', name: 'outcome' }` |
| `appointments` table | Read only, under RLS, by `fairy_app`; no migration |
| `PATCH /appointments/{id}` | Optional `origin` on both union members; never stored |

---

## Components

### Shared contract (`src/shared/assistant.ts`)

- **Purpose**: The turn's request and answer gain the move and cancel shapes.
- **Interfaces**:
  - `assistantFields` gains `'appointmentId'`.
  - `moveProposalSchema` = `{ kind: 'move', appointmentId, fromDate, patientName, patientPhone, workplaceId, localDate, localStart, durationMinutes }`. `fromDate` is the stored `localDate`, which the edit route `?dia=` needs (R1).
  - `cancelProposalSchema` = `{ kind: 'cancel', appointmentId, localDate }` (the date opens `/consulta/<id>?dia=`).
  - `proposalSchema` = discriminated union on `kind` of book, move and cancel; the outcome's `proposal` uses it.
  - The question outcome gains `appointments?: AppointmentChoice[]`, present only on `appointmentId` with choices, in the choices' order: `AppointmentChoice` = `{ id, patientName, localDate, localStart, workplaceId }`. It is display data read under the tenant, never model text, and never enters the transcript: the transcript's question entry stays `{ field, choices }` (AD-027).
- **Reuses**: `choiceSchema` already takes a UUID (36 of 64 characters).

### Agenda for a turn (`src/server/features/assistant/agenda.ts`, new)

- **Purpose**: What the loop may read of the appointments, behind an interface the endpoint backs with Postgres and the eval with fixed rows.
- **Interfaces**:
  - `interface TurnAgenda { find(query: FindQuery): Promise<Found[]>; get(id: string): Promise<Found | undefined> }`
  - `type FindQuery = { name: string; day?: string; start?: string; workplaceId?: string }`: the current appointment's day, start and place when the conversation gives them (MC-01, R2).
  - `type Found = { id, patientName, patientPhone, workplaceId, localDate, localStart, durationMinutes }`
  - `matchesName(query: string, patientName: string): boolean`: each word of the query (split on spaces, accents removed, lower case) begins some word of the name (MC-04). A query with no word, or a word of fewer than 2 letters, matches nothing (R5).
  - `narrow(found, query)`: keeps the rows on `day`, at `start` and at `workplaceId` when each is given (MC-01).
  - `searchRange(today: string): { from: today, to: addDays(today, 41) }` (MC-01).
  - `foundLines(found: Found[], workplaces): string`: the tool result, one line each for the 6 soonest: `id | patientName | YYYY-MM-DD weekday | HH:MM | workplace name`, then `and N more` when there are more; no phone, no length (MC-05, R5).
- **Postgres backing** (in `AssistantService`): `find` runs `withTenant(tenantId, tx => select … where status = 'scheduled' and local_date between from and to order by local_date, local_start)` then filters with `matchesName` and `narrow` in TypeScript, soonest first. `get` reads one row by id with the same status and range conditions. Each is its own transaction (MC-03). One dentist holds at most a few hundred appointments in 42 days, so reading the range and filtering in TypeScript costs less than an `unaccent` extension and keeps the rule in one tested function.
- **Eval backing**: `fixedAgenda(rows)` over a case's `appointments`, using the same `matchesName` and `searchRange`.

### The loop (`runTurn` in `turn.ts`)

- **Purpose**: Up to 3 searches, then the outcome, inside the existing budget.
- **Order of a turn**:
  1. Build the request (`buildRequest`), tools `[outcomeTool, findTool]` in that fixed order (cache prefix).
  2. Call. If the reply calls `find_appointments` with a parseable `FindQuery` (day `YYYY-MM-DD`, start `HH:MM`, workplace one of the context's ids, else that part is dropped): `searches += 1`, run `agenda.find(name)`, remember the results as `lastFound`, append the assistant content and one `tool_result` (`foundLines`, or `"none"`), call again. After the third search the next call sets `tool_choice` to `outcome` only (MC-16).
  3. If the reply calls `outcome` and it parses: go to checks. If neither parses: one corrective call, as today; still nothing → `TurnFailure('unparsed')`.
  4. A refusal, a provider error or the budget end throw `TurnFailure` as today (MC-17).
- **Bounds**: at most 5 provider calls: 3 searches, the outcome, one corrective. `TurnUsage` gains `searches`.
- **Interfaces**: `RunTurnInput` gains `agenda: TurnAgenda`; `TurnResult` gains `searches`.

### Outcome checks (`outcome.ts`)

- **Purpose**: Turn the model's raw outcome into one Fairy will answer, by the form's rules (D5).
- **`RawOutcome` proposal** gains `kind` (`book` default, `move`, `cancel`), `appointmentId` and `keepStart` (a move whose start stays, R3).
- **Which appointment may be proposed** (MC-41, R2): the id must be the single row of this turn's last search, or the id the dentist chose on an `appointmentId` question in the transcript or this message. Any other id answers the `appointmentId` question with this turn's last search (MC-11, MC-12). This runs before `agenda.get`.
- **Booking**: unchanged.
- **Move** (`checkMove(raw, context, stored)`) where `stored = await agenda.get(raw.appointmentId)`:
  1. `stored` undefined (not the tenant's, not scheduled, out of range, or a made-up id) → question `appointmentId`, no choices (MC-15).
  2. No `localDate` → question `localDate` (MC-07). A date before today, or today's weekday named alone → as for bookings (MC-09, AD-028, AD-032 through `fromTheirWords`).
  3. `keepStart` true → `stored.localStart`; else no `localStart` → question `localStart` (MC-08). The model sets `keepStart` only when the dentist says the time stays.
  4. `workplaceId`: null → `stored.workplaceId` (even archived, as the edit form allows); a different id must be an active workplace, else question `workplaceId`.
  5. `durationMinutes`: null → `stored.durationMinutes`; else the field schema, else question `durationMinutes`.
  6. `patientName`, `patientPhone` always `stored`'s (MC-06; correcting them is out of scope).
- **Cancel** (`checkCancel`): `stored` undefined → question `appointmentId`, no choices; else `{ kind: 'cancel', appointmentId, localDate: stored.localDate }` (MC-10). The raw `localDate` and `dateFrom` of a cancel are ignored.
- **Question on `appointmentId`**: choices = `lastFound` of this turn, soonest first, cut at 6, with `appointments` built from the same rows (MC-11); no search this turn or an empty search → no choices (MC-12). The model's own choices for this field are ignored: only rows Fairy read under the tenant are offered.
- **Choice answers** (MC-14): the chosen id reaches the model as "The dentist chose <id> for appointmentId." (existing text). The instructions say to propose for that id with no new search; the proposal is accepted by the rule above and read again by `agenda.get`, which also supplies the stored start for `keepStart` (R3).
- **No name** (MC-13): the instructions say to ask `patientName` before any search when no patient is named; Fairy adds no word rule for it. The eval proves it.

### Prompt (`prompt.ts`)

- `INSTRUCTIONS` gains a fixed paragraph: when the request moves or cancels, call `find_appointments` with the patient's name as written; one match → `proposal` with `kind` and `appointmentId`; several → `question` on `appointmentId`; none → `question` on `appointmentId`; no name → `question` on `patientName`; a move's new date and start come from the conversation, and the start may be the appointment's current one only when the dentist says the time stays; a cancel needs no date.
- `outcomeTool` gains `kind` (`book`, `move`, `cancel`) and `appointmentId`; `field` gains `appointmentId`.
- `findTool` = `{ name: 'find_appointments', input_schema: { name: string, day?: string, start?: string, workplaceId?: string } }`, the last three described as the appointment's current day, start and place when the conversation says them.
- `parseOutcomeInput` keeps the `dateFrom` rule for `kind` `book` and `move` only; a cancel never needs it (R6). The outcome tool gains `keepStart` (boolean or null).
- The facts block is unchanged: appointments reach the model only through `tool_result`s (MC-05).

### Service (`assistant.service.ts`)

- Builds the Postgres `TurnAgenda` for the session's tenant and today.
- The `assistant.turn` line adds `searches` (MC-19); `AssistantMetrics.record` takes `proposalKind: 'book' | 'move' | 'cancel'` (MC-20).

### `PATCH /appointments/{id}` (`src/shared/appointment.ts`, controller, metrics)

- `changeAppointmentRequestSchema` and `changeStatusRequestSchema` each gain `origin: z.optional(bookingOriginSchema)` (MC-21). The service ignores it; nothing stores it.
- `AppointmentService.change` and `changeStatus` take `origin` and call `metrics.changed('edit', origin)` after a field change commits, and `metrics.changed('cancel', origin)` only when the status went from `scheduled` to `cancelled`; a resent tap that answers the status it already had is not counted (MC-22). The service already holds `AppointmentMetrics` for bookings.

### Client: conversation (`src/client/common/assistant.tsx`, `src/client/features/agenda/assistant.tsx`)

- `Shown` question gains `appointments?: AppointmentChoice[]` and `none?: true` (the no-match prompt drawn without a turn). `Shown` choice gains `label?: string`.
- `Conversation.proposal` becomes `Proposal | null` (book, move or cancel); `handoff` likewise.
- Where the conversation returns: `here` records agenda pages only (`/`, `/semana`, `/cancelados`), never `/agendar` or `/consulta/…`; every hand-off passes `here` as `from`, and `back`, `notThis` and "Ver conversa" return to `location.state.from` (R8).
- New actions: `noneOfThese()` (MC-26): replaces the last shown question with `{ field: 'appointmentId', choices: [], none: true }` and keeps `transcript`; the typed reply is sent with that transcript as an answer to the cards' question. `notThis(from)` (MC-36): sets `phase: 'asking'`, appends the same no-match question to `shown`, sets `transcript` to the proposal turn's transcript followed by `{ role: 'assistant', question: { field: 'appointmentId', choices: [] } }`, opens the conversation and returns to `from`. `searchAgenda()` (MC-27): closes the sheet or panel, keeps the conversation, navigates to `/semana`.
- On a proposal: `book` → `/agendar` as today; `move` → `editPath({ id: appointmentId, localDate: fromDate })` with `{ from, assistant: true }`; `cancel` → `/consulta/<id>?dia=<localDate>` with `{ from, assistant: true, cancel: <id> }`.
- Drawing: `appointmentId` with choices → "Qual consulta?", `countLine(n)`, one card per appointment (`cardLine`), "Nenhuma destas", placeholder "Ou escreva a resposta" (MC-23). Without choices → the MC-25 sentence, "Procurar na agenda", placeholder "Nome do paciente". A tapped card sends `choice` and shows `tappedLabel` (MC-24).
- `assistant-rules.ts` gains `countLine(n)` ("Encontrei duas com esse nome." for 2 to 6), `cardLine(a)` ("Quinta, 3 dez · 11:30") and `tappedLabel(a)` ("Juliana Rocha · Qui, 3 dez · 11:30"), built on `format.ts`'s day helpers. `questionText('appointmentId')` = "Qual consulta?".

### Client: edit hand-off (`edit-page.tsx`, `draft.ts`, `proposal.ts`)

- `EditDraft` gains `proposal?: MoveMark` (MC-30) and `appointmentDay: string`, the stored day its route needs.
- `EditForm` takes the handoff when its `appointmentId` is this appointment: the form fills from the move mark, the draft is written with the mark, and the banner "Remarcação pedida na mensagem. Confira e salve." with "Ver conversa" shows while the draft holds a mark (MC-28, MC-29, MC-30). The day field keeps three chips (MC-40, AD-040): nothing changes in `AppointmentFields`.
- Save: `requestOf(form, overlapConfirmed)` plus `origin` when the draft holds a mark; `editedMove(mark, fields)` compares as `PATCH` normalises (MC-31), reusing `edited`.
- Unsaved edit (MC-32, MC-39): on a `move` handoff, `readAnyEditDraft(tenantId)` finds a draft without this proposal's mark → the client opens that draft's edit route (`appointmentDay`) with the sheet; "Trocar pela do pedido" clears it and opens the proposal's route; "Continuar com <paciente>" keeps it, and the proposal stays in the conversation for "Abrir consulta". The sheet is `UnsavedSheet` with an `edit` variant of its words.

### Client: cancel card (`parts.tsx`, `phone.tsx`, `desktop.tsx`)

- `Consulta` gains `proposedCancel: boolean`: true when `location.state.cancel === appointment.id` and the conversation's proposal is that cancel (MC-37).
- The card draws above today's screen; `Changes` drops its "Cancelar consulta" row while it shows (MC-33, MC-34, AD-039).
- The card's button calls `useStatusChange`'s `send` with `origin: { kind: 'assistant', edited: false }` and lands as today (MC-35); "Não é esta" calls `notThis()` (MC-36).

---

## Data Models

No table changes and no migration. New types are in the components above. The transcript format is unchanged (AD-027).

---

## Error Handling

- A `find_appointments` call whose input does not parse gets an error `tool_result` ("name is required") and counts as a search, so a model that loops on bad input still stops at 3.
- A database error inside `find` or `get` is not a `TurnFailure`: it reaches Nest as a `500`, as a failed context read does today. The tab shows "unavailable" for any non-`200`.
- Order inside a turn: daily cap before the first provider call (as today); every check after the last provider call; nothing writes (MC-18).

---

## Must never

| # | Mechanism |
| --- | --- |
| N1 | The loop's only database access is `TurnAgenda`, which has `find` and `get` and no write; the turn holds no other handle. MC-18 compares every table before and after move and cancel turns |
| N2 | `find` and `get` run in `withTenant(sessionTenantId)` under RLS as `fairy_app`; the eval's `fixedAgenda` never reaches the database. MC-03 seeds a second tenant's matching patient |
| N3 | Both queries filter `status = 'scheduled'`; the proposal's id is read again through `get` after the last provider call, so an appointment cancelled mid-turn is asked again |
| N4 | `foundLines` is the only path from an appointment to the provider and writes five fields; the facts block carries no appointments. MC-05 inspects every request the fake provider received |
| N5 | `checkMove` runs the booking's date checks on the move's date; `fromTheirWords` applies to `kind: 'move'` |
| N6 | The log line takes counts only (`searches`); metric attributes are `kind`, `change`, `origin`, `edited`; the tool result lives only in the request object of that turn |

---

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| The model ignores "say the time only when it stays" and keeps the old start | `prompt.ts` | A move saved at the wrong time | The edit screen shows "Era … → agora …" before Salvar; eval cases for "para sexta" without a time expect `question localStart` |
| An edit draft written before this slice has no `appointmentDay` | `src/client/features/appointment/draft.ts` | Its route cannot be opened for the sheet | Such a draft is read as no draft for the ask, which is what opening any other edit does to it today; it only exists in tabs open across the deploy |
| `runTurn` grows from one call to a loop | `src/server/features/assistant/turn.ts:154` | The budget, abort and usage counting get harder to follow | The loop keeps the single `call()` helper and the single timer; `turn.test.ts` covers 0, 1 and 3 searches, the cut to `outcome` and the budget across searches |
| The eval grows by 12+ cases and each case now makes 2 to 3 calls | `eval/cases.ts` | More spend per pull request against the US$5 eval limit | At about US$0.0025 a turn the set stays under US$0.50 a run |
| `changeStatus` answers `200` with no change on a resent tap | `appointment.service.ts:294` | A naive counter double-counts cancels | The counter is called after the `from === to` early return, so only real transitions count |

---

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| How the model finds the appointment | A `find_appointments` tool in the loop | The design's contract; the request names the patient in free text, and only the model reads which name it is |
| Where name matching runs | TypeScript after a range read, not SQL | One tested function, no `unaccent` extension, a few hundred rows at most |
| Who picks the choices for `appointmentId` | Fairy, from this turn's search | The model never offers an id Fairy did not read under the tenant |
| How cards get their data | `appointments` on the question outcome, outside the transcript | The tab draws cards without a second read; the transcript stays Fairy's terms (AD-027) |
| `tool_choice` | `any` with `disable_parallel_tool_use` while searches remain, then `outcome` only | One tool call per response keeps one `tool_result` per turn; Haiku 5.5 accepts forced tool choice |
