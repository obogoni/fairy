# The phone's Mês on Siso's Tailwind theme (FRY-79)

**Approved**: 2026-12-17 - user: "pre-approved in /goal"
**Settled mid-build:** none
**Review:** sent at 67ec3d7
**Fix pass:** done - no changes needed (review: no findings; notes listed in the report)
**Break the plan:** round 1 - critical: 1, high: 1 - C1 the ticket's 11 e2e locators are exactly the 10 `dmonth__` ones and `.month__empty`, and the plan converted none: all 11 now find their elements by role and text (S3, criteria 14-18), and `month__empty` leaves the code and `TEST_HOOKS`. H1 `desktop-month.css` respaces the shared legend (`.dmonth__foot .legend`), which a utility on the legend would now beat: `MonthLegend` takes a desktop variant and that one rule leaves `desktop-month.css` (criteria 6, 10)

## Problem

The phone's Mês and Dia are styled by global classes in `src/client/features/agenda/month.css` (166 lines). Nothing ties them to Siso's theme, and 11 e2e locators find the month's elements by CSS class: `.month__empty` and ten `dmonth__` locators in the desktop month's tests. Four of its rules restyle classes other stylesheets own: `.switch.switch--three`, `.back.month__back`, `.row.month__row` and `.agenda__head:has(.month__back)`. Those overrides cannot become utilities today. Every legacy stylesheet is outside any cascade layer and Tailwind's utilities are inside one, so a legacy rule beats a utility on the same element whatever its specificity (CSS Cascade 5; FRY-71's External behavior). That includes `a { color }` in `styles.css`, which would beat `text-indigo` on every month link. FRY-71 chose Tailwind with a Siso-only theme (ADR 0025, AD-045) and converts one stylesheet per ticket. Evidence: the ticket, and the files named.

