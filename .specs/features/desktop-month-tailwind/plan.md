# The desktop's Mês on Siso's Tailwind theme (FRY-82)

**Approved**: 2026-12-18 - user: "pre-approved in /goal"
**Settled mid-build:** none
**Review:** sent at ce10e3d
**Fix pass:** done - no changes needed (review: no findings; notes listed in the report)
**Break the plan:** round 1 - critical: 0, high: 0 - nothing changed; it confirmed the cascade, every value's theme form, that `max-lg:` and `max-width: 1099px` differ only between 1099 and 1100 px (where the narrower padding keeps more of a count), and that no caller outside `desktop-month.tsx` uses a `dmonth__` class

## Problem

The desktop's Mês is styled by 33 global classes in `src/client/features/agenda/desktop-month.css` (247 lines). Nothing ties them to Siso's theme. `desktop-month.css:35` works around `.eyebrow` loading later, and `desktop-month.css:151-155` narrows a day's padding below 1100 px (`@media (max-width: 1099px)`) so a narrow cell keeps its whole count, a breakpoint Siso's theme does not have. FRY-71 chose Tailwind with a Siso-only theme (ADR 0025); FRY-79 put the legacy stylesheets in a layer below utilities (ADR 0026) and already moved the ticket's 10 `dmonth__` e2e locators to role and text. Evidence: the ticket, and the files named.

