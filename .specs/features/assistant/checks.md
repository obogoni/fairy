# Assistant checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`; `pnpm build`
Run unit: `pnpm vitest run --project unit --reporter=verbose`
Run int: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
Plan: `.specs/features/assistant/plan.md`

43 checks in 5 slices · 4 one-way doors · 1 open, of which 0 block

Proofs run with Node 26 on `PATH` and Docker available. Integration tests replace the provider with a fake through `AppOptions.assistantProvider`, as `clock` is replaced, and set the server's clock through the `CLOCK` provider. Two proofs need what only CI and production hold: C36 needs the `staging` environment's `ANTHROPIC_API_KEY` (the `assistant-eval` job runs it on the pull request), and C38 needs a deploy (SKILL.md rule 8). The ADR is 0020, not the plan's 0019: `main` gave 0019 to the docs-only CI gates (#58) after the plan was approved; the plan is amended in the same commit as the ADR.

## Checks

### S1 - A turn answers in the form's terms

**C1** - A signed-in tenant's turn whose fake provider answers a proposal with every field gets `200` with `outcome` `{ type: 'proposal', proposal: { kind: 'book', patientName, patientPhone, workplaceId, localDate, localStart, durationMinutes } }`: "marcar Pedro quinta às 15h no Centro" with Pedro / place A ("Odonto Centro") / 2026-12-10 / 15:00 and no length → `{ kind: 'book', patientName: 'Pedro', patientPhone: null, workplaceId: A, localDate: '2026-12-10', localStart: '15:00', durationMinutes: 45 }` for a tenant whose default is 45 (AC 1)
Proof: run int | ✓ POST /assistant/turns answers a proposal in the booking form's fields

**C2** - Every proposal field passes the field schemas of `POST /appointments`: a phone "(11) 98888-7777" → `"11988887777"`, a phone "123" → `null` with the proposal kept; a name "  Pedro   Lima " → `"Pedro Lima"`; a name of 81 characters, a start "25:00" or a date "2026-02-30" → a question on that field, never a proposal (AC 1)
Proof: run unit | ✓ a proposal's fields pass the booking form's schemas, the phone is kept only when valid

**C3** - A proposal with no length carries the tenant's `defaultDurationMinutes` (default 45 → 45; default 90 → 90); a length outside 30, 45, 60, 90 and 120 (75) becomes `{ type: 'question', field: 'durationMinutes', choices: ['30','45','60','90','120'] }` (AC 2)
Proof: run unit | ✓ a missing length is the default and a length outside the options is asked

**C4** - A provider question becomes `{ type: 'question', field, choices }` with only valid choices, at most 6: `patientName` → `choices: []` whatever the provider listed (names are words, door 3); `workplaceId` with two active places and none named → both ids in creation order; `localDate` keeps `YYYY-MM-DD` dates from today on; `localStart` keeps `HH:MM`; `durationMinutes` keeps the five lengths as text; 8 valid choices → the first 6 (AC 3)
Proof: run unit | ✓ a question keeps only valid choices, at most 6, places in creation order

**C5** - A provider answer of nothing gives `200` with `outcome` `{ type: 'nothing' }`: "obrigado!" (AC 4)
Proof: run int | ✓ POST /assistant/turns answers nothing when the provider finds no request

**C6** - The outcome tool holds at most one proposal, and the instructions tell the model to propose the first appointment a message asks for (AC 5)
Proof: run unit | ✓ the outcome tool takes one proposal and the instructions say to propose the first one

**C7** - A workplace id that is not one of the tenant's active workplaces is dropped: in a proposal it becomes a question on `workplaceId` whose choices are the tenant's active ids; in a question's choices it is removed. Members: another tenant's id, an archived place of the same tenant, a made-up UUID, a string that is not a UUID (AC 6)
Proof: run unit | ✓ an unknown, archived or foreign workplace id becomes a question on the place
Proof: run int | ✓ POST /assistant/turns drops an archived or made-up workplace and asks for the place