When this ships, the dentist sees Mês, a day of the month and the legend exactly as before, on the phone and the desktop. Hovering a day or a row keeps its colour, as today. The month's styles come only from Siso's theme. From here on a converted element can override a shared legacy class with utilities, which every remaining conversion needs.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen looks different | Every screenshot baseline passes with `maxDiffPixels: 0`, and no existing baseline changes. The legacy rules are compared before and after layering: the same rules, in the same order | 3, 4, 13 |
| A link's colour changes on hover, here or on a screen not converted yet | One layer holds all the legacy stylesheets, so their cascade among themselves is unchanged (`a:hover` keeps beating `.switch__option` and the rest). The month's hover colours have an e2e test | 3, 12 |
| A month test is weakened while its locator is rewritten | Each rewritten locator asserts the same values; the grid's shape is read as the same weekday and number of weeks the cell counts proved | 15, 16 |
| A stylesheet loads outside the legacy layer and beats utilities again | A repo test fails unless `legacy.css` imports every stylesheet under `src/client/` except `siso.css`, once each, into `layer(legacy)`, and no TSX file imports a stylesheet | 1, 2 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| A rule in an earlier cascade layer loses to one in a later layer, whatever their specificity; rules inside one layer keep their order and specificity | doc | [CSS Cascade 5, cascade layers](https://www.w3.org/TR/css-cascade-5/#cascade-layering) |
| Vite inlines `@import '<file>' layer(legacy)` into one `@layer legacy { }` block, keeping each file's rules unchanged and in import order | sandbox | 2026-12-17: `pnpm build` with `src/client/legacy.css` importing the ten stylesheets; a script split the bundle before and after into top-level rules. 441 legacy and font rules identical and in the same order, and the theme and utilities identical. Order of layers in the bundle: `properties, theme, base, legacy, components, utilities` |
| With no lazy route, the client's CSS is one bundle, and today it holds agenda, desktop, place, brand, sheets, assistant, month, desktop-month and appointment, then the theme and utilities, then styles.css | sandbox | 2026-12-17: each rule of the built bundle mapped back to its file; `grep -rn "lazy(\|import(" src/client` finds none |
| Tailwind 4.3.5 has no theme key for outline width (`themeKeys` for outlines is `--outline-offset` only), so `outline-2.5` is unknown; a static `@utility outline-2\.5` in `siso.css` makes it, and lint accepts it | sandbox | 2026-12-17: `node_modules/tailwindcss/dist/lib.js`; `pnpm lint` on a scratch file; the built CSS holds `.outline-2\.5{outline-width:2.5px;outline-style:solid}` |

## Shape

This reuses Siso's theme, the lint rules of FRY-71 and `--border-width-1\.5` (AD-047). No rule that changes an outcome moves: what the month shows stays in `month.ts` and `month-view.tsx`'s data code, covered by unit and e2e tests.

1. `main.tsx` (exists) - imports `siso.css`, then `legacy.css` (door 1) in place of `styles.css`
2. `legacy.css` (door 1) - imports each remaining stylesheet into `layer(legacy)`, in today's bundle order; the feature components no longer import their stylesheet
3. `siso.css` (exists) - orders the layers `theme, base, legacy, components, utilities`, and gains a static outline utility (door 2)
4. `month-view.tsx` (exists) - the grid, days, legend, help, way back and rows carry theme utilities, and keep a shared class where they override it (`row`, `back`)
5. `parts.tsx` (exists) `ViewSwitch` - three columns by utility; `phone-shell.tsx` (exists) `Shell` - its head aligns to the bottom when the line is a way back; `brand.tsx` (exists) `ChevronMark` - takes a class; `desktop-month.tsx` (exists) - draws `MonthLegend` in its desktop variant, and `desktop-month.css` (exists) loses its `.dmonth__foot .legend` rule
6. out: the same screens, pixel for pixel

```mermaid
flowchart LR
    A["1. main.tsx (exists)"] --> B["2. legacy.css (door 1)"]
    A --> C["3. siso.css (exists), outline utility (door 2)"]
    D["4. month-view.tsx (exists)"] --> E["5. parts.tsx, phone-shell.tsx, brand.tsx, desktop-month.tsx (exists)"]
    B --> F["6. out: the same screens"]
    C --> F
    D --> F
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | every screen: all legacy CSS moves into `@layer legacy`, with the same rules in the same order. No element today mixes a legacy class with a utility, checked by a script over every class string in `src/client/**/*.tsx` on 2026-12-17, so no element can change |
| shared code | the stylesheet imports in `agenda-page.tsx`, `desktop.tsx`, `desktop-month.tsx`, `month-view.tsx`, `assistant.tsx`, `booking-page.tsx`, `edit-page.tsx`, `sheets.tsx`, `place.tsx`, `brand.tsx` move to `legacy.css`. `ChevronMark` gains an optional `className` - callers (`grep -rn "ChevronMark" src/client`) render as today without it. `ViewSwitch` (callers: `Shell`) and `Shell` (callers: `phone.tsx` Hoje and Semana, `month-view.tsx`) - only `DayShell` passes a way back, so only the day's head changes class. `MonthLegend` is also drawn by `desktop-month.tsx` (desktop Mês), where `desktop-month.css:159-163` respaces it to 16 px gaps and no padding: it gains a `wide` variant holding those values, and the rule is deleted. The e2e helpers in `tests/e2e/agenda-mes.spec.ts` and `agenda-mes-desktop.spec.ts` change how they find the same elements |

Data: none - styling only.

States: none - the month's states are unchanged and pictured.

## Surface

None - nothing consumed outside.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Legacy stylesheets load from one file into a cascade layer below Tailwind's utilities | `src/client/legacy.css`: `@import './features/agenda/agenda.css' layer(legacy);` one line per stylesheet, in today's bundle order; `siso.css`: `@layer theme, base, legacy, components, utilities;`. A converted stylesheet is deleted and its line removed | Wrapping each file in `@layer legacy { }`: Prettier reindents about 3,000 lines. Dropping the legacy class from a converted element and copying its rules into utilities: `a { color }` and `a:hover` in `styles.css` still beat every link's colour utility. Moving only `a` and `a:hover` into a layer: links whose class sets a colour but no `:hover` would change colour on hover |
| 2. A value Tailwind's theme cannot name becomes a static custom utility named by its value | `@utility outline-2\.5 { outline-style: solid; outline-width: 2.5px; }` in `siso.css` | A ring (`box-shadow`) instead of the outline: it draws differently, so pixels change |

- Nothing else in this change is hard to reverse

## Criteria

### S1: The legacy stylesheets sit below utilities, and nothing looks different (P1)

**Acceptance Criteria**

1. The system SHALL load every stylesheet under `src/client/` other than `siso.css` through `src/client/legacy.css`, once each, with `layer(legacy)`, and no TSX file SHALL import a stylesheet except `main.tsx`'s fonts, `siso.css` and `legacy.css`
   - a stylesheet added under `src/client/` and missing from `legacy.css` → the repo test fails; one imported twice → fails; one imported without `layer(legacy)` → fails
2. The system SHALL order the cascade layers `theme, base, legacy, components, utilities`
3. WHEN the client is built THEN the bundle SHALL hold the same legacy rules, in the same order, as before this change, all inside `@layer legacy`
4. WHEN `pnpm screens` runs after S1 THEN every baseline SHALL pass with zero differing pixels, and none SHALL change

### S2: The phone's Mês and its day are styled from Siso's theme (P1)

**Acceptance Criteria**

5. The system SHALL have no `src/client/features/agenda/month.css` and no line for it in `legacy.css`
6. The month card, weekday heads, day grid, each day by shade (free, light, busy, full), today's outline, a day's date and count, the legend and its swatches, and the help line SHALL be styled by theme utilities on the element; the legend SHALL have 10 px gaps and 4 px side padding on the phone's month, and 16 px gaps and no padding under the desktop's month
7. The view switch SHALL take three columns by a utility beside `switch`; the day's way back ("‹ Dezembro") SHALL keep `back` with utilities for its 2 px gap, 28 px height, -4 px margin, 15 px text and 18 px chevron; a day's row SHALL keep `row` with utilities for its 60 px height and 10 px by 16 px padding
8. WHILE the head's line is a way back THEN `Shell` SHALL align the head's items to the bottom; with a text line or none it SHALL not
9. The system SHALL draw today's day with a 2.5 px solid outline in Siso's sun colour, 1 px off the day, from `outline-2.5 outline-sun outline-offset-1`
10. IF a client TSX file uses a `month__`, `legend` or `switch--three` class THEN `pnpm lint` SHALL fail with `no-unknown-classes`
   - `month__day` → error; `legend` → error (no stylesheet names it once `.dmonth__foot .legend` is gone); `month__empty` → error (it leaves `TEST_HOOKS`); `dmonth__day` → allowed until FRY-82
11. The system SHALL write no class string of the month three times; a day's shared classes are written once
12. WHEN a pointer hovers a day of the month or a row of a day THEN its text colour SHALL stay what it was before the hover, and a row SHALL show no underline
    - a free day → `rgb(91, 84, 128)` (muted); a full day → `rgb(255, 255, 255)`; a busy day → `rgb(42, 30, 92)` (indigo); a row → indigo, `text-decoration-line: none`
13. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop, and no baseline that existed before this branch SHALL change

### S3: The month's e2e tests find its elements by role and text (P1)

**Acceptance Criteria**

14. The e2e tests SHALL find no element of the phone's or the desktop's month by a CSS class: no `.month__`, `.dmonth__` or `.legend` locator SHALL remain in `tests/`
15. WHEN a test reads a month's grid THEN it SHALL read its shape from where its days sit: the weekday head, found by its text, that the 1st falls under, and the number of weeks its days span
    - December 2026 → the 1st under "Ter", 5 weeks; February 2027 → under "Seg", 4 weeks, nothing blank before it; August 2026 → under "Sáb", 6 weeks
16. WHEN the desktop tests check the weekday heads, today's absence, the chosen day's kicker and count line, and that no count is cut THEN they SHALL assert the same values as before: heads "Seg" to "Dom" in order; no day named `…, hoje` in January 2027; "Dia escolhido" or "Hoje"; "2 consultas", "3 consultas", "Sem consultas"; no day's text wider than its cell
17. WHEN `pnpm e2e` runs THEN every month test SHALL pass on phone and desktop
18. The month grid's blank cells SHALL carry no class, and `TEST_HOOKS` in `siso-lint.mjs` SHALL be empty

### S4: The rules are written down (P1)

**Acceptance Criteria**

19. The convention `docs/conventions/layout-and-style.md#styling` SHALL say that legacy stylesheets load through `legacy.css` into a layer below utilities, that a converted stylesheet's line is removed there, and that a utility on an element beats a shared legacy class on it
20. The decisions log `.specs/STATE.md` SHALL record the legacy layer (AD-048) and the static utility named by its value (AD-049)

## Out of scope

| Excluded | Why |
| --- | --- |
| The rest of `desktop-month.css` | FRY-82 converts it; this removes only its rule on the shared legend |
| `.switch`, `.switch__option`, `.back`, `.row`, `.row__*`, `.steps`, `.agenda__head` themselves | Owned by `styles.css` and `agenda.css`, converted with those stylesheets' tickets |

## Assumptions

None - each choice here is technical and settled by the conventions and the sandbox runs above.

**Open questions:** none - all resolved or logged above.

## Answers

none - no question was asked

## Differences from the source

None - the product matches the source

## Sources

- FRY-79 - binding - what is converted and the done-when lines
- `tests/screens/__screens__/mes-*.png`, `mes-dia-*.png`, `mes-dia-livre-*.png`, and every other baseline - binding - the screens as they look today, which this keeps pixel for pixel
