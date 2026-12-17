# Move and cancel Tasks

**Approved**: 2026-12-14 - user: "Yeah, go ahead and build it."
**Slice gate**: `docker compose up -d --wait db oidc && pnpm vitest run --reporter=verbose src/shared src/server/features/assistant src/server/features/appointment src/client && pnpm build && pnpm exec playwright test assistant- --reporter=list`
**Run unit**: `pnpm vitest run --project unit --reporter=verbose`
**Run int**: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
**Run e2e**: `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test assistant-move assistant-choose assistant-cancel --reporter=list`
**Build**: `pnpm format:check; pnpm lint; pnpm typecheck; docker compose up -d --wait db oidc && pnpm test; pnpm build; pnpm exec playwright test --reporter=list`

## Slices

- [x] **S1** A move with one match opens "Editar consulta" filled in - MC-01, MC-03, MC-06, MC-28
  Where: `src/shared/assistant.ts`, new `src/server/features/assistant/agenda.ts`, `turn.ts`, `outcome.ts`, `prompt.ts`, `assistant.service.ts`, `src/server/features/appointment/appointment.service.ts` (exports), `src/server/test-support/fake-assistant-provider.ts`, new `move-and-cancel.int.test.ts`, `src/client/common/assistant.tsx`, `src/client/common/proposal.ts`, `edit-page.tsx`, `draft.ts`, `tests/e2e/assistant-support.ts`, new `tests/e2e/assistant-move.spec.ts`
  Builds: `.specs/features/move-and-cancel/captures/12-editar.png`, `.specs/features/move-and-cancel/captures/30-desktop-editar.png`
- [x] **S2** The search keeps to its rules and sends the model only what it needs - MC-02, MC-04, MC-05, MC-16
  Where: `agenda.ts` + new `agenda.test.ts`, `turn.ts` + `turn.test.ts`, `move-and-cancel.int.test.ts`
- [x] **S3** A move asks for what is missing and refuses a past date - MC-07, MC-08, MC-09, MC-15
  Where: `outcome.ts` + `outcome.test.ts`, `turn.ts`, `move-and-cancel.int.test.ts`
- [x] **S4** Several matches become cards the dentist taps - MC-11, MC-12, MC-13, MC-14, MC-41, MC-23, MC-24
  Where: `outcome.ts`, `turn.ts`, `src/client/common/assistant-rules.ts` + test, `src/client/features/agenda/assistant.tsx`, new `tests/e2e/assistant-choose.spec.ts`
  Builds: `.specs/features/move-and-cancel/captures/10-varias.png`, `.specs/features/move-and-cancel/captures/28-desktop-varias.png`
- [x] **S5** No match asks for the name; "Nenhuma destas" and "Procurar na agenda" - MC-25, MC-26, MC-27
  Where: `src/client/common/assistant.tsx`, `src/client/features/agenda/assistant.tsx`, `tests/e2e/assistant-choose.spec.ts`
  Builds: `.specs/features/move-and-cancel/captures/11-nenhuma.png`, `.specs/features/move-and-cancel/captures/29-desktop-nenhuma.png`
- [x] **S6** Saving a move sends its origin and is counted - MC-21, MC-22, MC-29, MC-30, MC-31, MC-40
  Where: `src/shared/appointment.ts`, `appointment.service.ts`, `appointment.metrics.ts`, `origin.int.test.ts`, `edit-page.tsx`, `draft.ts`, `proposal.ts`, `tests/e2e/assistant-move.spec.ts`
- [x] **S7** A cancel opens the appointment with the card - MC-10, MC-33, MC-34, MC-35, MC-36, MC-37
  Where: `outcome.ts`, `prompt.ts`, `src/client/common/assistant.tsx`, `src/client/features/agenda/parts.tsx`, `phone.tsx`, `desktop.tsx`, new `tests/e2e/assistant-cancel.spec.ts`
  Builds: `.specs/features/move-and-cancel/captures/13-cancelar.png`, `.specs/features/move-and-cancel/captures/31-desktop-cancelar.png`
- [x] **S8** The turn keeps its bounds, logs and metrics - MC-17, MC-18, MC-19, MC-20
  Where: `assistant.service.ts`, `assistant.metrics.ts`, `move-and-cancel.int.test.ts`
