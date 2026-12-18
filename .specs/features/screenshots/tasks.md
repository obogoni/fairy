# Screenshots Tasks

**Approved**: 2026-12-16 - user: "approved, build it"

**Slice gate**: `docker compose up -d --wait db oidc && pnpm vitest run --reporter=verbose src/shared src/server/features/assistant src/server/common src/client && pnpm build && pnpm exec playwright test assistant- --reporter=list`
**Run unit**: `pnpm vitest run --project unit --reporter=verbose`
**Run int**: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
**Run e2e**: `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test assistant-print --reporter=list`
**Build**: `pnpm format:check; pnpm lint; pnpm typecheck; docker compose up -d --wait db oidc && pnpm test; pnpm build; pnpm exec playwright test --reporter=list`

## Slices

- [x] **S1** Book from a print on the phone, end to end: "Anexar print", the attach sheet, "Ler print", the thread's thumbnail - SHOT-01, SHOT-07, SHOT-10, SHOT-11, SHOT-14, SHOT-16, SHOT-17, SHOT-18
  Where: `src/shared/assistant.ts` + test, `src/server/configure-app.ts`, `package.json` (`express` at the version Nest pins), `src/server/features/assistant/prompt.ts` + `prompt.test.ts`, new `screenshots.int.test.ts`, new `src/client/common/screenshot.ts`, `src/client/common/assistant.tsx`, `src/client/features/agenda/assistant.tsx` + `assistant.css`, `tests/e2e/assistant-support.ts`, new `tests/e2e/assistant-print.spec.ts` (a fixture JPEG with EXIF GPS for SHOT-10)
  Builds: `.specs/features/screenshots/captures/03-aberto.png` ("Anexar print" only), `.specs/features/screenshots/captures/14-print.png`
- [x] **S2** The assistant reads a print like a message: the instructions, `screenshotText` under the word checks, and the 8 eval cases - SHOT-02, SHOT-03, SHOT-04, SHOT-05, SHOT-06, SHOT-23, SHOT-30
  Where: `prompt.ts`, `outcome.ts`, `turn.ts` + `turn.test.ts`, `eval/cases.ts`, new `eval/screenshot-cases.ts`, new `eval/screenshots/` (`render.mts`, `load.ts`, 8 JPEGs), `eval/run-eval.ts`, `eval/eval.test.ts`
  Gate also runs: `pnpm eval:assistant` when a key is configured locally; otherwise the CI `assistant-eval` job (C9). After this slice, ask the user before pushing the branch as a draft pull request, so the real eval runs before the screens are built
- [x] **S3** Every phone control attaches, and the conversation stops at 2 prints - SHOT-08, SHOT-09, SHOT-13, SHOT-15, SHOT-24
  Where: `src/client/common/assistant.tsx` (`pending`, `attach`), `src/client/features/agenda/assistant.tsx` (`PhoneAssistantBar`, `Compose`, `ReplyBox`), `tests/e2e/assistant-print.spec.ts`; AD-033's status in `.specs/STATE.md` becomes `ended by FRY-44`, its rule met
  Builds: `.specs/features/screenshots/captures/01-hoje.png`, `.specs/features/screenshots/captures/04-colando.png`, `.specs/features/screenshots/captures/07-resposta.png`
- [x] **S4** The desktop bar attaches by button, Ctrl+V and drop - SHOT-25, SHOT-26, SHOT-27, SHOT-28
  Where: `DesktopAssistantBar`, `DesktopAssistantPanel`, `assistant.css`, `tests/e2e/assistant-print.spec.ts`
  Builds: `.specs/features/screenshots/captures/21-desktop-aberto.png`, `.specs/features/screenshots/captures/32-desktop-print.png`
- [x] **S5** The server keeps its bounds: nothing written, a count logged - SHOT-20, SHOT-21, SHOT-22
  Where: `assistant.service.ts`, `assistant.metrics.ts`, `screenshots.int.test.ts`, `docs/adr/0020-anthropic-as-the-assistants-provider.md`, `tests/repo/assistant-docs.test.ts`
- [x] **S6** The tab keeps the print to itself and through failures - SHOT-12, SHOT-19, SHOT-29
  Where: `src/client/common/screenshot.ts`, `src/client/common/assistant.tsx`, `tests/e2e/assistant-print.spec.ts`

## Checks

**C1** - The phone bar's image button matches the capture (SHOT-08)
Proof: browser captures/01-hoje.running.png

**C2** - The open box with "Anexar print" matches the capture (SHOT-08)
Proof: browser captures/03-aberto.running.png

**C3** - "Print" beside a pasted message matches the capture (SHOT-24)
Proof: browser captures/04-colando.running.png

**C4** - The reply box's image button matches the capture (SHOT-15)
Proof: browser captures/07-resposta.running.png

**C5** - A print attached on the phone matches the capture (SHOT-11)
Proof: browser captures/14-print.running.png

**C6** - The desktop bar with the image button and the Ctrl+V help line matches the capture (SHOT-25)
Proof: browser captures/21-desktop-aberto.running.png

