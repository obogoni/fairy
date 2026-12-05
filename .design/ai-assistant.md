# Assistant: appointments from a patient's WhatsApp message

| | |
|---|---|
| **Status** | confirmed by obogoni (project owner), 2026-12-05: AI-first input is committed as Fairy's product bet, for appointments, through any channel. obogoni chose the assistant shape over the lighter single-read shape the same day |
| **Ready to plan?** | 1 slice clear with defaults taken (Assistant). 3 wait on the screens design (Message box, Move and cancel, Screenshots). 1 waits on a spike (Share target) |
| **Blocks go-live** | Real patient messages wait on the retention answer from Anthropic, and on the dentist's terms and the international transfer naming Anthropic. Fake data does not wait |
| **Review** | Day 30 after Message box reaches the pilot dentist: obogoni (project owner) and the pilot dentist |

**How to read.** From Summary to Open is the design the team aligns on. Slices cuts the work: one section per slice, with its rules, its contract and the data that matters. The spec of each feature starts from its slice and details the rest against the code.

## Summary

Patients ask the pilot dentist for appointments mostly on WhatsApp, and Fairy's first version makes the dentist retype each request into the booking form. This adds an assistant: the dentist shares, pastes or screenshots the patient's message, the assistant reads it, asks for what is missing and proposes the booking, move or cancellation on Fairy's existing screens. The dentist confirms with one tap. The assistant never saves on its own, never messages patients and does not touch receipts or patient records.

1. The assistant proposes and the dentist's tap saves, through the endpoints the form already uses.
2. A conversation lives only in the browser tab. Neither Fairy nor the provider keeps it.
3. The assistant runs inside Fairy, and the provider sees the message plus only the agenda facts the assistant asks for.
4. Spend has a ceiling, and a fixed set of fake PT-BR messages gates every change to the assistant.

**What is expensive to get wrong:** sending patient messages to a provider outside Brazil. It changes the dentist's terms and the international transfer, and data sent cannot be recalled. Second, a wrong date saved without the dentist noticing: the patient arrives on the wrong day.

## Context and problem