- [x] **S9** A move over an unsaved edit asks first - MC-32, MC-39
  Where: `edit-page.tsx`, `draft.ts`, `booking-page.tsx` (the sheet's edit words), `tests/e2e/assistant-move.spec.ts`
- [x] **S10** The eval scores moves and cancels; ADR 0020 names what a search sends - MC-38
  Where: `eval/cases.ts`, `eval/run-eval.ts` + its test, `docs/adr/0020-anthropic-as-the-assistants-provider.md`
  Gate also runs: `pnpm eval:assistant` when a key is configured locally; otherwise the CI `assistant-eval` job on the pull request (C9)

## Checks

**C1** - Several matches on the phone match the capture (MC-23)
Proof: browser captures/10-varias.running.png

**C2** - Several matches on the desktop match the capture (MC-23)
Proof: browser captures/28-desktop-varias.running.png

**C3** - No match on the phone matches the capture (MC-25)
Proof: browser captures/11-nenhuma.running.png

**C4** - No match on the desktop matches the capture (MC-25)
Proof: browser captures/29-desktop-nenhuma.running.png

**C5** - The move's "Editar consulta" on the phone matches the capture (MC-28)
Proof: browser captures/12-editar.running.png

**C6** - The move's "Editar consulta" on the desktop matches the capture (MC-28)
Proof: browser captures/30-desktop-editar.running.png

**C7** - The cancel card on the phone matches the capture (MC-33)
Proof: browser captures/13-cancelar.running.png

**C8** - The cancel card on the desktop matches the capture (MC-33)
Proof: browser captures/31-desktop-cancelar.running.png

**C9** - The eval set holds at least 12 move and cancel cases, scored on kind and appointment (MC-38); the real-model run at 90% is the CI `assistant-eval` job on the pull request
Proof: run unit | MC-38

## Handoff

**Settled mid-build:** Proofs - `Run e2e` runs this feature's three e2e files only; the `Build` line still runs the whole suite. The Message box test "a turn with no answer in 35 seconds is unavailable" failed twice in the cold run after `pnpm build` (100 ms margin on a running clock) and passes alone; it is drafted as tech debt, not fixed here. S10 - the eval keeps the FRY-41 booking set as is and adds a separate set of 14 change cases, so no FRY-41 eval test changes (obogoni had approved updating it: "Update it as described (Recommended)"). S8 - the FRY-41 log test lists `searches` and asserts 0 on booking turns; user: "Add searches to the list (Recommended)". S1 - the move's change line is today's edit line (AD-041); user: "Today's line everywhere". S1 - the FRY-41 test "the outcome tool takes one proposal…" asserts the new tools and tool_choice; user: "Update the two assertions (Recommended)"
**Dispatched:** Verifier and screens sub-agent round 1, at 34ad9f02f6bce187fc45c8cdf129d1ee374c549e - both returned. Screens sub-agent round 2, at d9af63da8254179311f1e7f1007a575263587a2e, on the rows that differed - returned; its remaining rows accepted by obogoni
**Walked:** 2026-12-15, against the built app (`pnpm build`, then `E2E_DATABASE=fairy_e2e_wt_feat_fry_43_move_and_cancel node scripts/e2e-server.mjs 3102`), at 390 × 844 and 1440 × 900, scale 2, clock fixed on the captures' Monday 30 Nov 2026 10:20 São Paulo, browser in Asia/Tokyo. `node .specs/features/move-and-cancel/pictures.mjs 3102` signs in a fresh invited dentist per width, books the captures' week plus Juliana Rocha (Qui 3 dez 11:30, Odonto Centro, (11) 90000-0002) and Juliana Moraes (Qui 3 dez 16:00, Clínica Bela Vista), and answers `POST /assistant/turns` with a route stub: no Anthropic key is configured locally, so the real turn is proven by the integration tests and the CI eval. Choose the appointment: "Remarcar a Juliana de quinta para sexta, mesmo horário" sent from the bar shows "Qual consulta?", "Encontrei duas com esse nome.", two cards and "Nenhuma destas" (10, 28); tapping Juliana Rocha with a move answered opens her edit. No match: the pasted "Oi, aqui é a Teresa. Vou precisar desmarcar a de amanhã, desculpa" shows the no-match prompt, "Procurar na agenda" and "Nome do paciente" (11, 29). Move: the same request answered with Rocha's move to Sex 4 dez 11:30 opens "Editar consulta" filled, the banner and "Era qui 3, 11:30 → agora sex 4, 11:30 · Odonto Centro" (12, 30); "Salvar alterações" saves it. Cancel: "Oi, aqui é a Juliana. Vou precisar desmarcar a de quinta, desculpa" answered with Rocha's cancel opens her appointment with the card above today's screen (13, 31); its "Cancelar consulta" lands on the week with the undo. The back link reads "‹ Semana" because the appointment is on another day than today (today's rule)
