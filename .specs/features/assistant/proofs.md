# assistant proofs

**HEAD**: 7a7a29b
**Tree**: clean
**Shell**: /bin/sh
**Result**: 57 pass, 2 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run int / ✓ POST /assistant/turns answers a proposal in the booking form's fields` | pass |
| C2 | `run unit / ✓ a proposal's fields pass the booking form's schemas, the phone is kept only when valid` | pass |
| C3 | `run unit / ✓ a missing length is the default and a length outside the options is asked` | pass |
| C4 | `run unit / ✓ a question keeps only valid choices, at most 6, places in creation order` | pass |
| C5 | `run int / ✓ POST /assistant/turns answers nothing when the provider finds no request` | pass |
| C6 | `run unit / ✓ the outcome tool takes one proposal and the instructions say to propose the first one` | pass |
| C7 | `run unit / ✓ an unknown, archived or foreign workplace id becomes a question on the place` | pass |
| C7 | `run int / ✓ POST /assistant/turns drops an archived or made-up workplace and asks for the place` | pass |
| C8 | `run unit / ✓ a date before today in the tenant's zone becomes a question, today at a past hour does not` | pass |
| C8 | `run int / ✓ POST /assistant/turns refuses a past date by the tenant's own today` | pass |
| C9 | `run unit / ✓ a bare weekday name that is today's is asked with today and a week later` | pass |
| C10 | `run int / ✓ POST /assistant/turns returns the transcript sent with the message and the question appended` | pass |
| C11 | `run unit / ✓ a choice is accepted only as an answer to the question before it` | pass |
| C11 | `run int / ✓ POST /assistant/turns accepts a choice only from the last question` | pass |
| C12 | `run unit / ✓ the turn request refuses bodies outside the contract and takes the limits` | pass |
| C12 | `run int / ✓ POST /assistant/turns refuses a broken body without calling the provider` | pass |
| C13 | `run int / ✓ POST /assistant/turns writes nothing to any table` | pass |
| C14 | `run int / ✓ POST /assistant/turns without a session answers 401 and calls no provider` | pass |
| C15 | `run int / ✓ POST /assistant/turns caps a tenant at 50 turns a day in its own zone` | pass |
| C16 | `run int / ✓ POST /assistant/turns counts provider calls toward the cap, never refused requests` | pass |
| C17 | `run int / ✓ POST /assistant/turns holds the cap under concurrent turns` | pass |
| C18 | `run int / ✓ POST /assistant/turns answers 503 when the provider takes over 30 s` | pass |
| C18 | `run unit / ✓ the turn ends at 30 s, retries and the corrective call included` | pass |
| C19 | `run unit / ✓ one corrective call follows an outcome that does not parse, then the turn fails` | pass |
| C19 | `run int / ✓ POST /assistant/turns answers 503 for provider errors, refusals and unparsed outcomes` | pass |
| C20 | `run int / ✓ POST /assistant/turns answers 503 without a key and production warns once` | pass |
| C20 | `run unit / ✓ config: ANTHROPIC_API_KEY is optional and an empty value is unset` | pass |
| C21 | `run int / ✓ POST /assistant/turns sends the provider the turn and the agenda facts only` | pass |
| C22 | `run unit / ✓ ClaudeProvider posts to /v1/messages with claude-haiku-5-5 and no thread` | pass |
| C22 | `run unit / ✓ the assistant calls the Messages API only` | pass |
| C23 | `run int / ✓ POST /assistant/turns keeps no conversation between turns` | pass |
| C24 | `run int / ✓ POST /assistant/turns reads only the signed-in tenant's places and settings` | pass |
| C25 | `run int / ✓ logging: no patient canary from the assistant reaches the logs` | pass |
| C25 | `run int / ✓ POST /assistant/turns answers 503 when the provider takes over 30 s` | pass |
| C26 | `run int / ✓ POST /assistant/turns logs one assistant.turn line of chosen fields per turn` | pass |
| C27 | `run int / ✓ POST /assistant/turns records turns, durations and proposals by outcome and kind` | pass |
| C28 | `run unit / ✓ the eval set holds 40 cases, each complete, with unique ids and fake phones` | pass |
| C29 | `run unit / ✓ the eval set covers every situation the plan lists` | pass |
| C30 | `run unit / ✓ the eval runs each case through runTurn and prints each result, the rate, turns and tokens` | pass |
| C30 | `run unit / ✓ pnpm eval:assistant runs the eval with ClaudeProvider` | pass |
| C31 | `run unit / ✓ a case passes only when every turn's outcome matches` | pass |
| C32 | `run unit / ✓ the eval passes at 90% with no date rule broken, and names what broke the bar` | pass |
| C33 | `run unit / ✓ ci: the assistant-eval job runs the eval in staging only when the assistant changed` | pass |
| C33 | `run unit / ✓ assistant-eval-scope says whether the assistant or its eval changed` | pass |
| C34 | `run unit / ✓ the eval writes the pass rate, failing ids and tokens to the job summary` | pass |
| C35 | `run unit / ✓ the assistant's model is a constant, not configuration` | pass |
| C36 | `pnpm eval:assistant` | **fail** |
| C37 | `run unit / ✓ docs: ADR 0020, the design, the environments rows and provision name the Anthropic key` | pass |
| C38 | `walk - after the deploy, sign in on fairy.obogoni.dev, send the turn from the browser console, and read fairy.` | **no Walked line** |
| C39 | `run unit / ✓ past 12 entries a question becomes nothing, so the next turn is never refused` | pass |
| C39 | `run int / ✓ POST /assistant/turns answers nothing instead of a question past 12 entries` | pass |
| C40 | `run unit / ✓ with more than 6 places the place question offers no choices` | pass |
| C41 | `gh api repos/obogoni/fairy/issues/41 --jq .body / grep -q 'ADR 0020' && ! gh api repos/obogoni/fairy/issues/41` | pass |
| C42 | `run unit / ✓ today's weekday named alone is asked whatever the model labels it` | pass |
| C43 | `run unit / ✓ with two or more places a proposal's place must be named or chosen` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm build` | pass |

## Output

`Run int` - exit 0

```
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > unknown GET paths fall back to index.html with no-cache 31ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > a web manifest under /assets/app/ is served as application/manifest+json 6ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > hashed assets are immutable for a year 3ms

 Test Files  17 passed (17)
      Tests  146 passed (146)
   Start at  12:01:48
   Duration  69.61s (tests 85%, import 14%)

 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy
