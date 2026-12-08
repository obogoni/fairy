# message-box proofs

**HEAD**: a87c674
**Tree**: clean
**Shell**: /bin/sh
**Result**: 80 pass, 23 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser - at 390 × 844 on the captures' Monday, open Hoje, save captures/01-hoje.running.png` | **not judged** (screens.md) |
| C1 | `browser - at 390 × 844 on the captures' Monday, open Semana, save captures/02-semana.running.png` | **not judged** (screens.md) |
| C1 | `run e2e / ✓ [phone] › e2e/assistant-box.spec.ts › the phone bar and its plus on Hoje and Semana` | pass |
| C2 | `browser - at 390 × 844 on the captures' Monday, tap the bar, save captures/03-aberto.running.png` | **not judged** (screens.md) |
| C2 | `run e2e / ✓ [phone] › e2e/assistant-box.spec.ts › the bar opens the empty box` | pass |
| C3 | `browser - at 1440 × 900 on the captures' week, open the agenda, save captures/20-desktop-semana.running.png` | **not judged** (screens.md) |
| C3 | `browser - at 1440 × 900 on the captures' week, focus the bar, save captures/21-desktop-aberto.running.png` | **not judged** (screens.md) |
| C3 | `run e2e / ✓ [desktop] › e2e/assistant-box.spec.ts › the desktop bar under the header shows its help line on fo` | pass |
| C4 | `run unit / ✓ sendable takes 1 to 4,000 characters after trimming` | pass |
| C4 | `run e2e / ✓ [phone] › e2e/assistant-box.spec.ts › Enviar is enabled for 1 to 4,000 characters` | pass |
| C4 | `run e2e / ✓ [desktop] › e2e/assistant-box.spec.ts › Enviar is enabled for 1 to 4,000 characters` | pass |
| C5 | `browser - at 390 × 844 on the captures' Monday, copy the capture's message, tap the bar, "Colar mensagem", sav` | **not judged** (screens.md) |
| C5 | `run e2e / ✓ [phone] › e2e/assistant-box.spec.ts › Colar mensagem pastes the clipboard's text and marks it` | pass |
| C6 | `browser - at 1440 × 900 on the captures' week, paste the capture's message into the bar, save captures/22-desk` | **not judged** (screens.md) |
| C6 | `run e2e / ✓ [phone] › e2e/assistant-box.spec.ts › a keyboard paste into an empty box marks it, and emptying th` | pass |
| C6 | `run e2e / ✓ [desktop] › e2e/assistant-box.spec.ts › a keyboard paste into an empty box marks it, and emptying ` | pass |
| C7 | `run e2e / ✓ [phone] › e2e/assistant-box.spec.ts › Colar mensagem with nothing to read only focuses the box` | pass |
| C8 | `browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h" with the answer held` | **not judged** (screens.md) |
| C8 | `browser - at 1440 × 900 on the captures' week, send "Marcar Pedro Martins quinta às 15h" from the bar with the` | **not judged** (screens.md) |
| C8 | `run e2e / ✓ [phone] › e2e/assistant-box.spec.ts › Enviar sends the request and shows it while reading` | pass |
| C8 | `run e2e / ✓ [desktop] › e2e/assistant-box.spec.ts › Enviar sends the request and shows it while reading` | pass |
| C9 | `run e2e / ✓ [phone] › e2e/assistant-box.spec.ts › while a turn reads the reply box types but sends nothing` | pass |
| C10 | `browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h", answered by the wor` | **not judged** (screens.md) |
| C10 | `browser - at 1440 × 900 on the captures' week, the same from the bar, save captures/24-desktop-pergunta.runnin` | **not judged** (screens.md) |
| C10 | `run unit / ✓ questionText words each of the five fields` | pass |
| C10 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › a question shows its choices and the reply box` | pass |
| C10 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › a question shows its choices and the reply box` | pass |
| C11 | `run unit / ✓ choiceLabel names workplaces, dates, times and lengths as the form does` | pass |
| C11 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › a question without choices shows the reply box only` | pass |
| C12 | `browser - at 390 × 844 on the captures' Monday, paste the capture's message, send, tap "Odonto Centro", answer` | **not judged** (screens.md) |
| C12 | `browser - at 1440 × 900 on the captures' week, the same from the bar, save captures/25-desktop-resposta.runnin` | **not judged** (screens.md) |
| C12 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › a choice and a typed answer are sent with the last transcr` | pass |
| C12 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › a choice and a typed answer are sent with the last trans` | pass |
| C13 | `browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h no Odonto Centro", an` | **not judged** (screens.md) |
| C13 | `browser - at 1440 × 900 on the captures' week, the same from the bar, save captures/26-desktop-agendar.running` | **not judged** (screens.md) |
| C13 | `run unit / ✓ proposalDraft fills the form from a proposal with a new submission id` | pass |
| C13 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › a proposal opens Nova consulta filled, with the banner` | pass |
| C13 | `run e2e / ✓ [desktop] › e2e/assistant-proposal.spec.ts › a proposal opens Nova consulta filled, with the banne` | pass |
| C14 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › Ver conversa shows the conversation and keeps the draft` | pass |
| C14 | `run e2e / ✓ [desktop] › e2e/assistant-proposal.spec.ts › Ver conversa shows the conversation and keeps the dra` | pass |
| C15 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › after the hand-off the conversation offers Abrir consul` | pass |
| C16 | `run unit / ✓ edited compares each field as the booking request normalises it` | pass |
| C16 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › a saved proposal sends origin with edited and ends the ` | pass |
| C16 | `run e2e / ✓ [desktop] › e2e/assistant-proposal.spec.ts › a saved proposal sends origin with edited and ends th` | pass |
| C17 | `run unit / ✓ originOf sends origin only for a draft from a proposal` | pass |
| C17 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › a booking from the form sends no origin` | pass |
| C18 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › a saved proposal sends origin with edited and ends the ` | pass |
| C18 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › a proposal saved twice ends the conversation at the rep` | pass |
| C19 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › a reload keeps the proposal's form, banner and origin` | pass |
| C20 | `run int / ✓ POST /appointments takes origin only as kind assistant with a boolean edited` | pass |
| C21 | `run int / ✓ origin is never stored, echoed or logged` | pass |
| C22 | `run int / ✓ fairy.appointment.bookings counts each 201 by origin and edited` | pass |
| C22 | `run int / ✓ a repeat, a refusal, an overlap or no session counts nothing` | pass |
| C23 | `run unit / ✓ the booking form names other days by weekday, date and month` | pass |
| C23 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Outro dia picks any date and the chip shows it` | pass |
| C24 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › nothing of the conversation is kept in storage or the addr` | pass |
| C25 | `run int / ✓ origin does not change how another tenant's workplace is refused` | pass |
| C26 | `browser - at 390 × 844 on the captures' Monday, type Fernanda Dias, today, 14:30, 60 min, Clínica Bela Vista i` | **not judged** (screens.md) |
| C26 | `browser - at 1440 × 900 on the captures' week, the same, save captures/27-desktop-substituir.running.png` | **not judged** (screens.md) |
| C26 | `run unit / ✓ unsavedLine describes the draft in the summary format` | pass |
| C26 | `run unit / ✓ startForm opens the proposal, the draft as left, or asks first` | pass |
| C26 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › a typed draft in the tab asks before the proposal repla` | pass |
| C26 | `run e2e / ✓ [desktop] › e2e/assistant-proposal.spec.ts › a typed draft in the tab asks before the proposal rep` | pass |
| C27 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › Trocar pela do pedido replaces the draft with the propo` | pass |
| C28 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › Continuar keeps the draft and the proposal stays in the` | pass |
| C29 | `run unit / ✓ startForm opens the proposal, the draft as left, or asks first` | pass |
| C29 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › Ver conversa shows the conversation and keeps the draft` | pass |
| C30 | `browser - at 390 × 844 on the captures' Monday, paste "Obrigado, doutora! Até quinta", send, answered by nothi` | **not judged** (screens.md) |
| C30 | `browser - at 1440 × 900 on the captures' week, the same from the bar, save captures/33-desktop-nada.running.pn` | **not judged** (screens.md) |
| C30 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › nothing found offers another request and the form` | pass |
| C30 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › nothing found offers another request and the form` | pass |
| C31 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › nothing found offers another request and the form` | pass |
| C31 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › nothing found offers another request and the form` | pass |
| C32 | `browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h", answered 503, save ` | **not judged** (screens.md) |
| C32 | `browser - at 1440 × 900 on the captures' week, the same from the bar, save captures/34-desktop-indisponivel.ru` | **not judged** (screens.md) |
| C32 | `run unit / ✓ turnResult maps every answer to what the conversation shows` | pass |
| C32 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › an unavailable assistant keeps the request and tries again` | pass |
| C32 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › an unavailable assistant keeps the request and tries aga` | pass |
| C32 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › a turn with no answer in 35 seconds is unavailable` | pass |
| C33 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › an unavailable assistant keeps the request and tries again` | pass |
| C33 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › an unavailable assistant keeps the request and tries aga` | pass |
| C34 | `browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h", answered 429, save ` | **not judged** (screens.md) |
| C34 | `browser - at 1440 × 900 on the captures' week, the same from the bar, save captures/35-desktop-limite.running.` | **not judged** (screens.md) |
| C34 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › the daily cap keeps the request and offers the form only` | pass |
| C34 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › the daily cap keeps the request and offers the form only` | pass |
| C35 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › a turn answered 401 signs out` | pass |
| C36 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › Agendar pelo formulário opens the form and keeps the conve` | pass |
| C36 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › Agendar pelo formulário opens the form and keeps the con` | pass |
| C37 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › Preencher sem o assistente abandons the turn` | pass |
| C38 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › the close button and Escape end the conversation` | pass |
| C38 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › the close button and Escape end the conversation` | pass |
| C39 | `run e2e / ✓ [phone] › e2e/assistant-proposal.spec.ts › the form's close button returns to the conversation` | pass |
| C39 | `run e2e / ✓ [desktop] › e2e/assistant-proposal.spec.ts › the form's close button returns to the conversation` | pass |
| C40 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › a new request from the desktop bar starts a new conversa` | pass |
| C41 | `run e2e / ✓ [phone] › e2e/assistant-turns.spec.ts › the conversation is announced and works with the keyboard` | pass |
| C41 | `run e2e / ✓ [desktop] › e2e/assistant-turns.spec.ts › the conversation is announced and works with the keyboar` | pass |
| C42 | `run unit / ✓ a stored draft without a proposal mark reads as a form draft` | pass |
| C43 | `run e2e / ✓ [phone] › e2e/assistant-box.spec.ts › the bar shows on Hoje and Semana only` | pass |
| C43 | `run e2e / ✓ [desktop] › e2e/assistant-box.spec.ts › the bar shows on Hoje and Semana only` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm build` | pass |

