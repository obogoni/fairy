# The desktop's Hoje and Semana on Siso's Tailwind theme (FRY-80)

**Approved**: 2026-12-17 - user: "pre-approved in /goal"
**Settled mid-build:** none
**Review:** sent at 4df4796
**Fix pass:** done - no changes needed (review: no findings; notes listed in the report)
**Break the plan:** not owed - no third-party write and no `Landing` door: a stylesheet becomes utilities through the legacy layer ADR 0026 already set up, shared components gain a desktop variant, and e2e locators change how they find the same elements

## Problem

The desktop's Hoje and Semana are styled by 26 global classes in `src/client/features/agenda/desktop.css` (181 lines). Nothing ties them to Siso's theme. `desktop.css:16-26` restyles agenda's `now-card`, `now-card__action` and `free` from outside, and `desktop.css:37` works around `.eyebrow` loading later. 35 e2e locators find its elements by CSS class. FRY-71 chose Tailwind with a Siso-only theme (ADR 0025), and FRY-79 put the legacy stylesheets in a layer below utilities (ADR 0026), so a converted element can override a shared class. Evidence: the ticket, and the files named.

When this ships the dentist sees the desktop's Hoje and Semana exactly as before, and hovering a name or a card keeps its colour. Their styles come only from Siso's theme, and the e2e tests find them by role and text.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen looks different, in any state | Every baseline passes with `maxDiffPixels: 0` and none changes; the week loading beside today and the day after its last appointment are pictured from today's CSS before the conversion | 1, 2, 9 |
| The phone's Hoje changes when the desktop's overrides move into shared components | The desktop variants are props the phone never passes; the phone's baselines pass unchanged | 5, 9 |
| A link changes colour on hover | Utilities beat `a:hover` in the legacy layer; an e2e test hovers a later name, a card and an ended card | 8 |
| A behaviour test is weakened while its locator is rewritten | Each rewritten locator asserts the same values in the same order; "today" and "ended" are asserted by the colours those classes drew | 11, 12 |

## External behavior

None - no third party is touched.

## Shape

This reuses Siso's theme, the legacy layer (ADR 0026) and `--border-width-1\.5` (AD-047). No rule that changes an outcome moves: what Hoje and the week show stays in `hoje.ts`, `week.ts` and their unit and e2e tests.

1. `desktop.tsx` (exists) - the body, today's panel, later rows, week, columns, cards and free line carry theme utilities
2. `parts.tsx` (exists) - `TodayCard`, `ContactLinks`, `FreeDay` and `FaltouTag` take a desktop variant holding `desktop.css`'s overrides and `agenda.css`'s rule on a week card's tag; `waitingClass.desk` holds utilities
3. `legacy.css` (exists) - loses its `desktop.css` line
4. out: the same screens, pixel for pixel

