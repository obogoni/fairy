# Screens

**Approved**: 2026-12-17 - user: "Approved"
**Settled mid-build:** none
**Review:** sent at 2c6e34a
**Fix pass:** done - finding 2: Já salvo's stored booking now matches the form (Hoje, 17:00, Clínica Bela Vista); finding 3: Nenhuma pastes Teresa's message. Finding 1 (time fields pictured as 03:00 PM) not fixed: neither the context's `locale`, Chromium's `--lang` nor `LANG`/`LANGUAGE` in the run-server's launch options changes the Docker browser's time field (probe 2026-12-17), so it needs its own look at ADR 0024's browser; the baselines picture main as it is
**Break the plan:** not owed - no third-party write, and no new one-way door: it copies ADR 0024's layout, browser and projects as they are

## Problem

FRY-73 added screenshot tests for one screen: Hoje, on the phone and the desktop. Every other approved screen in `docs/design/README.md`'s index - Semana, Mês, Consulta, Agendar, Editar, Cancelados, Ajustes, the agenda states, the appointment sheets and the assistant states - can move without a check failing (`ls tests/screens/__screens__` holds only `hoje-*`).

FRY-71, the move to Tailwind, restyles every screen. A pure restyle has no drawing to compare against, so "zero screenshot diffs" is its only proof that nothing moved. A screen without pictures can change during it and pass every gate, and the dentist is the one who opens it.

When this ships, every state of the index that the app on `main` can show has a committed picture and aria snapshot at each width it exists on, so a restyle that moves any of them fails Gate 8 with a diff.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A real patient's name or phone ends up in a committed picture in this public repo (D4, ADR 0012) | Every test seeds only names, phones and messages invented in `tests/` through the e2e helpers; the e2e server reaches no other data | 3 |
| A screenshot test flakes and blocks pull requests | Clock pinned in every test; UUIDs masked in aria snapshots; held requests for in-flight states; `pnpm screens --repeat-each=3` locally and Gate 8 on the pull request | 1, 2 |
| The client changes in this ticket, so the pictures are not of `main` as it is | No file under `src/` in the branch's diff against `main` | 4 |
| A state of the index is skipped silently | Each state is a criterion below or an `Out of scope` row; the reviewer checks the index row by row | 5-34 |

## External behavior

None - no third party is touched: the assistant's endpoint is stubbed in the browser by `tests/e2e/assistant-support.ts`'s `stubTurns`, as every assistant e2e test does.

## Shape

This reuses everything FRY-73 built - the `screens-phone` and `screens-desktop` projects, the Docker browser, `ariaTree`, `snapshotPathTemplate` - and the e2e helpers that already reach each state (`monday`, `seed`, `stubTurns`, `hold`, `fail`, `endSession`, `setStatus`). No rule changes an outcome: the tests only picture what is there, so their only logic is putting a screen into a state with fixed data.

1. `pnpm screens` / Gate 8 (exists) -> Playwright config (exists) - runs `tests/screens/*.spec.ts` in `screens-phone` and `screens-desktop`
2. `tests/screens/<area>.spec.ts` (new, one per area) - pins the clock, seeds invented data with `tests/e2e/*-support.ts` (exists), reaches a state, takes `toHaveScreenshot('<state>.png')` and the masked aria snapshot `<state>.aria.yml`; a shared `shoot(page, name)` (new, in `tests/screens/aria.ts` or beside it) does both
3. out: `tests/screens/__screens__/<state>-screens-<project>.png` and `<state>-aria-screens-<project>.yml`, committed