## Output

`Run e2e` - exit 0

```
  262 passed (2.9m)
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Recreate 
 Container fairy-db-1 Recreated 
 Container fairy-db-1 Starting 
 Container fairy-db-1 Started 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ nest build && vite build --config vite.config.mts
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (scripts/worktree-env.ts:3:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.
[WebServer] $ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`Run unit` - exit 0

```
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > the eval passes at 90% with no date rule broken, and names what broke the bar 1899ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice importing another slice and allows common and its own files 3684ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice reaching another slice through features/ 38ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses common importing a slice 16ms
 ✓ |unit| tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options live 1ms
 ✓ |unit| tests/repo/client-layout.test.ts > ADR 0017 records the slice rule and zod/mini, indexed and linked from the conventions 1ms
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > the eval writes the pass rate, failing ids and tokens to the job summary 69ms

 Test Files  39 passed (39)
      Tests  165 passed (165)
   Start at  17:14:03
   Duration  4.54s (tests 53%, import 40%, worker 3%, transform 3%)

    Isolate  39 workers spawned · ~415ms startup each (spawn + environment, per file)
             at least ~1.06s faster with isolate: false — reuses workers across files instead of one per file
```

`Run int` - exit 0

```
 ✓ |integration| src/server/features/health/health.int.test.ts > health > GET /health/ready is ok when select 1 succeeds 32ms
 ✓ |integration| src/server/features/health/health.int.test.ts > health > GET /health/ready is 503 unavailable when the database is down 16ms
 ✓ |integration| src/server/features/tenant/throttle.int.test.ts > throttling > the sign-in routes allow 10 requests a minute per address 92ms

 Test Files  18 passed (18)
      Tests  151 passed (151)
   Start at  17:14:09
   Duration  71.20s (tests 78%, import 21%, transform 1%)

 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy
```