```mermaid
flowchart LR
    A["1. desktop.tsx (exists)"] --> B["2. parts.tsx (exists)"]
    C["3. legacy.css (exists)"] --> D["4. out: the same screens"]
    A --> D
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | the desktop's Hoje and Semana, and every desktop screen drawn over them (Consulta, Cancelados, the assistant's panel) |
| shared code | `TodayCard` (callers: `desktop.tsx`, `phone.tsx`), `ContactLinks` (callers: `TodayCard`, phone rows, Consulta), `FreeDay` (callers: `desktop.tsx`, `phone.tsx`, `month-view.tsx`) and `FaltouTag` (callers: `phone.tsx`, `month-view.tsx`, `desktop.tsx`, `desktop-month.tsx`) gain an optional desktop variant; `agenda.css`'s `.desk__card .faltou-tag` becomes `FaltouTag`'s `inCard`; without it they render as today. `waitingClass.desk` is read only by `AgendaWaiting`. The e2e helpers in `agenda-desktop.spec.ts`, `agenda-reads.spec.ts`, `assistant-box.spec.ts`, `changes-cancelar.spec.ts` and `changes-arquivar.spec.ts` change how they find the same elements |

Data: none - styling only.

States: none - Hoje's and the week's states are unchanged and pictured.

## Surface

None - nothing consumed outside.

## Landing

None - utilities on elements and optional props, which a later ticket can change freely.

- Nothing else in this change is hard to reverse

## Criteria

### S1: The desktop's undrawn states are pictured from today's CSS (P1)

**Acceptance Criteria**

1. WHILE the week's read is held and today's has answered THEN `pnpm screens` SHALL match a desktop baseline `semana-carregando`, taken from today's CSS in a commit before the conversion
2. WHEN the desktop opens after today's last appointment has ended THEN `pnpm screens` SHALL match a desktop baseline `dia-encerrado`, taken from today's CSS in a commit before the conversion

### S2: The desktop's Hoje and Semana are styled from Siso's theme (P1)

**Acceptance Criteria**

3. The system SHALL have no `src/client/features/agenda/desktop.css` and no line for it in `legacy.css`
4. The body, today's panel, the later block and its rows (time, name block, name, place), the week (and its loading state), each day column (and today's), its name (and today's), its free line, and each card (time, name, place, and the ended card) SHALL be styled by theme utilities on the element
5. WHERE the today card, its "Ligar" and "WhatsApp" and the free day sit in the desktop's today panel THEN they SHALL take a desktop variant: the card's 20 px padding, the actions' 16 px text, the free day's 0 top margin; a week card's "Faltou" tag SHALL sit at the card's start, 4 px under its place; on the phone they SHALL render as today
6. WHILE the desktop page loads or its read failed THEN its loading and failure wrappers SHALL be styled by theme utilities read from `waitingClass.desk`
7. The "Depois, hoje" title SHALL keep `eyebrow` with a 4 px bottom margin by utility
8. WHEN a pointer hovers a later row's name, a week card or an ended card THEN its colour SHALL stay as before, with no underline
   - a later name → indigo `rgb(42, 30, 92)`; a card → indigo; an ended card → muted `rgb(91, 84, 128)`
9. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop, and no baseline that existed before this branch SHALL change
10. IF a client TSX file uses a `desk__` class THEN `pnpm lint` SHALL fail with `no-unknown-classes`; no class string of the desktop SHALL be written three times

### S3: The desktop's e2e tests find its elements by role and text (P1)

**Acceptance Criteria**

11. The e2e tests SHALL find no element by a `desk__` class: today's panel is the `complementary` named "Hoje", the week the page's `main`, a day its `region`, a card by its test id and text, a later row by its patient's name
12. WHEN a rewritten test checks the later rows, the cards, today's column or the ended cards THEN it SHALL assert the same values in the same order as before
    - later rows → "11:30 Juliana Rocha Odonto Centro", "14:00 Marcos Pereira Consultório Jardins", "15:30 Beatriz Alves Consultório Jardins", in order; today's column → the only one in Siso's mist `rgb(236, 230, 255)`; ended cards → those drawn in muted, 1 at 10:20 and 5 after 18:00
13. WHEN `pnpm e2e` runs THEN every test SHALL pass on phone and desktop

## Out of scope

| Excluded | Why |
| --- | --- |
| `.now-card`, `.free`, `.eyebrow`, `.next`, `.updated`, `.topbar` and the other shared classes themselves | Owned by `agenda.css` and `styles.css`, converted with those stylesheets' tickets |
| `--week-column-min` in `agenda.css` and the week's inline grid columns and card edges | The column count and each workplace's colour are data, set inline today; the variable is `agenda.css`'s |
| The `.now-card`, `.row`, `.next` and `.topbar` locators | They find `agenda.css`'s and `styles.css`'s elements; those stylesheets' tickets convert them. The two that mixed them with `.desk__later-row` are rewritten by text whole |

## Assumptions

None - each choice here is technical and settled by the conventions and ADR 0026.

**Open questions:** none - all resolved or logged above.

## Answers

none - no question was asked

## Differences from the source

None - the product matches the source

## Sources

- FRY-80 - binding - what is converted and the done-when lines
- Every baseline in `tests/screens/__screens__/` - binding - the screens as they look today, which this keeps pixel for pixel