```

`Run unit` - exit 0

```
 ✓ |unit| src/server/features/tenant/authority.test.ts > authority > safeReturnTo keeps paths inside Fairy and falls back to / 0ms
 ✓ |unit| src/server/metrics/http-metrics.test.ts > http metrics > knownMethod keeps the standard methods 3ms
 ✓ |unit| src/server/metrics/http-metrics.test.ts > http metrics > knownMethod turns anything else into _OTHER 1ms
 ✓ |unit| src/client/features/workplace/archive-text.test.ts > futureLine counts one future appointment in the singular and more in the plural 2ms
 ✓ |unit| src/client/features/workplace/settings-options.test.ts > settings options map each label to its stored value 4ms
 ✓ |unit| tests/repo/appointment-changes.test.ts > the docs list the new problem types and mark the hidden controls ended by #9 2ms
 ✓ |unit| src/client/common/paths.test.ts > agendaPath is Hoje for today and the week of the date otherwise 3ms

 Test Files  37 passed (37)
      Tests  154 passed (154)
   Start at  12:02:59
   Duration  5.48s (tests 81%, import 16%, worker 2%, transform 2%)

    Isolate  37 workers spawned · ~117ms startup each (spawn + environment, per file)
             at least ~1.32s faster with isolate: false — reuses workers across files instead of one per file
```

`pnpm eval:assistant` - exit 1

```
$ tsx scripts/eval-assistant.mts
ANTHROPIC_API_KEY is not set: the eval calls Anthropic with the staging key.
[ELIFECYCLE] Command failed with exit code 1.
```

`gh api repos/obogoni/fairy/issues/41 --jq .body / grep -q 'ADR 0020' && ! gh api repos/obogoni/fairy/issues/41` - exit 0

```
(no output)
```