**Where the project is.** In construction. All five first-version slices are merged. Go-live, the checklist before real patient data (#11), is open, so the pilot dentist has not booked a real appointment in Fairy yet.

**What this piece was promised to make possible.** On 2026-12-05 obogoni committed to AI-first input as what sets Fairy apart: the dentist states what happened, and Fairy fills the form. This design covers appointments only. Receipts and patient records are not designed yet: receipts in #12, patient records in #14.

**Where requests arrive.** Mostly as WhatsApp messages from patients, by obogoni's account of the pilot dentist. Nobody has observed it. The first version assumed the dentist books while talking to the patient.

**What the dentist does instead.** Today they write in a paper notebook. After go-live, they would read the WhatsApp message and type its patient name, place, date, time and length into the booking form.

**Why now rather than after the day-30 review.** The AI discovery ticket (#13) planned this for after the first version's day-30 review. obogoni moved it forward as the product bet. The cost of that choice: this design relieves the form before anyone has seen where the form is slow.

**What this reuses.** The booking and edit screens, their unsaved form kept in the tab, the submission id that stops a retry from booking twice, and the overlap warning. The constraints #13 collected about WhatsApp's platform also carry over. What stays out is #13's original idea, a WhatsApp number of Fairy's own.

## How we will know it worked

| What to watch | Target | How to measure |
|---|---|---|
| New bookings that start from an assistant proposal | at least 50%, by day 30 after Message box ships | counter of saved appointments by `origin` (Message box) |
| Proposals the dentist had to correct before saving | at most 20% of saved proposals | `edited` on the same counter |

**Signs it is going wrong:**

- proposals made but not saved (proposals counted by Assistant, minus saves from proposals)
- the dentist opens the plain booking form for messages the assistant could read
- turns slower than 10 s at the 90th percentile
- spend close to the monthly ceiling

## Scope

**In**

- book, move and cancel an appointment from a patient's message
- the message as pasted or typed text, as a screenshot, or shared from WhatsApp on Android
- questions from the assistant when something is missing, answered by the dentist in the same box
- the proposal opening the existing booking or edit screen, filled in
- a spend ceiling, the eval set, and the decision record that changes the patient-data rule

**Out**

| Left out | Why / where it lands |
|---|---|
| A WhatsApp number of Fairy's own | Meta becomes a second new subprocessor, WhatsApp's policy limits health data, and replies are priced per message (#13). Wins if the dentist will not leave WhatsApp |
| Messaging patients, a prepared confirmation reply included | the first version excludes messaging patients. A later candidate |
| Receipts, patient records, photos for a patient | #12 and #14 |
| "Faltou" (the no-show marker) from a message | no patient message asks for it |
| Saving without the dentist's tap | D1 (the assistant proposes, the dentist saves) |
| Voice | the phone keyboard's dictation already types into the box. Nothing to build |
| Sharing on iPhone | web apps installed on iOS cannot receive shares. Paste and screenshot cover it |
| Processing in Brazil | obogoni accepted an international transfer with limits, 2026-12-05 |

**Unchanged** (so nobody hunts):

- the rules of `POST /appointments` and `PATCH /appointments/{id}`: one submission makes one appointment, and an overlap warns and never refuses
- the fields of the booking and edit screens
- the guard that refuses any non-JSON request body
- the `appointments` table

## How it works

### Overview

```mermaid
flowchart LR
  W[Patient's WhatsApp message] -->|share, paste or screenshot| B[Message box, in the tab]
  B -->|turn: transcript + message| S[Assistant, in Fairy's server]
  S -->|tool loop| P[Claude API]
  S -->|reads under the tenant| D[(Postgres)]
  S -->|question or proposal| B
  B -->|opens, filled in| F[Booking or edit screen]
  F -->|dentist taps Salvar| A[Existing appointment endpoints]
```

The message box sends each turn to Fairy's server. The server runs the assistant's loop with the provider and reads the agenda for the signed-in tenant. A turn ends in a question, a proposal or nothing found. A proposal opens the screen the dentist already uses, and saving goes through the existing endpoints.

1. A patient asks for a time on WhatsApp.
2. The dentist shares the message to Fairy, or pastes it or a screenshot into the message box.
3. The assistant reads it, looks up the agenda, and asks for what is missing. A shared message often lacks the patient's name.
4. The proposal opens the booking or edit screen filled in, or the cancel confirmation.
5. The dentist checks and saves. The form's own rules apply, and the conversation ends.

### Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Reading: message sent
  Reading --> Asking: something missing
  Asking --> Reading: dentist answers
  Reading --> Proposed: proposal ready
  Reading --> Nothing: no request found
  Proposed --> Saved: dentist saves on the screen
  Proposed --> Discarded: dentist leaves without saving
  Saved --> [*]
  Discarded --> [*]
  Nothing --> [*]
```

This is the conversation, not a record: it exists only in the tab (D2). Each move into Reading is one turn, and only turns cost money. Saved is the existing save.

### Data model

No new records. The assistant reads three existing records under the signed-in tenant and writes none of them.

| Record | Role | New? | Detail in |
|---|---|---|---|
| `workplaces` | the names the assistant matches a place against | exists | [Assistant](#assistant) |
| `appointments` | searched by patient name and date to find what to move or cancel | exists | [Move and cancel](#move-and-cancel) |
| `tenants` | time zone and default appointment length | exists | [Assistant](#assistant) |

### Vocabulary

| Term | Means |
|---|---|
| **Assistant** | the AI that reads a patient's message and proposes an appointment change. It never saves |
| **Conversation** | one message and the questions and answers that follow it, until a save or a discard |
| **Turn** | one request from the message box and the assistant's answer to it |
| **Transcript** | the conversation so far, as the provider needs it; held by the tab and sent with each turn |
| **Proposal** | a booking, move or cancellation in the form's own fields, waiting for the dentist |
| **Message box** | where the dentist pastes, types or shares a message, and answers questions |

### Lighter alternative

One AI call reads the message and returns the form's fields. Fairy's code resolves the date, place and appointment, and the booking screen opens filled in. No conversation and no tools.

- **Why not now:** obogoni committed AI-first input as the product bet across actions, and receipts (#12) and records (#14) are meant to use the same assistant. A shared WhatsApp message usually lacks the patient's name, which takes a follow-up question.
- **When it wins:** most messages are answered in one turn, receipts and records drop out of the plan, or turns prove too slow or costly on the phone.
- **What this design does not survive:** a conversation that has to follow the dentist from phone to desktop, or survive a reload. Either needs the conversation stored, which reopens D2 (the conversation lives in the tab).

**Also seen, not candidates:** a loop hosted by the provider, such as Anthropic's Managed Agents, keeps session history on the provider's side and is not eligible for zero retention.

## Key decisions

These are the hard-to-reverse decisions. Slices cite them by code.

| | Decision | Slices it affects |
|---|---|---|
| D1 | The assistant proposes, the dentist saves | Assistant, Message box, Move and cancel |
| D2 | The conversation lives in the tab | Assistant, Message box, Share target |
| D3 | Anthropic is the only AI subprocessor | Assistant, Screenshots |
| D4 | The loop runs inside Fairy | Assistant, Move and cancel |
| D5 | The assistant answers in the form's terms | Assistant, Message box, Move and cancel |
| D6 | Spend has a ceiling | Assistant, Message box |
| D7 | A fixed eval gates the assistant | Assistant |
| D8 | Shared content never travels in a URL | Share target |

### D1 — The assistant proposes, the dentist saves

**Rule.** No tool the assistant can call writes anything. Every change is saved through `POST /appointments` or `PATCH /appointments/{id}`, after the dentist's tap, with the form's submission id and overlap confirmation.

**Consequence.** Text inside a patient's message can at most produce a wrong proposal the dentist sees before saving. The form's rules apply unchanged: one submission makes one appointment, and an overlap warns.

**Careful.** Do not add a saving tool to remove the tap. obogoni declined "save when sure" on 2026-12-05. The edited-proposals rate in "How we will know it worked" is the evidence that could reopen it.

### D2 — The conversation lives in the tab

**Rule.** The transcript is held in memory by the tab that started it, and is sent with each turn. Fairy's database, logs and metrics never hold message text. The provider is called without stored threads, sessions or batches. A conversation ends on save, discard, sign-out, reload or closing the tab.

**Consequence.** Fairy's server keeps no conversation state. This widens the first version's one exception to "patient data stays in the database", which allowed only an unsaved form in that tab. A conversation does not follow the dentist to another device.

**Careful.** A transcript arrives from the client, so it is untrusted. Tool results inside it are context for the model, never facts for the server (D5).

**Alternative.** A server-side conversation record that expires after a day. Wins if conversations must cross devices or survive a reload.

### D3 — Anthropic is the only AI subprocessor

**Rule.** Message text, screenshots and the agenda facts the assistant asks for may go to Anthropic's Claude API, called directly, and to no other AI provider. Agenda facts are workplace names, today's date and time zone, and the name, date, time, place and status of matching appointments. Patient phones and anything about sign-in never go.

**Consequence.** A decision record, ADR 0016, revises the first version's patient-data rule. Anthropic joins go-live's subprocessor list and international transfer (#11). Zero retention is requested from Anthropic.

**Alternative.** A provider that processes in Brazil. Wins if the legal review requires it. The Claude API offers inference anywhere or in the US only (read 2026-12-05).

### D4 — The loop runs inside Fairy

**Rule.** The assistant's tool loop runs in Fairy's server process. Every tool reads through the tenant transaction of the session that sent the turn. The provider never calls Fairy.

**Consequence.** Tenant isolation applies to the assistant unchanged. The VM only makes outbound calls, so the network needs no new rule.

### D5 — The assistant answers in the form's terms

**Rule.** A turn ends in one of three structured outcomes: a proposal, a question about one named field with optional choices, or nothing found. A proposal holds the fields of the booking or edit form and is shown only if it passes the same contract the form submits, apart from the fields the dentist still fills in. Ids in a proposal, for a workplace or an appointment, are re-read under the tenant before they are returned. Dates are the local date and clock time as agreed with the patient, as in the first version.

**Consequence.** The client words every question and label in PT-BR, so the rule that the server never sends UI text holds. The model's free text never reaches the screen, and text injected into a patient's message cannot speak to the dentist. The screen shows the weekday beside every proposed date.

### D6 — Spend has a ceiling

**Rule.** The provider workspace has a monthly spend limit, and each tenant has a daily turn cap. Past either one, the message box says the assistant is unavailable, and the form works as before.

**Consequence.** It keeps a property of the first version's fixed-price server: an attack can take Fairy down, but cannot raise the bill. The values are Assistant's defaults.

### D7 — A fixed eval gates the assistant

**Rule.** A versioned set of fake PT-BR WhatsApp messages, each with its expected outcome, must pass before any change to the assistant's instructions, tools or model merges. The bar is at least 90% of cases with every field right. Where the expected outcome is a question, a wrong date proposed instead fails the run. The model is the cheapest one that passes.

**Consequence.** The eval runs in CI when the assistant's instructions, tools or model change, with the provider key in a protected environment. Each run costs money and its result is recorded with the change. No real patient message enters the set, as with all test data.

### D8 — Shared content never travels in a URL

**Rule.** Text and images shared from Android's share menu reach the message box through the browser alone. They never appear in a URL and are never posted to Fairy's server as a form. The JSON-only guard stays.

**Consequence.** The share target is a POST handled in the browser by a service worker that keeps nothing. The first version's installable-app rule already lets a service worker cache only the app's own files.

**Careful.** The common examples use a GET share target, which puts the shared text in the URL. Do not copy them: patient data never goes in a URL.

## Open

What needs somebody to decide or act before this ships, each with an owner.

| Item | Where it stands | Blocks | Where |
|---|---|---|---|
| Zero retention from Anthropic, and the standard retention without it. Even with zero retention, flagged inputs may be kept up to 2 years | pending with obogoni: request through Anthropic sales, and read the commercial retention policy | go-live of Assistant and every slice after it | [Assistant](#assistant) |
| ADR 0016, and Anthropic named in the dentist's terms and the international transfer | pending with obogoni, with go-live's legal items (#11) | go-live of Assistant and every slice after it | [Assistant](#assistant) |
| Screens: message box, conversation, question choices, proposal, appointment choice, screenshot, assistant unavailable, share landing | needs design | the spec of Message box, Move and cancel, Screenshots | [Message box](#message-box) |
| Whether WhatsApp on Android shares a single text message to another app, and what arrives | spike | the spec of Share target | [Share target](#share-target) |
| Requests arriving mostly on WhatsApp is obogoni's account, not observed | pending with obogoni: ask the pilot dentist | nothing; the review reads it | [Context and problem](#context-and-problem) |
| Setting the workspace spend limit is described in Anthropic's API reference; the Console screen was not seen | not verified: obogoni checks in the Console | go-live of Assistant | [Assistant](#assistant) |

## Slices

| Slice | Delivers | Status |
|---|---|---|
| [Assistant](#assistant) | the turn endpoint, its tools, the ceiling, the eval and ADR 0016 | clear — 4 defaults taken; go-live waits on retention and terms |
| [Message box](#message-box) | booking from a pasted message, through the booking screen | design |
| [Move and cancel](#move-and-cancel) | moving and cancelling from a message | design |
| [Screenshots](#screenshots) | a screenshot read like a message | design |
| [Share target](#share-target) | Fairy in Android's share menu, opening the message box | spike |

**Order:** Assistant → Message box → Move and cancel → Screenshots → Share target. The screens design and the share spike can run alongside Assistant. Every slice deploys with fake data first.

**Already handled by existing code** (not a task):

- an overlapping proposal → the save's overlap warning
- a double tap or retry on save → the booking form's submission id
- an unsaved booking surviving the sign-in redirect → the form's tab storage
- undo after a cancel → the existing undo toast

**Left to the spec** (derivable from the repository, all as the appointment slice does them): module layout, Zod contracts in the shared folder, problem types, metric names starting with `fairy.`, log fields chosen one by one.

---

### Assistant

> **Delivers:** a turn endpoint that runs the assistant over the tenant's agenda and returns a question, a proposal or nothing found.
> **Status:** clear — 4 defaults taken; go-live waits on retention and terms · **Applies:** D1 (the assistant proposes, the dentist saves), D2 (the conversation lives in the tab), D3 (Anthropic is the only AI subprocessor), D4 (the loop runs inside Fairy), D5 (the assistant answers in the form's terms), D6 (spend has a ceiling), D7 (a fixed eval gates the assistant) · **Depends on:** nothing

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| A message asks for a time and every field is found | a booking proposal; nothing saved | `200` outcome `proposal` |
| Something required is missing, often the patient's name | one question about that field | `200` outcome `question`, with the field and any choices |
| No appointment request in the message ("obrigado!") | nothing proposed | `200` outcome `nothing` |
| The transcript names a workplace or appointment the tenant does not have | the id is dropped and the field is asked again | `200` outcome `question` |
| The tenant's daily cap is reached | the provider is not called | `429 too_many_requests` |
| Spend limit reached, provider refusal or timeout | nothing proposed; the message stays in the tab | `503 service_unavailable` |

**Contract**

`POST /assistant/turns` `{ transcript, message: { text?, image? } }` → `200 { transcript, outcome }` — Message box. `outcome` is `proposal` with `kind` (`book`, `move`, `cancel`) and form fields, `question` with `field` and `choices`, or `nothing`.

Provider: the Claude Messages API with tool use, called from the server with the key in `ANTHROPIC_API_KEY`. Production only: in `local` and `test` the provider is overridden, as Google sign-in is.

Metrics: turns by outcome, turn duration, and proposals made by kind. No attribute holds message text or an id.

**Alternatives considered**

- Ask the provider for structured JSON instead of a tool that returns the outcome — wins if the eval shows fewer malformed outcomes that way.

**Open — defaults taken**

1. Monthly spend limit. **Default: US$20.** About a third of the VM's monthly cost, and far above the pilot's expected use at list prices.
2. Daily turn cap per tenant. **Default: 100.** A busy day is about 20 requests.
3. Model. **Default: the cheapest that passes the eval, starting the comparison with Claude Haiku 5.5.** Prices per million tokens differ 40-fold across the current range.
4. Turn timeout. **Default: 30 s.** Past it the dentist uses the form.

---

### Message box

> **Delivers:** the dentist pastes or types a message, answers questions, and saves a booking proposal through the booking screen.
> **Status:** design · **Applies:** D1 (the assistant proposes, the dentist saves), D2 (the conversation lives in the tab), D5 (the assistant answers in the form's terms), D6 (spend has a ceiling) · **Depends on:** Assistant · **Screens:** to be drawn, see Open

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| The dentist pastes a message on Hoje or the week | a turn starts and the box shows it is reading | — |
| The assistant asks a question | choices as taps, or a typed answer in the same box | — |
| A booking proposal arrives | the booking screen opens filled in, with a new submission id and the weekday beside the date | — |
| The dentist saves the proposal | saved by the existing endpoint, counted as from the assistant, with whether a field changed | `201` |
| The dentist leaves the screen without saving | the conversation ends; nothing saved | — |
| The assistant is unavailable or capped | the message stays in the box, with a link to the plain form | — |

**Contract**

`POST /appointments` gains an optional `origin` `{ kind: 'assistant', edited }` — counted in metrics, never stored. `PATCH /appointments/{id}` gains the same field.

**Needs design**

- Design: the message box on Hoje and the week, the conversation, question choices, the proposal hand-off, and the assistant unavailable. At phone and desktop widths, as the agenda screens were drawn.

---

### Move and cancel

> **Delivers:** a patient's request to change or cancel opens the edit screen filled in, or the cancel confirmation.
> **Status:** design · **Applies:** D1 (the assistant proposes, the dentist saves), D4 (the loop runs inside Fairy), D5 (the assistant answers in the form's terms) · **Depends on:** Message box · **Screens:** to be drawn, see Open

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| One upcoming scheduled appointment matches the name | the edit screen opens with the new date and time | outcome `proposal`, `kind: move` |
| Several match | a question listing them by name, day, time and place | outcome `question` |
| None match | a question asking which appointment, with a link to the agenda | outcome `question` |
| The patient cancels | the appointment screen opens on the cancel confirmation; undo as today | outcome `proposal`, `kind: cancel` |
| The match is cancelled, missed or past | not offered: only a scheduled appointment moves or is cancelled, as in the first version | — |

**Alternatives considered**

- Searching every appointment, not only upcoming ones — wins if patients reschedule appointments that already passed.

**Open — defaults taken**

1. How far ahead the search looks. **Default: 42 days, the longest range the agenda reads.** It keeps one query shape.

**Needs design**

- Design: choosing among matching appointments, and the hand-off to the edit screen and the cancel confirmation.

---

### Screenshots

> **Delivers:** a screenshot of a WhatsApp chat is read like a pasted message.
> **Status:** design · **Applies:** D3 (Anthropic is the only AI subprocessor) · **Depends on:** Message box · **Screens:** to be drawn, see Open

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| A screenshot of a chat | read like text; the contact name in the chat's header is proposed as the patient name | as Assistant |
| An image that is not a chat | nothing proposed | outcome `nothing` |
| A large photo | reduced in the browser before it is sent | — |

**Contract**

`POST /assistant/turns` carries the image base64-encoded inside the JSON body. That route alone takes a larger body; every other route keeps its limit.

**Open — defaults taken**

1. Size sent. **Default: longest edge 1,568 px, JPEG, under 2 MB.** Larger images cost more without reading better.
2. Images in the transcript. **Default: kept in the tab's memory and sent again on later turns of the same conversation.** A conversation is short.

**Needs design**

- Design: attaching a screenshot in the message box.

---

### Share target

> **Delivers:** Fairy appears in Android's share menu, and sharing from WhatsApp opens the message box with the content.
> **Status:** spike · **Applies:** D2 (the conversation lives in the tab), D8 (shared content never travels in a URL) · **Depends on:** Screenshots

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| Text shared from WhatsApp | Fairy opens on the message box and the first turn starts | — |
| A screenshot shared from the gallery | as Screenshots | — |
| The dentist is signed out | sign in first; the shared content is gone and the box asks to share again | — |
| Fairy not installed | not in the share menu: Chrome lists only installed apps | — |

**Spike**

- Spike: does WhatsApp on Android share a single text message to another app, and what arrives (the text, the sender's name)? Can a service worker hand the shared content to the page with nothing stored on the device? If text sharing is missing, the slice covers screenshots only and paste stays the text path. Stops once both are answered on the pilot's phone model, with fake messages.

## References

- [First-version design](first-version.md) — the patient-data rule, the clock-time rule, one submission per appointment, overlaps that warn, the fixed-price server and the installable app.
- AI discovery ticket, #13 — the original WhatsApp idea and the constraints read on 2026-11-22.
- Patient records discovery ticket, #14, and receipts discovery ticket, #12 — what the assistant may later read.
- Go-live checklist, #11 — subprocessors, international transfer, terms.
- [Data residency](https://platform.claude.com/docs/en/manage-claude/data-residency), read 2026-12-05 — inference anywhere or in the US only.
- [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention), read 2026-12-05 — zero retention through Anthropic sales; flagged inputs kept up to 2 years. The commercial retention policy it points to was not read.
- [Spend limits](https://platform.claude.com/docs/en/api/beta/organization/spend_limits), seen through search 2026-12-05 — monthly workspace limits. Not read in full.
- [share_target on MDN](https://developer.mozilla.org/en-US/docs/Web/Manifest/Reference/share_target) and [web.dev OS integration](https://web.dev/learn/pwa/os-integration), seen through search 2026-12-05 — POST needed for files and handled by a service worker; installation required; iOS cannot receive shares. Chrome's own page could not be fetched from this session.
- [Strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use) — tool inputs constrained to the schema.
- [CADE and WhatsApp's AI policy](https://techcrunch.com/2026/03/06/after-europe-whatsapp-will-let-rival-ai-companies-offer-chatbots-in-brazil/), seen through search 2026-12-05 — why Fairy's own WhatsApp number stays out of this round.
