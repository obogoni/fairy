# Cancelados on Siso's Tailwind theme (FRY-78)

**Approved**: 2026-12-17 - user: "pre-approved in /goal"
**Settled mid-build:** none
**Review:** sent at 8f88251
**Fix pass:** done - no changes needed (review: no findings; notes listed in the report)
**Break the plan:** not owed - no third-party write and no `Landing` door: a stylesheet becomes utilities, the theme gains one value, and e2e locators change how they find the same elements

## Problem

Cancelados is styled by 12 global classes in `src/client/features/agenda/cancelados.css` (105 lines). Nothing ties them to Siso's theme, so a value outside Siso can be typed there and lint never sees it. Seven e2e locators find its elements by CSS class, so renaming a class breaks tests that are about behaviour. One more rule, `.cancelados__note svg` in `agenda.css`, styles Cancelados from another feature's stylesheet. FRY-71 chose Tailwind with a Siso-only theme (ADR 0025, AD-045) and converts one stylesheet per ticket; this is that ticket for Cancelados. Evidence: the ticket and the files named.

When this ships the dentist sees Cancelados exactly as before, on the phone and the desktop. Its styles come only from Siso's theme and lint checks every one of them.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| Cancelados looks different, in any state | Every screenshot baseline passes with `maxDiffPixels: 0`, no existing baseline is rewritten, and the empty and loading states get a baseline from today's CSS in a commit before the conversion | 1, 2, 8 |
| A legacy rule still styles a converted element, so deleting it later changes the screen | No stylesheet names a `cancelados__` class after the change; lint fails on one in TSX | 4, 9 |
| A behaviour test is weakened while its locator is rewritten | Each rewritten locator asserts the same values, in the same order, exactly | 11, 12 |

## External behavior

None - no third party is touched. Tailwind's own behaviour this relies on (a theme value under `--border-width-*` makes `border-<name>`) was checked by running `pnpm lint` on a scratch file on 2026-12-17: `border-1.5` is unknown without the theme value and known with it.

## Shape

This reuses Siso's theme in `src/client/siso.css` and the lint rules of FRY-71; it adds no component unless a class string repeats a third time. No rule that changes an outcome moves: the page's behaviour stays in `use-agenda.ts` and `use-status-change.ts`, covered by the e2e tests.

1. `/cancelados?dia=` -> `Cancelados` in `features/agenda/cancelados.tsx` (exists) - renders the same elements with theme utilities instead of `cancelados__*` classes
2. `AgendaWaiting` in `features/agenda/parts.tsx` (exists) - the Cancelados loading wrapper's class string becomes utilities
3. `InfoMark` / `LineIcon` in `common/brand.tsx` (exists) - take an optional `className`, so the note's icon keeps `flex-shrink: 0` without a rule in `agenda.css`
4. out: the same page, pixel for pixel

```mermaid
flowchart LR
    A["1. features/agenda/cancelados.tsx (exists)"] --> B["2. features/agenda/parts.tsx (exists)"]
    A --> C["3. common/brand.tsx (exists)"]
    A --> D["4. out: the same page"]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | none - nothing reads a `cancelados__` class but the files named here |
| shared code | `LineIcon` and `InfoMark` gain an optional `className` - callers (`grep -rn "InfoMark\|<LineIcon" src/client`): `cancelados.tsx`, `parts.tsx:536` (the appointment hint), `brand.tsx`; without it they render as today. `waitingClass.cancelados.loading` in `parts.tsx` - its only reader is `AgendaWaiting`. `siso.css` gains `--border-width-1\.5` - no existing class changes. `agenda.css` drops `.cancelados__note svg` from a shared selector; `.consulta__marker svg` stays |

Data: none - styling only.

States: none - Cancelados' states (loading, empty, rows, overlap sheet) are unchanged and pictured.

## Surface

None - nothing consumed outside.

## Landing

None - a stylesheet turns into utilities, which a later ticket can change freely. The new theme value follows AD-045's naming and is recorded as AD-047.

- Nothing else in this change is hard to reverse

## Criteria

### S1: Cancelados' undrawn states are pictured from today's CSS (P1)

The empty and loading states have screenshot baselines before anything changes, so the conversion is held to them.

**Acceptance Criteria**

1. WHEN `pnpm screens` opens Cancelados on a day with no cancelled appointment THEN the system SHALL match a baseline `cancelados-vazio` on phone and desktop, taken from today's CSS in a commit before the conversion
2. WHILE Cancelados' read of cancelled appointments is held THEN `pnpm screens` SHALL match a baseline `cancelados-carregando` on phone and desktop, taken from today's CSS in a commit before the conversion

### S2: Cancelados is styled from Siso's theme (P1)

`cancelados.css` is gone and each element it styled carries theme utilities, with zero differing pixels.

**Acceptance Criteria**

3. The system SHALL have no `src/client/features/agenda/cancelados.css` and no import of it
4. The system SHALL name no `cancelados__` class in any stylesheet or TSX file
   - `.cancelados__note svg` in `agenda.css` → gone, `.consulta__marker svg` kept
5. The head, intro, rows, row, time, name block, name, place, "Desfazer" button, empty line and note of Cancelados SHALL each be styled by theme utilities on the element
6. WHILE Cancelados is loading THEN its wrapper SHALL be styled by theme utilities read from `waitingClass` in `parts.tsx`
7. The system SHALL define a 1.5 px border width in the theme as `--border-width-1\.5`, used by the empty line and the note
8. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop, and no baseline that existed before this branch SHALL change
9. IF a client TSX file uses a `cancelados__` class THEN `pnpm lint` SHALL fail with `no-unknown-classes`
   - `cancelados__row` → error; `agenda__line` (still in `agenda.css`) → allowed
10. The system SHALL write no class string of Cancelados three times; a third would be a component

### S3: Cancelados' e2e tests find elements by role, label or text (P1)

**Acceptance Criteria**

11. The e2e tests SHALL find Cancelados' rows, names and places by role, label or text, with no `.cancelados__` locator left in `tests/`
12. WHEN the rewritten tests run THEN they SHALL assert the same names, places and order as before, exactly
    - Cancelados on Monday → rows "Juliana Rocha" at "Odonto Centro", then "Rafael Gomes" at "Clínica Bela Vista"; a name that only contains "Juliana Rocha" does not pass for it
13. WHEN `pnpm e2e` runs THEN every Cancelados test SHALL pass on phone and desktop

## Out of scope

| Excluded | Why |
| --- | --- |
| `.back`, `.steps`, `.steps__step`, `.agenda__line`, `.agenda__title` used by Cancelados | They live in `styles.css` and `agenda.css`, shared with other screens, and are converted with those stylesheets' tickets |
| `.topbar__cancelados`, `.agenda__cancelados` | Links to Cancelados styled by `styles.css` and `agenda.css`, not by `cancelados.css` |
| The overlap sheet Cancelados opens | Styled by the shared sheets' stylesheet |

## Assumptions

None - the 1.5 px border joining the theme is settled by `layout-and-style.md` ("A value Siso lacks is added to the theme") and AD-045 (1.5 px is in today's CSS 28 times).

**Open questions:** none - all resolved or logged above.

## Answers

none - no question was asked

## Differences from the source

None - the product matches the source

## Sources

- FRY-78 - binding - what is converted and the done-when lines
- `tests/screens/__screens__/cancelados-*.png` - binding - the screen as it looks today, which this keeps pixel for pixel