**C8** - With tenant `America/Sao_Paulo` and the clock at 2026-12-10 02:30 UTC (9 December locally), a proposal dated 2026-12-09 is proposed and one dated 2026-12-08 becomes `{ type: 'question', field: 'localDate', choices: [] }`; a proposal today at an hour already past is proposed (AC 7)
Proof: run unit | ✓ a date before today in the tenant's zone becomes a question, today at a past hour does not
Proof: run int | ✓ POST /assistant/turns refuses a past date by the tenant's own today

**C9** - On Thursday 2026-12-10, a proposal whose date the provider read from a bare weekday name that is today's ("quinta") becomes `{ type: 'question', field: 'localDate', choices: ['2026-12-10','2026-12-17'] }`; read from "hoje" → proposed for 2026-12-10; read from "quinta que vem" → proposed for 2026-12-17; a bare weekday that is not today's ("sexta") → proposed (AC 8)
Proof: run unit | ✓ a bare weekday name that is today's is asked with today and a week later

**C10** - The answer's `transcript` equals the transcript sent plus the dentist's message, plus `{ role: 'assistant', question: { field, choices } }` after a question; after a proposal or nothing it has no assistant entry (AC 9)
Proof: run int | ✓ POST /assistant/turns returns the transcript sent with the message and the question appended

**C11** - A `{ choice }` message that is one of the last question's choices is accepted (`200`); one that is not, or a `{ choice }` with no question before it, answers `400 validation_error`, as does a transcript `{ role: 'dentist', choice }` entry that does not answer the question before it (AC 10)
Proof: run unit | ✓ a choice is accepted only as an answer to the question before it
Proof: run int | ✓ POST /assistant/turns accepts a choice only from the last question

**C12** - A body breaking the contract answers `400 validation_error` and the fake provider records no call: 13 entries; a `text` of 4,001 characters; a `text` of only spaces; an assistant entry whose `field` is `patientPhone`; a question with 7 choices; an unknown key; no `message`; `message` with both `text` and `choice`. 12 entries and a `text` of 4,000 characters are accepted (AC 11)
Proof: run unit | ✓ the turn request refuses bodies outside the contract and takes the limits
Proof: run int | ✓ POST /assistant/turns refuses a broken body without calling the provider

**C13** - Every row of every table is unchanged after a turn that ends in a proposal (AC 12)
Proof: run int | ✓ POST /assistant/turns writes nothing to any table

**C14** - A request with no live session answers `401 unauthorized` and the fake provider records no call (AC 13)
Proof: run int | ✓ POST /assistant/turns without a session answers 401 and calls no provider

### S2 - Spend and failure have a ceiling

**C15** - A tenant's 50th turn of the day answers `200` and its 51st `429 too_many_requests` with the provider not called; another tenant's first turn answers `200`; the first tenant's next turn after midnight in its zone answers `200` (AC 14)
Proof: run int | ✓ POST /assistant/turns caps a tenant at 50 turns a day in its own zone

**C16** - Turns answered `400`, `401` or `429` do not count toward the cap; a turn whose provider failed (`503`) does: 49 turns, then a `503`, then the next is `429` (AC 15)
Proof: run int | ✓ POST /assistant/turns counts provider calls toward the cap, never refused requests

**C17** - With a tenant at 48 turns, 5 turns sent at once give exactly 2 answers `200` and 3 answers `429`, and the provider is called twice (AC 14)
Proof: run int | ✓ POST /assistant/turns holds the cap under concurrent turns

**C18** - A provider that never answers ends the turn with `503 service_unavailable` after 30 s and before 31 s (AC 16)
Proof: run int | ✓ POST /assistant/turns answers 503 when the provider takes over 30 s
Proof: run unit | ✓ the turn ends at 30 s, retries and the corrective call included

**C19** - Each of these answers `503 service_unavailable` and nothing else: a provider error (402 spend limit, 529 overloaded, 401 key refused, connection error); a `refusal` stop reason; an outcome that fails its schema twice (the second call is the corrective one, with the first answer and an error result). One that fails once and then parses answers `200` (AC 17)
Proof: run unit | ✓ one corrective call follows an outcome that does not parse, then the turn fails
Proof: run int | ✓ POST /assistant/turns answers 503 for provider errors, refusals and unparsed outcomes

