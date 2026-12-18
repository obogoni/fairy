# assistant.css on Siso's Tailwind theme (FRY-84)

**Approved**: 2026-12-18 - user: "Okay, I approve. Go ahead."
**Settled mid-build:** none
**Review:** sent at 3c1543c
**Fix pass:** done - no changes needed (review: no findings; notes listed in the report)
**Break the plan:** not owed - no third-party write and no `Landing` door: classes become utilities and theme values through the legacy layer (ADR 0026), and e2e locators change how they find the same elements

## Problem

The assistant's phone bar, its sheet, the conversation, the reply box, the desktop's bar under the header and the side panel are styled by 67 global classes in `src/client/features/agenda/assistant.css` (665 lines). Nothing ties them to Siso's theme. `assistant.css:572` pads a focused reply box 15.5 px, and `:632` pads the focused desktop bar 11.5 px by 15.5 px. Siso's spacing (`--spacing: 4px`, steps of 0.25) cannot make either value. 79 e2e and screen-test locators find its elements by class. FRY-71 chose Tailwind with a Siso-only theme (ADR 0025), and FRY-79 put the legacy stylesheets in a layer below utilities (ADR 0026). Evidence: the ticket, and the files named.

When this ships, the dentist sees the assistant exactly as before on the phone and the desktop. The one change: while the reply box or the desktop bar is focused, its text sits 0.5 px further right (and 0.5 px lower on the desktop bar). `assistant.css` is gone, and `legacy.css` loads only `agenda.css` and `styles.css`.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen changes anywhere other than a focused reply box or desktop bar | Every baseline passes with `maxDiffPixels: 0`. Only a picture with one of those two fields focused is taken again, and the user approves it in the PR | 13, 14 |
| The sheet, the side panel or the phone bar stacks or sizes differently: the sheet's height cap, the bar above the agenda, the sheet above the bar | The phone and desktop pictures of every `assistente-*` state pass, and an e2e test checks the layer's z-index (30), the bar's (10) and the sheet's height cap | 6, 7, 13 |
| The "Lendo" dots stop blinking, or blink for someone who asked for reduced motion | An e2e test reads the three dots' animation name and delays, and `none` under `prefers-reduced-motion: reduce` | 8 |
| A behaviour test is weakened while its locator is rewritten | Each rewritten locator asserts the same values in the same order and the same counts | 16, 17 |

## External behavior

None - no third party is touched.

## Shape

This reuses Siso's theme, the legacy layer (ADR 0026), `common/ui.tsx` (`Button`, `errorClass`, `hiddenClass`, the `*Class` constants) and `PlaceDot` from `common/place.tsx`. No rule that changes an outcome moves: the assistant's turns, checks and hand-offs in `common/assistant.tsx` keep their code.

1. `src/client/siso.css` (exists) - takes the values `assistant.css` uses that the theme lacks, each from today's CSS (AD-045): the phone bar's and the desktop bar's shadows, the sheet's height cap `min(732px, calc(100dvh - 112px))` as a `--max-height-*` value, and the dots' blink as `--animate-*` values with its keyframes, one per delay (0, 0.2 s, 0.4 s). The builder records each new theme namespace in `.specs/STATE.md`, as AD-047 and AD-049 did
2. `features/agenda/assistant.tsx` (exists) - every `assist-bar*`, `assist-layer*`, `assist-sheet*`, `assist__*`, `thread*`, `reply*`, `desk-assist*` and `assist-panel` class becomes utilities, with `md:` where phone and desktop differ. Descendant rules (`.thread__dots span`, `.thread__alert svg`, `.thread__card-place .thread__dot`) move onto the element they style. A class string written a third time becomes a `*Class` constant or a small component in that file, or in `common/ui.tsx` if another feature draws the same thing
3. `features/agenda/assistant.tsx` (exists) - the elements the e2e tests must find and that have no role, label or text get a `data-testid` named after them (AD-050, AD-055). No role is added, so the aria baselines stay unchanged
4. `assistant.css` (exists) deleted, its line removed from `legacy.css`, its classes gone from the lint's legacy allow-list
5. the e2e and screen specs (exists) - `tests/e2e/*.spec.ts`, `tests/screens/assistant.spec.ts` and `tests/e2e/assistant-support.ts`: every locator by one of its classes finds the same element by role, label, text or test id. Each slice rewrites the locators of the classes it removes, so its tests run green before its commit: S4's criteria close in S1 and S2
6. out: the same screens, pixel for pixel, except a focused reply box or desktop bar