**C7** - A print attached in the desktop bar matches the capture (SHOT-26)
Proof: browser captures/32-desktop-print.running.png

**C8** - The thread's "PRINT ANEXADO" with the thumbnail and the note, which no capture draws, on both widths (SHOT-07)
Proof: walk - after S6, at 390 × 844 and 1440 × 900

**C9** - The 8 screenshot cases pass at 90% with no wrong date where a question was expected against the real model (SHOT-23); the offline run proves the set and its scoring
Proof: run unit | SHOT-23

## Handoff

**Settled mid-build:** S1 - SHOT-16 (the route's 6 MB limit and the 2-screenshot count) moved from S5 to S1: a reduced phone screenshot is over 100 kB, so S1's path needs the limit. Two Message box e2e tests that encoded AD-033 change: `assistant-box.spec.ts` asserts "Anexar print" is in the box, and `assistant-turns.spec.ts` tabs through it to "Enviar" - user: "Flip and add a Tab (Recommended)". S2 - three departures from design.md's Eval component, none changing a criterion: the runner reads a new `everyEvalCase` (`allEvalCases` plus `screenshotCases`), so `change-cases.test.ts`'s check on `allEvalCases` stays as written; the cases load their JPEGs at import, so `EvalTurn.message` keeps its type and no `toMessage` is needed; the render script is `scripts/render-eval-screenshots.mts`, since the server compiles to CommonJS and scripts live under the tools tsconfig. S2 also fixes a type error in S1's `tests/e2e/print-support.ts`, which S1's gate (no type check) let through. Four more `assistant-box.spec.ts` lines that encoded AD-033 flip to expect the control (:40 and :165 in S3, :97 and :108 with the HELP line in S4) - user: "Flip all four (Recommended)". The real eval on PR #67 (run 49904726565): 7 of 8 screenshot cases, 59/62 overall; `with-note` asked the date instead of proposing it. S3 - the bar's image button shows only with no conversation in the tab: with one, the bar reopens it, and its reply box attaches instead (SHOT-09, SHOT-15). S4 - `assistant-turns.spec.ts`'s keyboard test tabs through the desktop bar's image button too, as approved for its phone half. S4 gate - 103 of 104 e2e green; the one red is FRY-68's "a turn with no answer in 35 seconds is unavailable" under the full parallel run, green alone; S5's and S6's gates had the same single FRY-68 red (its "no alert yet" check at 34.9 s of 35 on a running clock), with no client change in S5; one earlier gate run hung at the sign-in page for every test, and sign-in passed alone at both S3 and S4, so it was the machine. S5 - FRY-41's log-key and metric-attribute tests in `assistant.int.test.ts` list `images` and the turns counter's `input` - user: "Extend the lists (Recommended)". Screens after round 2 - the rows from today's agenda (capture 01's Depois rows and list, the desktop week's "Paulo / Mendes" wrap) - user: "Accept all four (Recommended)"; this slice's small rows (desktop chip, attach card, bar button) - user: "Fix to size and accept (Recommended)", fixed in ad00fb0. SHOT-07's wording reads "on the left as a pasted message is shown", as Q1's answer chose; it had said "on the dentist's side".
**Dispatched:** Verifier and screens sub-agent round 1, at bd301bbc951634d21bbfe37d1aa767d0f480fbca - both returned. Screens sub-agent round 2, at e6e7fad3c050b5a067ea9b3a65121e75b2822b4c - returned; its remaining rows accepted by obogoni
**Walked:** 2026-12-17, against the built app (`pnpm build`, then `E2E_DATABASE=fairy_e2e_wt_feat_fry_44_screenshots node scripts/e2e-server.mjs 3103`), at 390 × 844 and 1440 × 900, scale 2, clock fixed on the captures' Monday 30 Nov 2026 10:20 São Paulo, browser in Asia/Tokyo. `node .specs/features/screenshots/pictures.mjs 3103` signs in a fresh invited dentist per width, books the captures' week (Clínica Bela Vista, Odonto Centro, Consultório Jardins; "Cancelados (1)"), and answers `POST /assistant/turns` with a route stub: no Anthropic key is configured locally, so the real reading is proven by the CI eval (run 49904726565). Phone: Hoje shows the bar's image button (01); "Peça ao assistente" opens the box with "Colar mensagem" and "Anexar print" (03); "Colar mensagem" with a patient message on the clipboard shows "Print" beside "Enviar" (04); sending it, tapping "Odonto Centro" on "Em qual local?" and typing "Pedro Martins" shows the reply box's image button (07); "Anexar print" with a fake chat named print-conversa.jpg shows the attach sheet (14), and "Ler print" shows "PRINT ANEXADO", the thumbnail and the note in the thread (C8, e2e SHOT-07). Desktop: focusing the bar shows the image button and the Ctrl+V help line (21); dropping print-conversa.jpg on the bar shows its chip and "Ler print" (32); Enter opens the panel with the print (e2e SHOT-28)