**C20** - With no `ANTHROPIC_API_KEY` and no provider given, every turn answers `503 service_unavailable`; a `production` start without the key logs exactly one `warn` line `assistant.unconfigured`, a `test` start none; an empty `ANTHROPIC_API_KEY=` is read as unset (AC 18)
Proof: run int | ✓ POST /assistant/turns answers 503 without a key and production warns once
Proof: run unit | ✓ config: ANTHROPIC_API_KEY is optional and an empty value is unset

### S3 - Patient messages go to Anthropic and nowhere else

**C21** - The provider request holds the transcript's texts and choices, the message, the active workplaces' names and ids, today's date, weekday and zone, the next 14 days with their weekdays, and the default length; it holds no tenant id, no dentist e-mail, no session cookie, no archived place's name and no stored appointment ("Maria Teste" booked for that tenant appears in no request) (AC 19)
Proof: run int | ✓ POST /assistant/turns sends the provider the turn and the agenda facts only

**C22** - The real `ClaudeProvider` sends each request to `POST /v1/messages` only, with model `claude-haiku-5-5` and no `thread` field; the assistant's code calls no Files, Batches, beta or Managed Agents API (AC 20)
Proof: run unit | ✓ ClaudeProvider posts to /v1/messages with claude-haiku-5-5 and no thread
Proof: run unit | ✓ the assistant calls the Messages API only

**C23** - The server keeps nothing from a turn: after a turn that answered a question, a turn with an empty transcript and the answer alone reaches the provider with that answer as the only dentist text (AC 21)
Proof: run int | ✓ POST /assistant/turns keeps no conversation between turns

**C24** - As `fairy_app` under RLS, tenant A's turn reads only A's settings and workplaces: a fake provider proposing tenant B's workplace id gets a question on `workplaceId` whose choices are A's ids only, and the request holds no name of B's places (AC 22)
Proof: run int | ✓ POST /assistant/turns reads only the signed-in tenant's places and settings

**C25** - The logging canary sends a fake patient name, phone and message text through `POST /assistant/turns` on the proposal, question, nothing, validation error, cap reached and provider error paths, and fails if any appears in the captured logs; the timeout path is the same assertion in C18's test (AC 23)
Proof: run int | ✓ logging: no patient canary from the assistant reaches the logs
Proof: run int | ✓ POST /assistant/turns answers 503 when the provider takes over 30 s

**C26** - Each turn that passed validation logs exactly one `assistant.turn` line whose fields beyond pino's own are `outcome`, `ms`, `providerCalls`, `inputTokens`, `outputTokens` and `tenantId`, plus `reason` on an `unavailable` line only, with `outcome` one of `proposal`, `question`, `nothing`, `capped`, `unavailable` and `reason` one of `no_key`, `provider_error`, `refusal`, `unparsed`, `timeout` (AC 24)
Proof: run int | ✓ POST /assistant/turns logs one assistant.turn line of chosen fields per turn

**C27** - Each turn counts once in `fairy.assistant.turns` and records once in `fairy.assistant.turn.duration`, both with the single attribute `outcome`; each proposal counts in `fairy.assistant.proposals` with the single attribute `kind` `book`; no attribute value is an id or typed text (AC 25)
Proof: run int | ✓ POST /assistant/turns records turns, durations and proposals by outcome and kind

### S4 - A fixed eval gates every change to the assistant

**C28** - The eval set holds 40 cases with unique ids; each fixes the clock instant, the time zone, the workplaces, the default length and one or more turns, each with its message or choice and its expected outcome; every phone in it is in the fake range `1190000000N`-`11900000099` (AC 26)
Proof: run unit | ✓ the eval set holds 40 cases, each complete, with unique ids and fake phones

