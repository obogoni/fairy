# Assistant: appointments from a patient's WhatsApp message

| | |
|---|---|
| **Status** | confirmed by obogoni (project owner), 2026-12-05: AI-first input is committed as Fairy's product bet, for appointments, through any channel. obogoni chose the assistant shape over the lighter single-read shape the same day |
| **Ready to plan?** | 4 slices clear (Assistant with defaults taken; Message box, Move and cancel and Screenshots with their screens [drawn](../docs/design/assistant-screens/README.md)). 1 waits on a spike (Share target) |
| **Blocks go-live** | Real patient messages wait on Anthropic's retention answer, and on the dentist's terms and the international transfer naming Anthropic. Fake data does not wait |
| **Review** | Day 30 after the pilot dentist first uses Message box with real data: obogoni (project owner) and the pilot dentist |

**How to read.** From Summary to Open is the design the team aligns on. Slices cuts the work: one section per slice, with its rules, its contract and the data that matters. The spec of each feature starts from its slice and details the rest against the code.

## Summary

Patients ask the pilot dentist for appointments mostly on WhatsApp, and Fairy's first version makes the dentist retype each request into the booking form. This adds an assistant: the dentist writes the request in their own words, or shares, pastes or screenshots the patient's message, and the assistant reads it, asks for what is missing and proposes a booking, move or cancellation on Fairy's existing screens. The dentist confirms with a tap. The assistant never saves on its own, never messages patients and does not touch receipts or patient records.

1. The assistant proposes, and the dentist's tap saves through the endpoints the form already uses.
2. A conversation lives only in the browser tab. Fairy stores none of it, and the provider is asked to keep nothing.
3. The assistant runs inside Fairy. The provider sees the message plus only the agenda facts the assistant asks for.
4. Spend has a ceiling, and a fixed set of fake PT-BR messages gates every change to the assistant.

**What is expensive to get wrong:** sending patient messages to a provider outside Brazil. It changes the dentist's terms and the international transfer, and data sent cannot be recalled. Second, a wrong date saved unnoticed: the patient arrives on the wrong day.

## Context and problem

