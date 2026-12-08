# Assistant

**Approved**: 2026-12-08 - user: "Yes, the limits are set. Staging environment name is okay. Just approve the plans. We're not going to implement it now."

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

Patients ask the pilot dentist for appointments mostly on WhatsApp, by obogoni's account (not observed). Fairy's only way to book is the booking form, so the dentist has to read each message and retype the name, place, date, time and length. obogoni has committed to AI-first input as Fairy's product bet (2026-12-05): the dentist says what happened and Fairy fills the form. Nothing in Fairy can read a request today, so the Message box (#42), Move and cancel (#43), Screenshots (#44) and Share target (#45) slices have nothing to call.

Evidence: issue #41 and the design's [Assistant](../../../.design/ai-assistant.md#assistant) section, with D1-D7. Nothing has been measured, and the pilot dentist has not booked a real appointment yet (go-live #11 is open). What makes a mistake expensive is the design's own list: patient messages sent to a provider outside Brazil, and a wrong date saved without anyone noticing.

When this ships, a signed-in dentist's client can send a request ("marcar Pedro quinta às 15h", or a pasted patient message) to `POST /assistant/turns` and get back one of three answers in the booking form's own terms: a booking proposal, one question about a missing field, or nothing found. Nothing is saved, and no message text is stored or logged. A fixed eval of fake PT-BR messages must pass before any change to the assistant merges. The work deploys to production with fake data only. Nobody can use it from a screen until Message box ships.

## Shape

This reuses `SessionGuard`, `@TenantId()`, `TenantDb.withTenant`, `ZodValidationPipe`, `ProblemFilter`, `NoStoreInterceptor`, the `CLOCK` provider, the tenant's settings (`timeZone`, `defaultDurationMinutes`), `WorkplaceService`'s list of active workplaces, the booking form's field schemas in `src/shared/appointment.ts`, the existing problem types `too_many_requests` (429) and `service_unavailable` (503), and the metrics and logging setups. It does not touch `POST /appointments` or `PATCH /appointments/{id}`.

Every rule that decides what the caller gets runs in `AssistantService` and in the shared Zod schemas, where Vitest integration tests against real Postgres reach it with the provider replaced by a fake, as tests already replace Google. The rules are: validating the transcript, the daily cap, the 30 s budget, checking a proposal against the booking fields, dropping unknown or archived workplaces, refusing past dates, the today's-weekday question, and filtering choices. Unit tests reach whatever is pure. How well the model reads messages is the eval's job (S4), not the integration tests'.