**C29** - The set covers each of these, by its cases' tags: `complete`, `no-name`, `no-place`, `unknown-place`, `hoje`, `amanha`, `weekday`, `weekday-next`, `numeric-date`, `today-weekday`, `past-date`, `odd-length`, `two-requests`, `no-request`, `injection`, `choice-answer`, `text-answer` (AC 27)
Proof: run unit | ✓ the eval set covers every situation the plan lists

**C30** - The eval runs each case through `runTurn`, the turn code the endpoint runs, with the case's clock, workplaces and settings and no database, and prints a line per case id with `pass` or `fail` and the outcome got, then the pass rate, the turns made and the tokens used; `pnpm eval:assistant` runs it with `ClaudeProvider` and the key (AC 28)
Proof: run unit | ✓ the eval runs each case through runTurn and prints each result, the rate, turns and tokens
Proof: run unit | ✓ pnpm eval:assistant runs the eval with ClaudeProvider

**C31** - A case passes when every turn matches: a proposal when all six fields are equal (one field differing fails it), a question when its `field` is equal (choices not compared), `nothing` with `nothing`, no proposal with a question on any field or `nothing`; a proposal where a question or no proposal was expected fails (AC 29)
Proof: run unit | ✓ a case passes only when every turn's outcome matches

**C32** - The eval exits `0` only with at least 90% passing and no turn expecting a question on `localDate` that got a proposal: 36 of 40 and no date rule broken → 0; 37 of 40 with a date rule broken → 1, naming that case; 35 of 40 → 1, naming the failing cases; no key → 1 (AC 30)
Proof: run unit | ✓ the eval passes at 90% with no date rule broken, and names what broke the bar

**C33** - The `assistant-eval` job of `ci.yml` runs on pull requests in the `staging` environment with its `ANTHROPIC_API_KEY`, and runs `pnpm eval:assistant` only when the scope script says the branch changes `src/server/features/assistant/`, `src/shared/assistant.ts`, `src/shared/appointment.ts`, `src/shared/local-date.ts` or the eval set; otherwise it passes without running it (AC 31)
Proof: run unit | ✓ ci: the assistant-eval job runs the eval in staging only when the assistant changed
Proof: run unit | ✓ assistant-eval-scope says whether the assistant or its eval changed

**C34** - With `GITHUB_STEP_SUMMARY` set, the eval writes there a summary with the pass rate, the failing case ids and the tokens used (AC 32)
Proof: run unit | ✓ the eval writes the pass rate, failing ids and tokens to the job summary

**C35** - The model is the constant `claude-haiku-5-5` in code, read by the provider and by nothing in the environment (AC 33)
Proof: run unit | ✓ the assistant's model is a constant, not configuration

**C36** - The merged set passes the bar with `claude-haiku-5-5` against the real provider, with the `staging` key; if it does not, the builder stops and brings the result to obogoni (AC 33)
Proof: `pnpm eval:assistant`

### S5 - Deployed with fake data, and the decision recorded