```mermaid
flowchart LR
    A["1. pnpm screens / Gate 8 (exists)"] --> B["screens-phone, screens-desktop (exists)"]
    B --> C["2. tests/screens/area.spec.ts (new)"]
    C --> D["tests/e2e/*-support.ts (exists)"]
    D --> E["e2e server + Postgres + mock issuer (exists)"]
    C --> F["3. out: committed baselines (door 1 of ADR 0024, exists)"]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate; the e2e database is seeded per test as today |
| readers | Gate 8 runs about 66 more screenshot tests |
| shared code | `tests/screens/hoje.spec.ts` may move onto the shared `shoot` helper with the same baseline names, so its pictures do not change. `tests/e2e/*-support.ts` are imported; a helper may be exported from them, never changed in behaviour - callers: every `tests/e2e/*.spec.ts` |

Data: none - only the per-test e2e database, as today.

States: none - nothing moves through states; the screen states pictured are the index's.

## Surface

None - nothing consumed outside.

## Landing

None - the layout, the browser and the projects are ADR 0024's doors, copied as they are.

- Nothing else in this change is hard to reverse

## Criteria

Each state below is pictured with `toHaveScreenshot` at the viewport (390 × 844 or 1440 × 900, scale 2, as Hoje) and with its masked aria snapshot, on the phone and the desktop, under the name given, in `tests/screens/__screens__/`. Captures are those of `docs/design/README.md`'s index; they say which state, not what it must look like: the picture is the app as it is on `main`.

### Whole suite

**Acceptance Criteria**

1. WHEN `pnpm screens --repeat-each=3` runs locally THEN every screenshot test SHALL pass in every run
2. WHEN Gate 8 runs on the pull request THEN every screenshot test SHALL pass on GitHub's runner against the baselines taken locally
3. The screenshot suite SHALL seed only patient names, phones and messages invented in `tests/` (D4)
4. The branch SHALL change no file under `src/` (`git diff main --stat -- src` is empty)

### S1: Sign-in, Semana and the agenda states (P1)

**Acceptance Criteria**

5. WHEN a signed-out visitor opens `/` THEN the system SHALL picture `entrar` (agenda-screens 01 / 21)
6. WHEN the issuer returns an unconfirmed e-mail THEN the system SHALL picture `acesso-recusado-nao-confirmado`; and for an address with no invitation, the refusal captures 02 / 22 draw, `acesso-recusado`
7. WHEN an invited dentist signs in for the first time THEN the system SHALL picture `primeiro-uso` (03 / 23)
8. WHEN the phone opens Semana on the captures' Monday THEN the system SHALL picture `semana` on the phone (assistant-screens 02); the desktop's week is Hoje's existing `hoje-screens-desktop` (assistant-screens 20)
9. WHEN today has no appointment THEN the system SHALL picture `dia-livre` (06 / 24)
10. WHEN the agenda's read fails THEN the system SHALL picture `falha-ao-carregar` (07 / 25)
11. WHILE the agenda's read is held THEN the system SHALL picture `carregando` (07b / 39), with animations off as `toHaveScreenshot` sets them

### S2: The appointment and its sheets (P1)

**Acceptance Criteria**

12. WHEN the dentist opens an appointment THEN the system SHALL picture `consulta` (08 / 26)
13. WHEN the dentist opens "Agendar" THEN the system SHALL picture `agendar`, the empty form (09 / 27)
14. WHEN a booking overlaps another THEN the system SHALL picture `sobreposicao` (10 / 29)
15. WHEN the same booking is sent again THEN the system SHALL picture `ja-salvo` (11 / 30)
16. WHEN a save gets no answer THEN the system SHALL picture `nao-confirmado` (12 / 31)
17. WHEN the session ends during a save THEN the system SHALL picture `sessao-expirada` (13 / 32)
18. WHEN the dentist opens "Editar" on an appointment THEN the system SHALL picture `editar` (14 / 28)
19. WHEN the dentist cancels an appointment THEN the system SHALL picture `cancelada`, with its undo message (15 / 33)
20. WHEN the dentist opens Cancelados on a day with a cancelled appointment THEN the system SHALL picture `cancelados` (16 / 34)
21. WHEN the dentist opens an appointment marked "Faltou" THEN the system SHALL picture `faltou` (17 / 35)

### S3: Ajustes (P1)

**Acceptance Criteria**

22. WHEN the dentist opens Ajustes THEN the system SHALL picture `ajustes` (18 / 36)
23. WHEN the dentist uses "Arquivar" on a workplace with future appointments THEN the system SHALL picture `arquivar` (19 / 37)

### S4: The assistant (P1)

**Acceptance Criteria**

24. WHEN the dentist opens the assistant's box THEN the system SHALL picture `assistente-aberto` (assistant-screens 03 / 21)
25. WHEN a patient's message is pasted, before sending THEN the system SHALL picture `assistente-colando` (04 / 22)
26. WHILE a turn is held THEN the system SHALL picture `assistente-lendo` (05 / 23)
27. WHEN the assistant asks about one field with choices THEN the system SHALL picture `assistente-pergunta` (06 / 24), and after a tapped and a typed answer, `assistente-resposta` (07 / 25)
28. WHEN a booking proposal arrives THEN the system SHALL picture `assistente-agendar`, the form with its banner (08 / 26)
29. WHEN a proposal arrives over an unsaved booking THEN the system SHALL picture `assistente-substituir` (09 / 27)
30. WHEN several appointments match THEN the system SHALL picture `assistente-varias` (10 / 28), and when none matches, `assistente-nenhuma` (11 / 29)
31. WHEN a move proposal arrives THEN the system SHALL picture `assistente-editar` (12 / 30), and a cancel proposal, `assistente-cancelar` (13 / 31)
32. WHEN the assistant finds nothing to do THEN the system SHALL picture `assistente-nada` (15 / 33); when it is unavailable, `assistente-indisponivel` (16 / 34); at the daily cap, `assistente-limite` (17 / 35)

### S5: Mês (P1)

**Acceptance Criteria**

33. WHEN the dentist opens Mês in December 2026 with busy, quiet and free days THEN the system SHALL picture `mes` (month-screens 01 / 04, a busy day chosen on the desktop)
34. WHEN the phone opens a busy day from the month THEN the system SHALL picture `mes-dia` (02); a free day, `mes-dia-livre` on the phone (03) and on the desktop (05)

## Out of scope

| Excluded | Why |
| --- | --- |
| Assistant "Print" (14 / 32) and "Anexar print" in the box | Not on `main`: FRY-44 is a draft (AD-033); its own work adds the picture |
| "Compartilhado" and "Compartilhar sem sessão" (18, 19) | The Android share target is not built |
| Installed app: Tela inicial, Abertura, Ícone | The operating system's home screen, launch screen and icon sheet, not pages the browser can show |
| Content below the fold | Q2: the viewport, as the drawings and Hoje; the aria snapshot still covers its text |
| Comparing with the Claude Design PNGs | The picture is the app as it is on `main` (ticket) |
| FRY-74 (the reviewer commits baselines; image pull in CI) | Its own ticket |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Which states (Q1) | Every state of the index the app on `main` can show | Print and the share target are not built; Installed app is not a page | y |
| Viewport or full page (Q2) | Viewport, 390 × 844 and 1440 × 900 at scale 2 | Same as the drawings and ADR 0024 | y |
| Delivery (Q3) | One PR, one commit per slice | FRY-71 needs all of it | y |
| Sample data | The captures' Monday (30 Nov 2026, 10:20) and the e2e helpers' invented names; Mês in December 2026 | The pictures are of the app, not compared with the drawings; the existing helpers already reach each state | y - follows the ticket ("invented data seeded with the e2e helpers") |
| Repository size | About 66 more pictures, about 11 MB | Recorded as a consequence in ADR 0024; accepted with Q1 | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 which states: "Built states only (Recommended)" - criteria 5-34 / Out of scope / Assumptions
- Q2 viewport or full page: "Viewport, as Hoje (Recommended)" - Criteria preamble / Out of scope / Assumptions
- Q3 delivery: "One PR, slice commits (Recommended)" - slices S1-S5 / Assumptions
- Q4 what must never happen: "List is right (Recommended)" - Must never rows 1-4; criteria 1-5

## Differences from the source

None - no capture binds the look: the ticket asks for pictures of the app as it is on `main`; the index binds only which states exist.

## Sources

- [FRY-75](https://linear.app/obogoni/issue/FRY-75) - binding - the problem and Done when
- `docs/design/README.md` and its agenda, assistant and month screens - binding - the list of states and their widths
- [ADR 0024](../../../docs/adr/0024-screenshot-tests-in-the-playwright-docker-browser.md) and `tests/screens/hoje.spec.ts` - binding - the pattern