```mermaid
flowchart LR
    A["1. siso.css (exists)"] --> B["2-3. assistant.tsx (exists)"]
    B --> F["6. out: the same screens"]
    C["4. assistant.css, legacy.css (exists)"] --> F
    D["5. e2e and screen specs (exists)"] --> F
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | The phone bar on Hoje and the week, the sheet in every state, the conversation, the reply box, the desktop bar and its line, the side panel |
| shared code | Only `features/agenda/assistant.tsx` uses `assistant.css`'s classes (`grep -rw` over `src/client`). The side panel keeps `panel` and `panel__dialog` from `agenda.css` (FRY-85 converts them) and overrides them with utilities, as AD-048 allows. Where `agenda.css` or `styles.css` sets the same property on one of these elements, the utility now wins; the screenshot suite finds each such element. The theme gains values; no existing value changes |

Data: none - styling only.

States: none - each state of the assistant is unchanged and pictured (`assistente-aberto` to `assistente-limite`, `hoje`, `semana`).

## Surface

None - nothing consumed outside.

## Landing

None - utilities, constants and theme values, which a later ticket can change freely.

- Nothing else in this change is hard to reverse

## Criteria

### S1: The phone bar, the sheet and the desktop bar are utilities (P1)

The assistant's frame - everything but the conversation - is drawn from the theme.

**Acceptance Criteria**

1. The system SHALL style the phone bar ("Assistente", its hint and the round "+"), the sheet (handle, head, "×", the box, its hint, "Enviar" and the note) and the desktop bar (box, "Enviar", the line under it) by theme utilities, with no `assist-bar*`, `assist-layer*`, `assist-sheet*`, `assist__*` or `desk-assist*` class left in a TSX file
2. WHEN the desktop bar's box is focused THEN its border SHALL be 2 px lilac `rgb(124, 92, 255)` with no outline, and its padding SHALL stay what it is unfocused: 12 px by 16 px
3. WHILE the window is narrower than 768 px the phone bar SHALL show at the foot of Hoje and the week, and WHILE it is 768 px or wider the desktop bar SHALL show under the header, as today
4. WHEN the "+" on the phone bar is hovered or tapped THEN it SHALL stay índigo with white text, as today

### S2: The conversation, the reply box and the side panel are utilities (P1)

**Acceptance Criteria**

5. The system SHALL style the conversation (the dentist's bubble, the pasted text, the assistant's question, sub line, choices, cards with their place dot, link, "Lendo", the alert), the reply box and its send button, the actions and "Sem o assistente", and the side panel by theme utilities, with no `thread*`, `reply*` or `assist-panel` class left in a TSX file
6. WHILE the sheet is open on the phone THEN its layer SHALL sit at z-index 30 over a 45 % índigo dim, the sheet's height SHALL be capped at `min(732px, 100dvh - 112px)`, and the tall sheet SHALL start 112 px from the top
7. WHILE the window is 768 px or wider the conversation SHALL open as the side panel, with 20 px 24 px 24 px padding and an 18 px gap, as today
8. WHILE the assistant is reading THEN its three dots SHALL blink over 1.2 s with delays 0, 0.2 s and 0.4 s, and IF the dentist's system asks for reduced motion THEN they SHALL not move and SHALL show at 60 % opacity
9. WHEN the reply box is focused THEN its border SHALL be 2 px lilac with no outline, and its side padding SHALL stay 16 px
10. The place dot on a card SHALL be 8 px and on a choice 10 px, and both SHALL be drawn by `PlaceDot` or a utility with the workplace's colour, as today
11. IF a send button is disabled THEN it SHALL draw as today: the sheet's "Enviar" and the reply's send on the `border` grey `rgb(217, 210, 242)`, the desktop's "Enviar" still lilac, all three with the default cursor

### S3: assistant.css is gone, and lint and the screens hold it (P1)

**Acceptance Criteria**

12. The system SHALL have `assistant.css` deleted and its line removed from `legacy.css`, and `tests/repo/legacy-layer.test.ts` SHALL pass
13. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop. The only baselines that change are those with the reply box or the desktop bar focused (desktop `assistente-aberto` and `assistente-colando`, and any other the run names); the PR lists them for the user's approval
14. WHEN a re-taken baseline is compared with the old one THEN the pixels that differ SHALL lie inside the focused field only
15. IF a client TSX file uses one of `assistant.css`'s classes THEN `pnpm lint` SHALL fail with `no-unknown-classes`; and the system SHALL write no class string three times - a third becomes a component or a named constant the lint reads

### S4: The tests find these elements by role, label, text or test id (P1)

**Acceptance Criteria**

16. The e2e and screen tests SHALL find no element by one of `assistant.css`'s classes. A button, box or heading is found by its role and name, a line whose text the test does not check by its text, and a line whose text the test checks, or a decorative element, by a `data-testid` named after it (AD-050, AD-055): the dentist's message, the assistant's question and its alert among them
17. WHEN a rewritten test checks an element THEN it SHALL assert the same values, counts and order as before
    - `.thread__mine` counted 2 → the test id counts 2; `.thread__question.last()` read "Qual o nome do paciente?" → the last one by test id reads the same
18. WHEN `pnpm e2e` runs THEN every test SHALL pass on phone and desktop

## Out of scope

| Excluded | Why |
| --- | --- |
| `agenda.css`'s `panel` and `panel__dialog`, which the side panel still carries | FRY-85 converts `agenda.css` |
| The `:root` aliases and the `body`, `a`, `a:hover`, `p` rules | Kept until Preflight, FRY-87 |
| A role on the conversation's lines (a heading for the question, a list for the thread) | It would change the aria baselines and what a screen reader hears; this ticket changes how things look, not what they are |
| "Anexar print" and "Print" | Not built (AD-033) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| A focused reply box's and desktop bar's padding | Stays 16 px (12 px by 16 px on the desktop bar); the text moves 0.5 px while focused, as AD-054 chose for Nova consulta | Asked Q1; user chose "Keep 16 px (Recommended)" | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 What should a focused reply box or desktop bar do, now that the theme cannot pad 15.5 px: "Keep 16 px (Recommended)" - criteria 2, 9, 13, 14 / AD-056 / Assumptions
- Q2 What must never happen: "That list (Recommended)" - `## Must never`, criteria 6, 7, 8, 13, 16, 17

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| A focused reply box's and desktop bar's text in the same place as unfocused (15.5 px and 11.5 px padding beside a 2 px border) | The text 0.5 px further right, and 0.5 px lower on the desktop bar, while focused | y - AD-056 |

## Sources

- FRY-84 - binding - what is converted and the done-when lines
- Every baseline in `tests/screens/__screens__/` - binding - the screens as they look today, which this keeps pixel for pixel except a focused reply box or desktop bar