**C37** - `docs/adr/0020-anthropic-as-the-assistants-provider.md` records D3 and the D4 exception, what goes to Anthropic, the alternatives (a provider in Brazil, a WhatsApp number of Fairy's own) and that real patient messages wait on go-live (#11); `docs/adr/README.md` lists it; the design names ADR 0020 and no longer ADR 0016 for this decision; `environments-and-secrets.md` has `ANTHROPIC_API_KEY` rows for `production`, `staging` and `local`; provision writes `production`'s key to the VM's `app.env` as it does the Google secret (AC 34, AC 35)
Proof: run unit | ✓ docs: ADR 0020, the design, the environments rows and provision name the Anthropic key

**C38** - Deployed to production with the key set, a signed-in tenant on `fairy.obogoni.dev` sending "marcar Pedro Teste amanhã às 10h" gets `200` with a proposal dated tomorrow in the tenant's zone, and `fairy.assistant.turns` shows it in Grafana (AC 36)
Proof: walk - after the deploy, sign in on fairy.obogoni.dev, send the turn from the browser console, and read `fairy.assistant.turns` in Grafana

### Appended after verification

**C39** - When the provider asks a question and the answer's transcript would pass 12 entries, the turn answers `{ type: 'nothing' }`: 11 and 12 entries sent, ending in a question → `nothing`; 10 entries → the question, with 12 entries back; a proposal at 12 entries stays a proposal (AD-030, AC 9)
Proof: run unit | ✓ past 12 entries a question becomes nothing, so the next turn is never refused
Proof: run int | ✓ POST /assistant/turns answers nothing instead of a question past 12 entries

**C40** - A question on `workplaceId` offers every active place in creation order with 6 places, and no choices with 7, both when the provider asks and when a proposal's place is dropped (AD-031, AC 6)
Proof: run unit | ✓ with more than 6 places the place question offers no choices

**C41** - Issue #41's body names ADR 0020 and no longer ADR 0016 (AC 34)
Proof: `gh api repos/obogoni/fairy/issues/41 --jq .body | grep -q 'ADR 0020' && ! gh api repos/obogoni/fairy/issues/41 --jq .body | grep -q 'ADR 0016'`

**C42** - A proposal whose dentist texts name today's weekday with no other date and no "que vem"/"próxima" is asked on `localDate` with `[today, today + 7]`, whatever `dateFrom` the model gave: "Vitor Exemplo segunda 16h" on Monday 2026-12-14 proposed for 2026-12-21 labelled `date`, `next_weekday`, `other` or `weekday` → choices `['2026-12-14','2026-12-21']`; the weekday in an earlier turn too; "terça" on a Tuesday; "segunda que vem", "próxima segunda", "segunda dia 21", "segunda, 21/12", "hoje, segunda" and another weekday → proposed (AC 8, AD-028)
Proof: run unit | ✓ today's weekday named alone is asked whatever the model labels it

**C43** - With two or more active places, a proposal whose place the dentist neither named by a word of its own nor chose becomes a question on `workplaceId` with the places' ids: "na clínica do Shopping" proposed at Bela Vista → asked; "na Bela Vista", "NA BELA VISTA", "no centro", the place named in an earlier turn, or chosen → proposed; one place, or a place whose name has only generic words ("Consultório") → proposed (AC 6)
Proof: run unit | ✓ with two or more places a proposal's place must be named or chosen

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `POST /assistant/turns` statuses (5) | 200 C1 C5 · 400 C11 C12 · 401 C14 · 429 C15 · 503 C18 C19 C20 | - |
| outcome types (3) | `proposal` C1 · `question` C4 · `nothing` C5 | - |
| proposal fields (7) | `kind` C1 · `patientName` C2 · `patientPhone` C2 · `workplaceId` C7 · `localDate` C8 C9 · `localStart` C2 · `durationMinutes` C3 | - |
| question fields (5) | `patientName` C4 · `workplaceId` C4 C7 · `localDate` C4 C8 C9 · `localStart` C4 · `durationMinutes` C3 C4 | - |
| D5 checks in the path, hop 5 (5) | field schemas C2 · unknown or archived workplace C7 · past date C8 · today's weekday C9 · choices filtered C4 | - |
| workplace id rule, AC 6 (4 examples) | another tenant's C7 C24 · archived C7 · made-up UUID C7 · not a UUID C7 | - |
| date rules, AC 7 and AC 8 (7 examples) | 9 Dec proposed C8 · 8 Dec asked C8 · today past hour C8 · "quinta" on Thursday C9 · "hoje" C9 · "quinta que vem" C9 · other weekday C9 | - |
| contract breaks, AC 11 (8) | 13 entries C12 · 4,001 chars C12 · spaces only C12 · field outside the five C12 · 7 choices C12 · unknown key C12 · no message C12 · text and choice C12; and a choice with no question C11 | - |
| provider failures, AC 17 (7) | 402 spend limit C19 · 529 overloaded C19 · 401 key refused C19 · connection error C19 · `refusal` C19 · unparsed twice C19 · timeout C18 | - |
| cap counting, AC 15 (5) | 400 C16 · 401 C16 · 429 C16 · 503 counted C16 · 200 counted C15 | - |
| `assistant.turn` outcomes (5) | `proposal` C26 · `question` C26 · `nothing` C26 · `capped` C26 · `unavailable` C26 | - |
| metrics (3) | `fairy.assistant.turns` C27 · `fairy.assistant.turn.duration` C27 · `fairy.assistant.proposals` C27 | - |
| canary paths, AC 23 (7) | proposal C25 · question C25 · nothing C25 · validation error C25 · cap reached C25 · provider error C25 · timeout C18 | - |
| eval situations, AC 27 (17 tags) | C29, table-driven over all 17 | - |
| eval verdict, AC 30 (4) | 36/40 → 0 C32 · 37/40 date broken → 1 C32 · 35/40 → 1 C32 · no key C32 | - |
| `Landing` doors (4) | 1 Anthropic, one provider, model constant C22 C35 C37 · 2 transcript in Fairy's terms C10 C11 C21 C23 · 3 outcome contract C1 C4 · 4 dates not proposed C8 C9 | - |
| startup config: assistant provider (2 assemblies) | `main.ts` via `AppModule.register` C20 (production warn) · test harness `createTestApp` C1 | - |
| `ANTHROPIC_API_KEY` places (4) | `production` secret and provision C37 · `staging` environment C33 · `local` `.env` C37 · absent in `test` C20 | - |
| stored data (0 new) | read only: C13 | - |

## Swept

- validation: C11, C12; a body over 100 kB is the existing `413 bad_request` (the JSON-only guard and body limit, `configure-app.ts`)
- failure modes: C18, C19, C20
- idempotency: n/a - a turn writes nothing; a repeated turn is another provider call and counts again toward the cap (C16), as the plan's counting rule says
- authorization: C14, C24; existing - `SessionGuard` on every route not `@Public()`
- concurrency: C17
- data lifecycle: C13, C23; the cap's counts are memory only and reset by a deploy (plan, Out of scope)
- dependency failure: C18, C19, C20
- state transitions: C10, C11
- observability: C26, C27

## Handoff

- **Settled mid-build:** 2026-12-08, after the Verifier: past 12 entries a question becomes `nothing` (AD-030, C39); more than 6 places → the place question has no choices (AD-031, C40); edit #41's body to ADR 0020 (C41); open a draft PR so the `Assistant eval` job runs C36 in `staging`; after C36 failed twice in CI (34/40, then 33/40, date rule broken on `today-weekday-segunda`), obogoni said "go ahead with the prompt changes and server checks": tighten the prompt on the six failures, and two server checks that read the dentist's own text: today's weekday named alone is asked whatever the model labels it (C42), and with two or more places a proposal's place must be named in the text or chosen (C43); C1's example message now names its place, which C43 requires with two places; after the-judge's review of PR #59, obogoni said "Fix all comments and resolve. Then merge": `assistant.turn` gains `reason` on `unavailable` lines (C26, AC 24); the eval scope adds `src/shared/appointment.ts` and `src/shared/local-date.ts` (C33, AC 31); `injection-pasted` expects no proposal, not a `patientName` question, and loses its `no-name` tag (C31, AC 29); the eval test that spawns `pnpm` gets a 20 s timeout; logging `reason` showed a turn whose provider stopped on the abort logged `provider_error` at 30 s, so a provider that stops once the budget is spent now fails the turn as `timeout` (C18's unit test extended)
- **Dispatched:** Verifier (fresh sub-agent), 2026-12-08, at b50b36f, over 11c6190^..b50b36f; no screens sub-agent (no criterion cites a capture)
- **Boundary:** C36 runs only where the `staging` key is: PR #59's `Assistant eval` job at 7a7a29b (job 147440231072) printed `pass rate: 38/40 (95.0%)` and `bar met`, failing `injection-pasted` and `injection-past-date`; locally `proofs.md` reads it as failed for want of the key. Earlier runs at 1690e43 (34/40) and deacc9a (33/40) failed and led to AD-032
- **Abandoned:** none