**Where the project is.** In construction. All five first-version slices are merged. Go-live, the checklist before real patient data (#11), is open, so the pilot dentist has not booked a real appointment in Fairy yet.

**What this piece was promised to make possible.** On 2026-12-05 obogoni committed to AI-first input as what sets Fairy apart: the dentist states what happened, and Fairy fills the form. This design covers appointments. Receipts (#12) and patient records (#14) are not designed yet.

**Where requests arrive.** Mostly as WhatsApp messages from patients, by obogoni's account of the pilot dentist. Nobody has observed it.

**What the dentist does instead.** Today they write in a paper notebook. After go-live they would read each WhatsApp message and type its name, place, date, time and length into the booking form.

**Why now rather than after the day-30 review.** The AI discovery ticket (#13) planned this for after the first version's day-30 review, and obogoni moved it forward as the product bet. The cost of that choice: this relieves the form before anyone has seen where the form is slow.

**What this reuses.** The booking and edit screens, the tab's unsaved booking form, the submission id that stops a retried booking from saving twice, and the overlap warning. What stays out is #13's original idea, a WhatsApp number of Fairy's own.

## How we will know it worked

| What to watch | Target | How to measure |
|---|---|---|
| New bookings that start from an assistant proposal | at least 50%, by the review | new counter of saved appointments, split by whether the save came from a proposal ([Message box](#message-box)) |
| Proposals the dentist corrected before saving | at most 20% of saved proposals | whether a field changed, on the same counter |

**Signs it is going wrong:**

- proposals made but not saved (proposals counted by Assistant, minus saves from proposals)
- the dentist opening the plain booking form for messages the assistant could read
- turns slower than 10 s at the 90th percentile
- spend close to the monthly ceiling

## Scope

**In**

- book, move and cancel an appointment from the dentist's own words or a patient's message
- the request as text the dentist writes or pastes, as a screenshot, or shared from WhatsApp on Android
- questions from the assistant, answered by the dentist in the same box
- the proposal opening the existing booking, edit or appointment screen, filled in
- a spend ceiling, the eval set, and the decision record that revises the patient-data rule

**Out**

| Left out | Why / where it lands |
|---|---|
| A WhatsApp number of Fairy's own | Meta becomes a second new subprocessor, WhatsApp's policy limits health data, and replies are priced per message (#13). Wins if the dentist will not leave WhatsApp |
| Messaging patients, a prepared reply included | the first version excludes messaging patients |
| Receipts, patient records, photos for a patient | #12 and #14 |
| "Faltou" (the no-show marker) from a message | no patient message asks for it |
| Saving without the dentist's tap | D1 (the assistant proposes, the dentist saves) |
| Voice | the phone keyboard's dictation already types into the box |
| Sharing on iPhone | installed web apps on iOS cannot receive shares; paste and screenshot cover it |
| Processing in Brazil | obogoni accepted an international transfer with limits, 2026-12-05 |

**Unchanged** (so nobody hunts):

- the rules of `POST /appointments` and `PATCH /appointments/{id}`: one submission makes one booking, an overlap warns and never refuses, only a scheduled appointment moves or is cancelled
- the fields of the booking and edit screens, and "Cancelar consulta" with its undo
- the guard that refuses any non-JSON request body
- the `appointments` table

## How it works

### Overview

```mermaid
flowchart LR
  W[Patient's WhatsApp message] -->|share, paste or screenshot| B[Message box, in the tab]
  T[Dentist's own words] -->|typed| B
  B -->|turn: transcript + message| S[Assistant, in Fairy's server]
  S -->|tool loop| P[Claude API]
  S -->|reads under the tenant| D[(Postgres)]
  S -->|question, proposal or nothing found| B
  B -->|book or move: filled in| F[Booking or edit screen]
  B -->|cancel| C[Appointment screen]
  F -->|dentist taps Salvar| A[Existing appointment endpoints]
  C -->|dentist taps Cancelar consulta| A
```

The server runs the assistant's loop with the provider and reads the agenda for the signed-in tenant. A proposal opens a screen the dentist already uses, and saving goes through the existing endpoints.

1. A patient asks for a time, on WhatsApp or in person.
2. The dentist writes the request in the message box ("marcar Pedro quinta às 15h"), or shares the patient's message to Fairy, or pastes it or a screenshot.
3. The assistant reads it, looks up the agenda and asks for what is missing. A shared message often lacks the patient's name.
4. The proposal opens the booking or edit screen filled in, or the appointment to cancel.
5. The dentist checks and taps. The screen's own rules apply.

### Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Reading: message sent
  Reading --> Asking: something missing
  Asking --> Reading: dentist answers
  Reading --> Proposed: proposal ready
  Reading --> Nothing: no request found
  Reading --> Unavailable: cap, limit or provider failure
  Proposed --> [*]: handed to the screen
  Asking --> [*]: abandoned
  Nothing --> [*]
  Unavailable --> [*]
```

This is the conversation, not a record: it exists only in the tab's memory (D2), so reload, sign-out or closing the tab also ends it. Each move into Reading is one turn, and only turns cost money. A proposal handed to the booking or edit screen becomes that screen's unsaved form, kept as today's form is.

### Data model

No new records. The assistant reads existing records under the signed-in tenant and writes none.

| Record | Role | New? | Detail in |
|---|---|---|---|
| `workplaces` | the names the assistant matches a place against | exists | [Assistant](#assistant) |
| `tenants` | time zone and default appointment length | exists | [Assistant](#assistant) |
| `appointments` | searched by patient name to find what to move or cancel | exists | [Move and cancel](#move-and-cancel) |

### Vocabulary

| Term | Means |
|---|---|
| **Assistant** | the AI that reads a patient's message and proposes an appointment change. It never saves |
| **Conversation** | one request or message and the questions and answers that follow, until a proposal or until abandoned |
| **Turn** | one request from the message box and the assistant's answer |
| **Transcript** | the conversation so far, as the provider needs it; held by the tab and sent with each turn |
| **Proposal** | a booking, move or cancellation in the form's own fields, waiting for the dentist |
| **Message box** | where the dentist writes a request, pastes or shares a patient's message, and answers questions |

### Lighter alternative

One AI call reads the message and returns the form's fields. Fairy's code resolves date, place and appointment, and the booking screen opens filled in. No conversation and no tools.

- **Why not now:** obogoni committed AI-first input across actions, and receipts (#12) and records (#14) are meant to use the same assistant. A shared message usually lacks the patient's name, which takes a follow-up question.
- **When it wins:** most messages finish in one turn, receipts and records leave the plan, or turns prove too slow or costly on the phone.
- **What this design does not survive:** a conversation that must follow the dentist from phone to desktop, or survive a reload. Either needs it stored, which reopens D2 (the conversation lives in the tab).

**Also seen, not a candidate:** a loop hosted by the provider, such as Anthropic's Managed Agents, keeps session history on the provider's side and is not eligible for zero retention.

## Key decisions

These are the hard-to-reverse decisions. Slices cite them by code.

| | Decision | Slices it affects |
|---|---|---|
| D1 | The assistant proposes, the dentist saves | Assistant, Message box, Move and cancel |
| D2 | The conversation lives in the tab | Assistant, Message box, Screenshots, Share target |
| D3 | Anthropic is the only AI subprocessor | Assistant, Screenshots |
| D4 | The loop runs inside Fairy | Assistant, Move and cancel |
| D5 | The assistant answers in the form's terms | Assistant, Message box, Move and cancel |
| D6 | Spend has a ceiling | Assistant, Message box |
| D7 | A fixed eval gates the assistant | Assistant |
| D8 | Shared content never travels in a URL | Share target |

### D1 — The assistant proposes, the dentist saves

**Rule.** No tool the assistant can call writes anything. A change is saved only when the dentist taps on the booking, edit or appointment screen, through `POST /appointments` or `PATCH /appointments/{id}` with that screen's own guards.

**Consequence.** Text inside a patient's message can at most produce a wrong proposal the dentist sees. The first version's rules apply unchanged.

**Careful.** Do not add a saving tool to remove the tap. obogoni declined "save when sure" on 2026-12-05; the corrected-proposals rate is the evidence that could reopen it.

### D2 — The conversation lives in the tab

**Rule.** The transcript is held in the memory of the tab that started it and sent with each turn. Fairy's database, logs and metrics never hold message text. The provider is called without stored threads, sessions or batches.

**Consequence.** The server keeps no conversation. This adds a third exception to the first version's rule that patient data stays in the database, beside the unsaved form and the phone link.

**Careful.** A transcript arrives from the client, so it is untrusted: what it says about the agenda is context for the model, never fact for the server (D5).

**Alternative.** A server-side conversation record that expires after a day. Wins if conversations must cross devices or survive a reload.

### D3 — Anthropic is the only AI subprocessor

**Rule.** The patient's message, its screenshot, and the agenda facts the assistant asks for may go to Anthropic's Claude API, called directly, and to no other AI provider. Agenda facts are workplace names, today's date and time zone, and the name, date, time, place and status of matching appointments. Fairy never adds a patient phone or anything about sign-in; a phone already in the message goes as part of it.

**Consequence.** [ADR 0020](../docs/adr/0020-anthropic-as-the-assistants-provider.md) revises the first version's patient-data rule. Anthropic joins go-live's subprocessors and international transfer (#11), and zero retention is requested from Anthropic.

**Alternative.** A provider that processes in Brazil. Wins if the legal review requires it. The Claude API offers inference anywhere or in the US only (read 2026-12-05).

### D4 — The loop runs inside Fairy

**Rule.** The tool loop runs in Fairy's server process. Each tool call reads in its own short tenant transaction, for the session that sent the turn. No transaction stays open while the provider is called. The provider never calls Fairy.

**Consequence.** Tenant isolation applies to the assistant unchanged, and the VM only makes outbound calls. A slow provider never holds one of the pool's few connections.

### D5 — The assistant answers in the form's terms

**Rule.** A turn ends in a proposal, a question about one named field with optional choices, or nothing found. A proposal holds the form's fields and is returned only if it passes the contract that form submits, apart from fields the dentist still fills. Ids in a proposal are re-read under the tenant before they are returned. Dates are the local date and clock time agreed with the patient, as in the first version.

**Consequence.** The client words every question in PT-BR, so the server still never sends UI text. The model's free text never reaches the screen, and text injected into a message cannot speak to the dentist. Every proposed date shows its weekday.

### D6 — Spend has a ceiling

**Rule.** The provider workspace has a monthly spend limit, and each tenant has a daily turn cap. Past either, the message box says the assistant is unavailable, and the form works as before.

**Consequence.** The first version's fixed-price server meant an attack could take Fairy down but not raise the bill. Now it can raise the bill by at most the monthly limit. The values are Assistant's defaults.

### D7 — A fixed eval gates the assistant

**Rule.** A versioned set of fake PT-BR WhatsApp messages, each with its expected outcome, must pass before a change to the assistant's instructions, tools or model merges. The bar is 90% of cases with every field right, and no wrong date proposed where a question was expected. The model is the cheapest that passes among those eligible for zero retention, so models that require 30-day retention are out (D2).

**Consequence.** The eval runs in CI against the real provider, with its own key and spend limit, separate from production's. Each run costs money and its result is recorded with the change. No real patient message enters the set.

### D8 — Shared content never travels in a URL

**Rule.** Text and images shared from Android's share menu reach the message box through the browser alone. They never appear in a URL and are never posted to Fairy's server as a form. The JSON-only guard stays.

**Consequence.** The share target is a POST handled in the browser by a service worker that keeps nothing, which the first version's installable-app rule allows.

**Careful.** The common examples use a GET share target, which puts the shared text in the URL. Do not copy them.

## Open

What needs somebody before this ships, each with an owner.

| Item | Where it stands | Blocks | Where |
|---|---|---|---|
| Zero retention from Anthropic, and the standard retention without it. Even with zero retention, flagged inputs may be kept up to 2 years | pending with obogoni: ask Anthropic sales, and read the commercial retention policy | go-live of every slice | [Assistant](#assistant) |
| ADR 0020 is written; Anthropic in the dentist's terms and the international transfer | pending with obogoni, with go-live's legal items (#11) | go-live of every slice | [Assistant](#assistant) |
| Screens: message box, conversation, question choices, proposal hand-off, choosing an appointment, attaching a screenshot, assistant unavailable, share landing | drawn in [Assistant screens](../docs/design/assistant-screens/README.md), for review; obogoni with Claude Design (#39) | the spec of Message box, Move and cancel, Screenshots, Share target | [Message box](#message-box) |
| Whether WhatsApp on Android shares one text message to another app, and what arrives | spike (#40) | the spec of Share target | [Share target](#share-target) |
| Requests arriving mostly on WhatsApp is obogoni's account, not observed | pending with obogoni: ask the pilot dentist | nothing; the review reads it | [Context and problem](#context-and-problem) |
| The workspace spend limit was seen in Anthropic's API reference, not in the Console | not verified: obogoni checks in the Console | go-live of every slice | [Assistant](#assistant) |

## Slices

| Slice | Delivers | Status |
|---|---|---|
| [Assistant](#assistant) | the turn endpoint for bookings, its tools, the ceiling, the eval and ADR 0020 | built in #41; go-live waits on retention and terms |
| [Message box](#message-box) | booking from a written request or a pasted message, through the booking screen | built in #42; go-live waits on retention and terms |
| [Move and cancel](#move-and-cancel) | moving and cancelling from a request or a message | clear — screens drawn |
| [Screenshots](#screenshots) | a screenshot read like a message | clear — screens drawn |
| [Share target](#share-target) | Fairy in Android's share menu, opening the message box | spike — screens drawn |

**Order:** Assistant → Message box → Move and cancel → Screenshots → Share target. The screens design and the share spike can run alongside Assistant. Every slice deploys with fake data first.

**Already handled by existing code** (not a task):

- an overlapping proposal → the overlap warning on save
- a double tap or retry on a booking → the booking form's submission id
- a cancel by mistake → the existing undo
- a proposal left unsaved on the booking or edit screen → the tab's unsaved form, until save, sign-out or closing the tab

**Left to the spec** (derivable from the repository, all as the appointment slice does them): module layout, Zod contracts in the shared folder, problem types, log fields chosen one by one. Metric names follow observability.md.

---

### Assistant

> **Delivers:** a turn endpoint that reads a message against the tenant's workplaces and settings and returns a booking proposal, a question or nothing found.
> **Status:** built in #41; go-live waits on retention and terms · **Applies:** D1 (the assistant proposes, the dentist saves), D2 (the conversation lives in the tab), D3 (Anthropic is the only AI subprocessor), D4 (the loop runs inside Fairy), D5 (the assistant answers in the form's terms), D6 (spend has a ceiling), D7 (a fixed eval gates the assistant) · **Depends on:** nothing

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| A message asks for a time and every field is found | a booking proposal; nothing saved | `200` outcome `proposal` |
| A required field is missing, often the patient's name | one question about that field | `200` outcome `question` |
| No appointment request in the message ("obrigado!") | nothing proposed | `200` outcome `nothing` |
| The transcript names a workplace the tenant does not have | the id is dropped and the field asked again | `200` outcome `question` |
| The tenant's daily cap is reached | the provider is not called | `429 too_many_requests` |
| Monthly limit reached, provider refusal or timeout | nothing proposed; the message stays in the tab | `503 service_unavailable` |

**Contract**

`POST /assistant/turns` `{ transcript, message: { text } }` → `200 { transcript, outcome }` — Message box. `outcome` is `proposal` with `kind: 'book'` and the booking fields, `question` with `field` and `choices`, or `nothing`.

Provider: the Claude Messages API with tool use, key in `ANTHROPIC_API_KEY`. Integration tests override it, as tests do with providers outside Fairy's control. `local` uses a developer key when one is set, otherwise the assistant is unavailable. The eval job uses its own key in its own GitHub environment. The environments convention gains these rows.

Metrics: turns by outcome, turn duration, proposals by kind. No attribute holds message text or an id.

**Alternatives considered**

- Structured JSON output instead of a tool that returns the outcome — wins if the eval shows fewer malformed outcomes that way.

**Open — defaults taken**

1. Monthly spend limit. **Default: US$5 for production, US$5 for the eval.** Together under the VM's worst-case R$ 56,75 a month; a model that passes the eval but would exceed it goes back to obogoni.
2. Daily turn cap per tenant. **Default: 50, counted in the server's memory.** A busy day is about 20 requests of one or two turns. At about US$0.0025 a turn (Claude Haiku 5.5, about 20,000 input tokens across a turn's calls), a tenant at the cap for a month spends about US$3.90, under the US$5 limit. The limit is shared by every tenant, so a second dentist reopens both values. A deploy resets the count, and the monthly limit stays the hard bound.
3. Model. **Default: the cheapest that passes the eval and is eligible for zero retention, starting with Claude Haiku 5.5.** Prices per million tokens differ 40-fold across the current models.
4. Turn timeout. **Default: 30 s.** Past it, the dentist uses the form.

---

### Message box

> **Delivers:** the dentist pastes or types a message, answers questions, and saves a booking proposal on the booking screen.
> **Status:** built in #42; go-live waits on retention and terms · **Applies:** D1 (the assistant proposes, the dentist saves), D2 (the conversation lives in the tab), D5 (the assistant answers in the form's terms), D6 (spend has a ceiling) · **Depends on:** Assistant · **Screens:** [drawn](../docs/design/assistant-screens/README.md#screens-by-state)

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| The dentist writes a request or pastes a message on Hoje or the week | a turn starts and the box shows it is reading | — |
| The assistant asks a question | choices as taps, or a typed answer in the same box | — |
| A booking proposal arrives | the booking screen opens filled in, with the weekday beside the date and a new submission id | — |
| An unsaved booking is already in the tab | the dentist chooses to replace it with the proposal or keep it; nothing they typed is lost silently | — |
| The dentist saves it | saved by the existing endpoint and counted as from a proposal, with whether a field changed | `201` |
| The assistant is unavailable or capped | the message stays in the box, with a link to the plain form | — |

**Contract**

`POST /appointments` gains an optional `origin` `{ kind: 'assistant', edited }`. It feeds a new saved-appointments counter, `fairy.appointment.bookings`, and is never stored. `PATCH /appointments/{id}` gains it in [Move and cancel](#move-and-cancel), with its first caller (AD-035).

**Needs design**

- Design: the message box on Hoje and the week, the conversation, question choices, the hand-off to the booking screen, and the assistant unavailable. At phone and desktop widths, as the agenda screens were drawn. **Drawn:** [Assistant screens](../docs/design/assistant-screens/README.md), screens 01–09 and 15–17. Writing a request comes first; pasting and screenshots are shortcuts in the same box, and its help text is fixed, not generated.

---

### Move and cancel

> **Delivers:** a patient's request to change or cancel opens the edit screen filled in, or the appointment with "Cancelar consulta" at hand.
> **Status:** clear — screens drawn · **Applies:** D1 (the assistant proposes, the dentist saves), D4 (the loop runs inside Fairy), D5 (the assistant answers in the form's terms) · **Depends on:** Message box · **Screens:** [drawn](../docs/design/assistant-screens/README.md#screens-by-state)

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| One scheduled appointment matches the name | the edit screen opens with the new date and time | outcome `proposal`, `kind: 'move'` |
| An unsaved edit is already in the tab | as in Message box: the dentist chooses to replace it or keep it | — |
| Several match | a question listing them by name, day, time and place | outcome `question` |
| None match | a question asking which appointment, with a link to the agenda | outcome `question` |
| The patient cancels | the appointment screen opens; the dentist taps "Cancelar consulta", with undo as today | outcome `proposal`, `kind: 'cancel'` |
| The match is cancelled or missed | not offered: only a scheduled appointment moves or is cancelled | — |

**Contract**

The turn's outcome gains `kind: 'move'` and `kind: 'cancel'`, with the appointment's id. The assistant gains a tool that searches the tenant's appointments by name. `PATCH /appointments/{id}` gains the optional `origin` `{ kind: 'assistant', edited }` that Message box added to `POST /appointments` (AD-035).

**Open — defaults taken**

1. Search range. **Default: today to 42 days ahead, the longest range the agenda reads.** Patients reschedule what is coming.

**Needs design**

- Design: choosing among matching appointments, and the hand-off to the edit and appointment screens. **Drawn:** [Assistant screens](../docs/design/assistant-screens/README.md), screens 10–13.

---

### Screenshots

> **Delivers:** a screenshot of a WhatsApp chat is read like a pasted message.
> **Status:** clear — screens drawn · **Applies:** D2 (the conversation lives in the tab), D3 (Anthropic is the only AI subprocessor) · **Depends on:** Message box · **Screens:** [drawn](../docs/design/assistant-screens/README.md#screens-by-state)

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| A screenshot of a chat | read like text; the contact name in the chat's header is proposed as the patient name | as Assistant |
| An image that is not a chat | nothing proposed | outcome `nothing` |
| A large photo | reduced in the browser before it is sent | — |

**Contract**

The turn's `message` gains `image`, base64 inside the JSON body. That route alone takes a larger body; every other route keeps its limit.

**Open — defaults taken**

1. Size sent. **Default: longest edge within the chosen model's image limit, JPEG, under 2 MB, and the eval sets the size.** Larger images cost more tokens; the eval shows where reading stops improving.
2. Images in the transcript. **Default: kept in the tab's memory and sent again on later turns of the conversation.** Conversations are short.

**Needs design**

- Design: attaching a screenshot in the message box. **Drawn:** [Assistant screens](../docs/design/assistant-screens/README.md), screen 14.

---

### Share target

> **Delivers:** Fairy appears in Android's share menu, and sharing from WhatsApp opens the message box with the content.
> **Status:** spike · **Applies:** D2 (the conversation lives in the tab), D8 (shared content never travels in a URL) · **Depends on:** Screenshots · **Screens:** share landing, [drawn](../docs/design/assistant-screens/README.md#screens-by-state)

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| Text shared from WhatsApp | Fairy opens on the message box and the first turn starts | — |
| A screenshot shared from the gallery | as Screenshots | — |
| The dentist is signed out | sign in first; the shared content is gone and the box asks to share again | — |
| Fairy not installed | not in the share menu: Chrome lists only installed apps | — |

**Spike**

- Spike: does WhatsApp on Android share one text message to another app, and what arrives (the text, the sender's name)? Can a service worker hand the shared content to the page with nothing stored on the device? Without text sharing, the slice covers screenshots only and paste stays the text path. Stops once both are answered on the pilot's phone model, with fake messages.

## References

- [First-version design](first-version.md) — the patient-data rule and its exceptions, clock time as agreed, one submission per booking, overlaps that warn, the fixed-price server, the installable app.
- AI discovery ticket, #13 — the original WhatsApp idea and its constraints, read 2026-11-22.
- Receipts discovery, #12, and patient records discovery, #14 — what the assistant may later handle.
- Go-live checklist, #11 — subprocessors, international transfer, terms.
- [Data residency](https://platform.claude.com/docs/en/manage-claude/data-residency), read 2026-12-05 — inference anywhere or in the US only.
- [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention), read 2026-12-05 — zero retention through Anthropic sales; flagged inputs kept up to 2 years. The commercial retention policy it points to was not read.
- [Spend limits](https://platform.claude.com/docs/en/api/beta/organization/spend_limits), seen through search 2026-12-05 — monthly workspace limits. Not read in full.
- [share_target on MDN](https://developer.mozilla.org/en-US/docs/Web/Manifest/Reference/share_target) and [web.dev OS integration](https://web.dev/learn/pwa/os-integration), seen through search 2026-12-05 — POST for files, handled by a service worker; installation required; iOS cannot receive shares. Chrome's own page could not be fetched from this session.
- [CADE and WhatsApp's AI policy](https://techcrunch.com/2026/03/06/after-europe-whatsapp-will-let-rival-ai-companies-offer-chatbots-in-brazil/), seen through search 2026-12-05 — why Fairy's own WhatsApp number stays out.