When this ships the dentist sees the desktop's Mês exactly as before, at 1440 px and on a narrow desktop, and hovering a day or a row keeps its colour. Its styles come only from Siso's theme.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen looks different, in any state or width | Every baseline passes with `maxDiffPixels: 0` and none changes; today chosen, a chosen day with a missed appointment and the month at 1024 px are pictured from today's CSS before the conversion | 1-3, 11 |
| A narrow desktop cuts a day's count | The cells' narrower padding below 1100 px is kept with `max-lg:`; the e2e test at 768 px that no count is cut keeps passing | 7, 13 |
| A day or a row changes colour on hover | Utilities beat `a:hover` in the legacy layer; an e2e test hovers a free, a full and a busy day and an ended row | 9 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| With `--breakpoint-lg: 1100px` in the theme, Tailwind 4.3.5 makes `max-lg:` as `@media not all and (width >= 1100px)`, which matches exactly the widths `max-width: 1099px` did for whole-pixel viewports, and lint accepts it | sandbox | 2026-12-17: `pnpm lint` accepted `px-3 max-lg:px-2` with the theme value, and the built CSS holds `@media not all and (width>=1100px){.max-lg\:px-2{padding-inline:calc(var(--spacing) * 2)}}`; [tailwindcss.com/docs/responsive-design](https://tailwindcss.com/docs/responsive-design) ("max-*" variants from the theme's breakpoints) |
| `border-transparent`, `bg-transparent` and `outline-3` are made without theme values | sandbox | 2026-12-17: `pnpm lint` on a scratch file accepted them |

## Shape

This reuses Siso's theme, the legacy layer (ADR 0026), `MonthLegend wide` (FRY-79) and `--border-width-1\.5` (AD-047). No rule that changes an outcome moves: what the month shows stays in `month.ts` and its tests.

1. `desktop-month.tsx` (exists) - the layout, chosen day, grid, days by shade with today's and the chosen day's outline, rows, free day and foot carry theme utilities
2. `siso.css` (exists) - gains the lg breakpoint (door 1); `legacy.css` (exists) loses its `desktop-month.css` line
3. out: the same screens, pixel for pixel

```mermaid
flowchart LR
    A["1. desktop-month.tsx (exists)"] --> C["3. out: the same screens"]
    B["2. siso.css (exists), lg breakpoint (door 1), legacy.css (exists)"] --> C
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | the desktop's Mês, and the Consulta panel drawn over it |
| shared code | `tests/repo/siso-lint.test.ts` used `lg:p-4` as its sample of a breakpoint the theme lacks (FRY-71 criterion 9): the sample becomes `xl:p-4`, the claim unchanged, and `max-lg:px-2` joins the classes that pass. `desktop-month.tsx`'s components are its own; `MonthLegend`, `FaltouTag` and `Place` are used as they are. `layout-and-style.md` says "There is one breakpoint": it gains the second |

Data: none - styling only.

States: none - the month's states are unchanged and pictured.

## Surface

None - nothing consumed outside.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. A second breakpoint in Siso's theme, for the desktop's own narrow widths | `--breakpoint-lg: 1100px;` in `siso.css`, used as `max-lg:` beside the desktop's class (`px-3 max-lg:px-2`); the convention's "one breakpoint" becomes "`md` at 768 px for phone and desktop, `lg` at 1100 px for the desktop's narrow widths" | A container query: needs `--container-*` sizes, a pattern the code does not have, for the same one rule. Padding in a fraction of the cell: changes pixels at every width. Keeping the 12 px padding: cuts the count below 1100 px, which an e2e test forbids |

- Nothing else in this change is hard to reverse

## Criteria

### S1: The desktop month's undrawn states are pictured from today's CSS (P1)

**Acceptance Criteria**

1. WHEN the desktop opens today from the month THEN `pnpm screens` SHALL match a desktop baseline `mes-hoje`, taken from today's CSS in a commit before the conversion
2. WHEN the desktop opens a day with a missed appointment from the month THEN `pnpm screens` SHALL match a desktop baseline `mes-dia-faltou`, taken from today's CSS in a commit before the conversion
3. WHEN the desktop month is opened in a 1024 x 768 window THEN `pnpm screens` SHALL match a desktop baseline `mes-estreito`, taken from today's CSS in a commit before the conversion

### S2: The desktop's Mês is styled from Siso's theme (P1)

**Acceptance Criteria**

4. The system SHALL have no `desktop-month.css` and no line for it in `legacy.css`
5. The layout, the chosen day's panel (kicker, title, count line, rows, free day and its "Agendar consulta"), the grid, its heads, each day by shade, its date and count, and the foot SHALL be styled by theme utilities on the element
6. Today's day SHALL have a 3 px sun outline 2 px off it and the chosen day a 3 px índigo one, from `outline-3 outline-offset-2` with `outline-sun` or `outline-indigo`
7. WHILE the window is narrower than 1100 px THEN a day SHALL have 8 px side padding, and 12 px from 1100 px up, from `px-3 max-lg:px-2` with `--breakpoint-lg: 1100px`
8. The count line SHALL keep `eyebrow` with a 6 px bottom margin and no other margin by utility
9. WHEN a pointer hovers a day or a chosen day's row THEN its colour SHALL stay as before, with no underline
   - a free day → muted `rgb(91, 84, 128)`; a full day → white; a busy day → indigo `rgb(42, 30, 92)`; an ended row → muted
10. IF a client TSX file uses a `dmonth__` class THEN `pnpm lint` SHALL fail with `no-unknown-classes`; no class string of the month SHALL be written three times
11. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop, and no baseline that existed before this branch SHALL change
12. The convention `docs/conventions/layout-and-style.md#styling` and the decisions log SHALL name the `lg` breakpoint and what it is for (AD-051)

### S3: The month's e2e tests stay green (P1)

**Acceptance Criteria**

13. WHEN `pnpm e2e` runs THEN every test SHALL pass on phone and desktop, and no `.dmonth__` locator SHALL be in `tests/` (FRY-79 moved the 10 to role and text)

## Out of scope

| Excluded | Why |
| --- | --- |
| `.eyebrow`, `.row`, `.next` and the other shared classes | Owned by `agenda.css` and `styles.css`, converted with those tickets |
| The 10 `dmonth__` e2e locators | FRY-79 already moved them to role and text, so S3 only proves none came back |

## Assumptions

None - each choice here is technical and settled by the conventions and ADR 0026.

**Open questions:** none - all resolved or logged above.

## Answers

none - no question was asked

## Differences from the source

None - the product matches the source

## Sources

- FRY-82 - binding - what is converted and the done-when lines
- Every baseline in `tests/screens/__screens__/` - binding - the screens as they look today, which this keeps pixel for pixel