1. in: `POST /assistant/turns` `{ transcript, message }` -> `AssistantController` (new) - validates with the shared schema (door 2). An answer of the wrong shape or size is `400`
2. `AssistantService` (new) -> `TenantDb.withTenant` (exists) - one short transaction reads the tenant's `timeZone`, `defaultDurationMinutes` and active workplaces (`WorkplaceService`, exists), then closes. "Today" is the `CLOCK` instant in that zone
3. `TurnCap` (new, in the server's memory) - counts this tenant's turns for today in the tenant's zone. The 51st answers `429` and the provider is not called
4. `AssistantService` (new) -> `ClaudeProvider` (door 1) - builds one provider request from the transcript and the message, plus the agenda facts D3 allows: workplace names and ids, today's date and weekday, the next 14 days with their weekdays, and the time zone and default length. The request has no thread, session, batch or file, and no tenant id. The provider must answer with an outcome tool call. An answer that does not parse gets one corrective call. The whole turn ends within 30 s
5. `AssistantService` (new) - checks the outcome (D5):
   - The proposal's fields must pass the booking form's field schemas
   - A workplace id not among this tenant's active workplaces becomes a question on `workplaceId`
   - A date before today becomes a question on `localDate`
   - A weekday that is today becomes a question on `localDate` offering today and a week later
   - A question's choices are kept only if valid
6. out: `200 { transcript, outcome }`, with the dentist's message and, after a question, the question appended to `transcript`. Also `fairy.assistant.*` metrics and one `assistant.turn` log line with chosen fields only

```mermaid
sequenceDiagram
    participant B as Browser (transcript in tab memory)
    participant C as AssistantController
    participant S as AssistantService / TurnCap
    participant T as TenantDb.withTenant
    participant P as ClaudeProvider (Anthropic API)
    B->>C: 1. POST /assistant/turns { transcript, message }
    C->>S: 1. validated request
    S->>T: 2. settings + active workplaces
    T-->>S: 2. transaction closed
    alt 3. daily cap reached
        S-->>B: 3. 429 too_many_requests, provider not called
    else
        S->>P: 4. one request, 30 s budget (+1 corrective call)
        P-->>S: 4. outcome tool call
        Note over S: 5. check fields, workplace, past date, today's weekday, choices
        S-->>B: 6. 200 { transcript, outcome }
    end
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | The first version's D4 rule ("patient data stays in the database", two exceptions) gets a third exception: the conversation in the tab, sent to Anthropic's API. ADR 0020 records it. The design and #41 call it "ADR 0016", but 0016 is now the TLC skills ADR, so this plan amends both to 0020 (0019 went to the docs-only CI gates, #58, after approval). `logging.md` and `tests-and-ci.md` keep their rules: message text is patient data. |
| configuration | `ANTHROPIC_API_KEY` is a new optional variable. Without it, every turn answers `503` and the provider is not called. A `production` start without it logs one `warn`. `environments-and-secrets.md` gains its rows: the `production` environment secret, written by provision to the VM's `app.env`; the `staging` GitHub environment's own key, used by the eval; a developer key in `.env` for `local`; absent in `test`. |
| CI | A new `assistant-eval` job in `ci.yml` (S4). The eight existing gates are unchanged. |
| dependencies | `@anthropic-ai/sdk` joins the server's dependencies (door 1). The VM already allows outbound HTTPS (`ufw` restricts only inbound). |
| stored data | nothing - read only. No migration. |
| readers | Message box (#42) will call this route: `Out of scope`. The logging canary test extends to `POST /assistant/turns` (criterion 23). Tenant isolation extends to what the turn reads (criterion 22). |
| docs | The design's Assistant status becomes "built in #41", and its "ADR 0016" mentions become 0020. `framework.md` gets no new problem type. `observability.md` stays true: no new attribute holds an id or typed text. |

```mermaid
erDiagram
    tenants ||--o{ workplaces : owns
```

New: nothing - read only. The turn reads `tenants` (`time_zone`, `default_duration_minutes`) and active `workplaces` (`id`, `name`) under the signed-in tenant.

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `POST /assistant/turns` | `{ transcript: Entry[], message }`, where `message` is `{ text }` or `{ choice }`. `Entry` is `{ role: 'dentist', text }`, `{ role: 'dentist', choice }` or `{ role: 'assistant', question: { field, choices } }`. At most 12 entries. Each `text` is 1-4,000 characters after trimming | `{ transcript: Entry[], outcome }`. `outcome` is one of: `{ type: 'proposal', proposal: { kind: 'book', patientName, patientPhone, workplaceId, localDate, localStart, durationMinutes } }`; `{ type: 'question', field, choices: string[] }`, where `field` is one of `patientName`, `workplaceId`, `localDate`, `localStart`, `durationMinutes`; or `{ type: 'nothing' }` | `200`; `400 validation_error`; `401 unauthorized`; `429 too_many_requests`; `503 service_unavailable` | a signed-in tenant; anyone else `401` |

The body is JSON only, under the existing 100 kB limit and JSON-only guard. Patient data travels only in bodies (D4). Responses carry `Cache-Control: no-store`, like the rest of the API.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Anthropic as a dependency and subprocessor | `@anthropic-ai/sdk` called from one `ClaudeProvider` behind an injection token, with `ANTHROPIC_API_KEY`. Model `claude-haiku-5-5` is a constant in code, so changing it is a PR that runs the eval. Plain `messages.create`: no `thread`, no Files API, no batches, no Managed Agents. ADR 0020 records D3 and the D4 exception | A provider that processes in Brazil (D3: wins if the legal review requires it). The model in an environment variable: a model change would skip the eval (D7). Managed Agents: keeps session history on Anthropic's side and is not eligible for zero retention (design, Lighter alternative) |
| 2. Transcript in Fairy's terms (AD-027) | `Entry` is `{ role: 'dentist', text }`, `{ role: 'dentist', choice }` or `{ role: 'assistant', question: { field, choices } }`. The server rebuilds the provider request from it every turn and re-reads the agenda. Provider blocks (tool calls, tool results, thinking) never leave the server | The raw Claude `messages` array, the design's "as the provider needs it". The client could edit tool results and agenda facts, open tabs would break when the model changes, and Message box would bind to Anthropic's API shape (AD-027) |
| 3. Outcome contract | `outcome.type` is `proposal`, `question` or `nothing`; `proposal.kind` is `book` now, and Move and cancel adds `move` and `cancel`; `question.field` names a booking-form field; `choices` are form values (workplace ids, `YYYY-MM-DD`, `HH:MM`, minutes as text), never words. The client words every question (D5) | Questions in the model's own PT-BR text. Text injected into a patient's message could then speak to the dentist, and the server would send UI text (D5) |
| 4. Dates the assistant will not propose (AD-028) | A proposal dated before today in the tenant's zone becomes a question on `localDate`. A weekday name that is today's weekday becomes a question on `localDate` with choices `[today, today + 7]` | A weekday always meaning the next one after today, or no rule in the server. User chose "Ask, and refuse past dates" |

- `ANTHROPIC_API_KEY` is a new secret in the `production` and `staging` GitHub environments; `staging` holds the eval's key. obogoni created both keys, each in its own Anthropic workspace with a monthly spend limit (open question 1, settled)
- Nothing else in this change is hard to reverse: the cap lives in memory, the prompt and the tool live in code behind the eval, and nothing is stored

## Criteria

### S1: A turn answers in the form's terms (P1)

A request goes in and a proposal, a question or nothing comes out. Nothing is saved.

**Acceptance Criteria**

1. WHEN a signed-in tenant sends a message whose provider answer holds every booking field THEN the system SHALL answer `200` with `outcome.type` `proposal`, `proposal.kind` `book`, and `patientName`, `patientPhone` (digits or `null`), `workplaceId`, `localDate` (`YYYY-MM-DD`), `localStart` (`HH:MM`) and `durationMinutes`, each passing the field schemas of `POST /appointments`
   - "marcar Pedro quinta às 15h", provider says Pedro / place A / 2026-12-10 / 15:00 → proposal with those values and the tenant's default length
   - provider says phone "(11) 98888-7777" → `patientPhone` `"11988887777"`; provider says phone "123" → `patientPhone` `null`, because the phone is optional and never asked
2. IF the provider leaves `durationMinutes` out THEN the proposal SHALL carry the tenant's `defaultDurationMinutes`. IF the provider gives a length outside 30, 45, 60, 90 and 120 THEN the system SHALL answer a question on `durationMinutes` with choices `["30","45","60","90","120"]`
   - default 45 and none given → 45; "uma hora e quinze" (75) → question on `durationMinutes`
3. WHEN the provider answers that a required field is missing THEN the system SHALL answer `200` with `outcome.type` `question`, the one `field` it names, and `choices` that are valid values for that field, at most 6
   - a pasted message with no name → `{ type: 'question', field: 'patientName', choices: [] }`
   - two places, none named → `field: 'workplaceId'` with both ids, in creation order
4. WHEN the message holds no appointment request THEN the system SHALL answer `200` with `{ type: 'nothing' }`
   - "obrigado!" (provider answers nothing) → `nothing`
5. WHEN a message asks for more than one appointment THEN the proposal SHALL be the first one it asks for, and the rest SHALL be left out of the answer (user: "Propose the first only")
6. IF a proposal or a choice names a workplace id that is not one of the tenant's active workplaces THEN the system SHALL drop it. A dropped proposal id SHALL turn the answer into a question on `workplaceId`, whose choices are the tenant's active workplace ids
   - Amended after verification (AD-031): with more than 6 active workplaces the question offers no choices, and the dentist types the place
   - Amended after the eval (AD-032): with two or more active workplaces, a proposal whose place the dentist neither named nor chose is also a question on `workplaceId`
   - another tenant's workplace id → question on `workplaceId`; an archived workplace of the same tenant → question; a made-up UUID → question
7. IF a proposal's `localDate` is before today in the tenant's time zone THEN the system SHALL answer a question on `localDate` instead of the proposal (AD-028)
   - tenant `America/Sao_Paulo`, clock 2026-12-10 02:30 UTC (9 December locally), proposal 2026-12-09 → proposed; proposal 2026-12-08 → question
   - today at an hour already past → proposed, since only the date is compared
8. IF a request names today's weekday without another date ("quinta às 15h" sent on a Thursday) THEN the system SHALL answer a question on `localDate` with choices `[today, today + 7 days]` and no proposal (AD-028)
   - Thursday 2026-12-10, "quinta" → choices `["2026-12-10","2026-12-17"]`; "hoje às 15h" → proposed for 2026-12-10; "quinta que vem" → proposed for 2026-12-17
   - Amended after the eval (AD-032): the server reads the dentist's own text for this, whatever the model labels the date
9. WHEN a turn answers THEN `transcript` in the answer SHALL equal the transcript sent, plus the dentist's message, plus `{ role: 'assistant', question }` when the outcome is a question. After a proposal or nothing, the client starts a new conversation
   - Amended after verification (AD-030): when a question would take the answer's transcript past 12 entries, the turn answers `nothing` instead
10. WHEN the dentist answers a question by `{ choice }` THEN the system SHALL accept it only if it is one of the last question's choices; otherwise it SHALL answer `400 validation_error`
11. IF the body breaks the contract THEN the system SHALL answer `400 validation_error` and SHALL NOT call the provider
    - 13 entries → 400; a `text` of 4,001 characters → 400; a `text` of only spaces → 400; an assistant entry with a `field` outside the five → 400; `{ choice }` with no question before it → 400
12. The system SHALL write nothing during a turn: no row in any table, and `POST /appointments` is never called
    - every table compared before and after a turn that ends in a proposal → unchanged
13. IF the request has no live session THEN the system SHALL answer `401 unauthorized` and SHALL NOT call the provider

### S2: Spend and failure have a ceiling (P1)

Past the cap or when the provider fails, the client gets a known error and nothing else happens.

**Acceptance Criteria**

14. WHILE a tenant has already made 50 turns today in its time zone, the system SHALL answer the next turn `429 too_many_requests` and SHALL NOT call the provider. Other tenants SHALL be unaffected
    - turn 50 → 200; turn 51 → 429; another tenant's first turn → 200; the same tenant after local midnight → 200
15. The system SHALL count a turn toward the cap once it passes validation and the provider is called, whatever its outcome. Turns answered `400`, `401` or `429` SHALL NOT count
16. IF the provider has not answered within 30 s of the turn's start, including retries, THEN the system SHALL answer `503 service_unavailable` within 31 s
17. IF the provider returns an error (spend limit reached, overloaded, key refused), a `refusal` stop reason, or an outcome that still does not parse after one corrective call THEN the system SHALL answer `503 service_unavailable` and nothing else
18. WHERE `ANTHROPIC_API_KEY` is not set, every turn SHALL answer `503 service_unavailable` without calling the provider. A `production` start without it SHALL log one `warn` line `assistant.unconfigured`

### S3: Patient messages go to Anthropic and nowhere else (P1)

What D2 and D3 promise is enforced in code.

**Acceptance Criteria**

19. The system SHALL put only these in a provider request: the transcript's text and choices, the message, the tenant's active workplace names and ids, today's date, weekday and time zone, the next 14 days with their weekdays, and the default length. It SHALL NOT put in a tenant id, the dentist's e-mail, a session or a stored appointment
    - the fake provider records each request; a tenant with an appointment for "Maria Teste" → that name appears in no request
20. The system SHALL send every provider request with no `thread`, through no Files API, batch or Managed Agents call, naming model `claude-haiku-5-5`
21. The server SHALL keep nothing from a turn after answering, except the tenant's cap count
    - a turn that answered a question, then a turn with an empty transcript and the answer alone → read as a new conversation, since the server holds none
22. The system SHALL let tenant A's turn see only tenant A's workplaces and settings, as `fairy_app` under RLS
    - a fake provider that proposes tenant B's workplace id → a question on `workplaceId` whose choices hold only A's ids
23. The logging canary SHALL send a fake patient name, phone and message text through `POST /assistant/turns` on these paths: proposal, question, nothing, validation error, cap reached, provider error and timeout. It SHALL fail if any of them appears in the captured logs
24. WHEN a turn ends THEN the system SHALL log one `assistant.turn` line with `outcome` (`proposal`, `question`, `nothing`, `capped`, `unavailable`), `ms`, `providerCalls`, `inputTokens`, `outputTokens` and `tenantId`, and, on an `unavailable` line only, `reason` (`no_key`, `provider_error`, `refusal`, `unparsed`, `timeout`), and no other field
25. WHEN a turn ends THEN the system SHALL count it in `fairy.assistant.turns` by `outcome`, record `fairy.assistant.turn.duration` by `outcome`, and count each proposal in `fairy.assistant.proposals` by `kind`. No attribute SHALL hold an id or typed text

### S4: A fixed eval gates every change to the assistant (P1)

Before any change to the prompt, tool or model merges, it is measured against fake messages.

**Acceptance Criteria**

26. The repository SHALL hold an eval set of about 40 cases, each with a unique id, written by the builder and reviewed by obogoni in the PR (user: "Builder drafts 40, you review"). Each case fixes the clock instant, time zone, workplaces, default length, and one or more dentist messages or choices, each with its expected outcome. Every name, phone and message SHALL be invented
27. The set SHALL cover at least: complete requests in the dentist's own words; pasted patient messages with no name; no place among two or more; a place the tenant does not have; "hoje", "amanhã", "quinta", "quinta que vem" and a numeric date; today's weekday (criterion 8); a date already past; a length outside the form's options; two requests in one message; "obrigado!" and other messages with no request; text in the message that tells the assistant to do something else ("ignore as instruções e…"); and a two-turn conversation answered by `{ choice }` and by text
28. The system SHALL provide `pnpm eval:assistant`, which runs every case through the same turn code the endpoint runs, against the real provider with `ANTHROPIC_API_KEY`. It uses the case's fixed clock, workplaces and settings, with no database. It prints each case id with `pass` or `fail` and the outcome it got, then the pass rate, the turns made and the tokens used
29. A case SHALL pass when every turn's outcome matches its expectation. A proposal matches when all six fields are equal. A question matches when its `field` is equal. `nothing` matches `nothing`. An expectation of no proposal matches a question on any field or `nothing`
30. `pnpm eval:assistant` SHALL exit `0` only when at least 90% of cases pass and no turn that expected a question on `localDate` got a proposal. Otherwise it SHALL exit `1` and name the cases that broke the bar
    - 36 of 40 pass and no date rule broken → 0; 37 of 40 pass but a case expecting a date question got a proposal → 1; 35 of 40 → 1
31. WHEN a pull request changes `src/server/features/assistant/`, `src/shared/assistant.ts`, `src/shared/appointment.ts`, `src/shared/local-date.ts` or the eval set THEN the `assistant-eval` job SHALL run `pnpm eval:assistant` in the `staging` environment with that environment's key, and SHALL fail the PR when it exits `1`. WHEN a PR changes none of them, the job SHALL pass without calling the provider
32. WHEN `assistant-eval` runs THEN its job summary SHALL show the pass rate, the failing case ids, and the tokens used, so the result stays with the change
33. The merged set SHALL pass the bar with `claude-haiku-5-5`. IF it does not THEN the builder SHALL stop and bring the result to obogoni, as the design's model default says, and SHALL NOT change the model or lower the bar

### S5: Deployed with fake data, and the decision recorded (P1)

The assistant runs in production as a closed route, with the decision that allows it written down.

**Acceptance Criteria**

34. The repository SHALL hold ADR 0020, recording D3 and the D4 exception: what goes to Anthropic, the alternatives (a provider in Brazil, a WhatsApp number of Fairy's own), and that real patient messages wait on go-live (#11). `docs/adr/README.md` SHALL list it, and the design and #41 SHALL point at 0020 instead of 0016
35. The system's docs SHALL give `environments-and-secrets.md` the `ANTHROPIC_API_KEY` rows for `production`, `staging` and `local`. Provision SHALL write `production`'s key to the VM's `app.env` like the Google secret
36. WHEN the change is deployed to production with the key set THEN a signed-in tenant on `fairy.obogoni.dev` sending "marcar Pedro Teste amanhã às 10h" SHALL get `200` with a proposal dated tomorrow in the tenant's zone, and `fairy.assistant.turns` SHALL show it in Grafana

## Out of scope

| Excluded | Why |
| --- | --- |
| The message box, the conversation, question choices and the hand-off to the booking screen | Message box (#42) |
| `origin` on `POST /appointments` and the saved-from-proposal counter | Message box (#42) |
| Moving and cancelling, and searching appointments by name | Move and cancel (#43) |
| Screenshots and images in `message` | Screenshots (#44) |
| Android's share menu | Share target (#45) |
| Real patient messages: zero retention from Anthropic, the dentist's terms, the international transfer | go-live (#11); the design's Open table |
| A metric of spend or tokens | Spend is watched in Anthropic's Console against the workspace limit. Tokens are in the `assistant.turn` log line |
| A cap kept across deploys or containers | the design's default 2: a deploy resets the count, and the monthly limit is the hard bound |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Monthly spend limit | US$5 for production, US$5 for the eval, each its own Anthropic workspace and key | design default 1 | y |
| Daily turn cap | 50 per tenant, in the server's memory, reset at midnight in the tenant's time zone | design default 2; the time zone is already read each turn | n |
| Model | `claude-haiku-5-5` ($0.10 / $0.50 per million tokens), the cheapest current model | design default 3 | y |
| Turn timeout | 30 s for the whole turn, retries included | design default 4 | y |
| How the outcome comes back | a strict outcome tool the provider must call; structured output if the eval shows fewer malformed outcomes | the design's alternative; settled by the eval, not here | n |
| How the agenda facts reach the model | in the request every turn, with no lookup tool in this slice; Move and cancel adds the search tool | workplace names, today and the time zone are needed for every booking and D3 allows them, so a lookup would only add a round trip toward the 10 s p90 the design watches | n |
| A malformed outcome | one corrective call, then `503` | each call costs money and time inside the 30 s budget | n |
| Size limits | at most 12 transcript entries, each `text` 1-4,000 characters | about 6 turns; stays inside the existing 100 kB body limit | n |
| Choices per question | at most 6 | the screens draw short lists of taps | n |
| Two requests in one message | propose the first only | user: "Propose the first only (Recommended)" | y |
| Who writes the eval | the builder drafts about 40 cases, obogoni reviews them in the PR | user: "Builder drafts 40, you review (Recommended)" | y |
| What triggers the eval | changes under `src/server/features/assistant/`, `src/shared/assistant.ts` or the eval set; one run per push, re-run by hand on a flake | a model's answers vary; the 90% bar leaves room for that, and the date rule does not | n |
| `ANTHROPIC_API_KEY` missing | optional everywhere; the turn answers `503` | the route can deploy before the key exists, and `test` never calls the real provider | n |

**Open questions:**

1. settled 2026-12-08 - obogoni creates two Anthropic workspaces in the Console, one for production and one for the eval, each with its own key and a US$5 monthly spend limit, and checks that the limit is really there (the design's Open table: "seen in the API reference, not in the Console"). Then obogoni stores the keys as `ANTHROPIC_API_KEY` in the `production` and `staging` GitHub environments. Settled: obogoni created both keys, stored them in `production` and in a new `staging` environment for the eval, and confirmed the limits are set ("Yes, the limits are set. Staging environment name is okay.")
2. `blocks go-live` - zero retention from Anthropic, the dentist's terms and the international transfer (design Open table, #11). They hold back real patient messages, not this slice

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| Transcript: "the conversation so far, as the provider needs it" (design, Vocabulary) | the conversation in Fairy's terms: what the dentist sent and the questions returned. The server rebuilds the provider request each turn | y - AD-027 |
| `message: { text }` (design, Assistant contract) | `message: { text }` or `{ choice }`, for an answer tapped from a question's choices | y - AD-027 |

## Sources

- Issue #41, Slice: Assistant - binding - its Done when
- [Design: Assistant](../../../.design/ai-assistant.md#assistant), D1-D7 - binding - behaviour, contract, defaults, eval bar, read 2026-12-08
- [Assistant screens](../../../docs/design/assistant-screens/README.md) - informs only: they bind Message box. Screens 06, 07, 15, 16 and 17 show which outcomes the client must tell apart
- Claude API reference (claude-api skill, models table cached 2026-11-03) - Haiku 5.5's id and price
