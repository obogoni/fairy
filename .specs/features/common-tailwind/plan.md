# The common sheets, place dot and assistant mark on Siso's Tailwind theme (FRY-81)

**Approved**: 2026-12-17 - user: "pre-approved in /goal"
**Settled mid-build:** none
**Review:** sent at 728fbee
**Fix pass:** done - the review's one finding (the mark found by test id, not role, label or text) is kept with its reason, now an `Out of scope` row, and `siso-lint.mjs`'s comment names test ids for decorative elements; no code changed
**Break the plan:** not owed - no third-party write and no `Landing` door: three stylesheets become utilities through the legacy layer (ADR 0026), the theme gains three values from today's CSS, and e2e locators change how they find the same elements

## Problem

`src/client/common/sheets.css`, `place.css` and `brand.css` (198 lines) style the answer sheets, the one-tap failure line, the workplace dot and the assistant's mark for every slice. Nothing ties them to Siso's theme, and 17 e2e locators find their elements by CSS class. FRY-71 chose Tailwind with a Siso-only theme (ADR 0025) and converts one stylesheet per ticket; FRY-79 put the legacy stylesheets in a layer below utilities (ADR 0026). Evidence: the ticket, and the files named. The ticket also notes a second sheet system, `assist-sheet*` in `assistant.css`; it asks for no merge.

When this ships the dentist sees every sheet, failure line, dot and mark exactly as before, on the phone and the desktop. Their styles come only from Siso's theme, and the e2e tests find them by role, text or, for the decorative mark, a test id.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen looks different, in any state | Every baseline passes with `maxDiffPixels: 0` and none changes; the one-tap failure and refusal lines are pictured from today's CSS before the conversion | 1, 2, 10 |
| A behaviour test is weakened while its locator is rewritten | Each rewritten locator asserts the same values in the same order; the mark's colour, radius and size checks keep their values | 12, 13 |

## External behavior

None - no third party is touched.

## Shape

This reuses Siso's theme and the legacy layer (ADR 0026). No rule that changes an outcome moves: what each sheet says and does stays in `sheets.tsx`'s callers and their tests.

1. `sheets.tsx` (exists) - `Sheet`, `SheetOverlay`, the rows, `TapFailure` and `TapRefused` carry theme utilities, with `md:` beside the phone's class; `SheetText` and `SheetActions` (new) replace the class strings written many times
2. `archive-sheet.tsx` (exists) - uses `SheetText` and `SheetActions`
3. `place.tsx` (exists) `PlaceDot`, `brand.tsx` (exists) `AssistantMark` - theme utilities; the mark gains `data-testid="assistant-mark"`
4. `siso.css` (exists) - gains `--color-scrim`, `--shadow-sheet` and `--radius-circle`; `legacy.css` (exists) loses three lines
5. out: the same screens, pixel for pixel

```mermaid
flowchart LR
    A["1. sheets.tsx (exists), SheetText and SheetActions (new)"] --> B["2. archive-sheet.tsx (exists)"]
    C["3. place.tsx, brand.tsx (exists)"] --> E["5. out: the same screens"]
    D["4. siso.css, legacy.css (exists)"] --> E
    A --> E
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | every sheet (booking, edit, Consulta, Cancelados, Ajustes' Arquivar), every place dot (Hoje, Semana, Mês, Cancelados, Ajustes, the sheets), every assistant mark (bar, panel, banners) |
| shared code | `Sheet`, `SheetOverlay` (callers: `booking-page.tsx`, `edit-page.tsx`, `unsaved-sheet.tsx`, `archive-sheet.tsx`, `cancelados.tsx`, `toast-view.tsx`, `parts.tsx`), `PlaceDot`/`Place` and `AssistantMark` keep their props; only their classes change. The e2e specs `appointment.spec.ts`, `changes-arquivar.spec.ts` and the assistant specs change how they find the same elements |

Data: none - styling only.

States: none - each sheet's states are unchanged and pictured.

## Surface

None - nothing consumed outside.

## Landing

None - utilities, two small components and three theme values, which a later ticket can change freely.

- Nothing else in this change is hard to reverse

## Criteria

### S1: The one-tap failure and refusal lines are pictured from today's CSS (P1)

**Acceptance Criteria**

1. WHEN a one-tap change on Consulta fails with 500 THEN `pnpm screens` SHALL match a baseline `consulta-nao-confirmado` on phone and desktop, taken from today's CSS in a commit before the conversion
2. WHEN a one-tap change on Consulta is refused with 409 THEN `pnpm screens` SHALL match a baseline `consulta-recusado` on phone and desktop, taken from today's CSS in a commit before the conversion

### S2: The common parts are styled from Siso's theme (P1)

**Acceptance Criteria**

3. The system SHALL have no `sheets.css`, `place.css` or `brand.css` under `src/client/common/`, and no line for them in `legacy.css`
4. The sheet (a bottom sheet on the phone; a centred 480 px dialog with a shadow on the desktop), its handle (phone only), icon by tone, title, rows (time, name, place), text, actions and strong count SHALL be styled by theme utilities, with `md:` beside the phone's class
5. The overlay SHALL dim the page in Siso's índigo at 45 % from `bg-scrim`, and centre the sheet with 32 px padding on the desktop
6. The one-tap failure and refusal lines and their "Tentar de novo" SHALL be styled by theme utilities
7. The workplace dot (8 px, and 10 px large) and the assistant's mark (an índigo disc with a `border-radius` of `50%`) SHALL be styled by theme utilities
8. The theme SHALL gain `--color-scrim: rgba(42, 30, 92, 0.45)`, `--shadow-sheet: 0 24px 64px rgba(42, 30, 92, 0.3)` and `--radius-circle: 50%`, values of today's CSS
9. The sheet's text and actions SHALL each be one component, `SheetText` and `SheetActions`, used by every sheet
10. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop, and no baseline that existed before this branch SHALL change
11. IF a client TSX file uses a `sheet__`, `sheet`, `overlay`, `tap-failure`, `place-dot` or `assistant-mark` class THEN `pnpm lint` SHALL fail with `no-unknown-classes`

### S3: The e2e tests find the common parts by role, text or test id (P1)

**Acceptance Criteria**

12. The e2e tests SHALL find no element by a `.sheet__`, `.place-dot` or `.assistant-mark` class: a sheet's lines by `paragraph` role and text, the decorative mark by `getByTestId('assistant-mark')`, as `workplace-dot` already is
13. WHEN a rewritten test checks a sheet's rows or text, or the mark's colour, radius and size THEN it SHALL assert the same values in the same order as before
    - the overlap sheet → "14:00 – 15:00", "Marcos Pereira", "Consultório Jardins", then the second row, then "Nada foi salvo ainda. …"; the mark → `rgb(42, 30, 92)`, `50%`, `32px`
14. WHEN `pnpm e2e` runs THEN every test SHALL pass on phone and desktop

## Out of scope

| Excluded | Why |
| --- | --- |
| Merging `sheet*` with `assist-sheet*` | The ticket notes the two systems and asks for no merge; `assistant.css` has its own ticket |
| Finding the assistant's mark by role, label or text, as the ticket asks | The mark is `aria-hidden` and has no text, so no role, label or text reaches it; a label added only for tests would be read by nothing else. It is found by `data-testid="assistant-mark"`, as the workplace dot already is (AD-050). Raised by the review; kept with this reason |
| `.button`, `.error`, `.thread__*` and the other classes these parts sit beside | Owned by `styles.css` and `assistant.css`, converted with those tickets |

## Assumptions

None - each choice here is technical and settled by the conventions and ADR 0026.

**Open questions:** none - all resolved or logged above.

## Answers

none - no question was asked

## Differences from the source

None - the product matches the source

## Sources

- FRY-81 - binding - what is converted and the done-when lines
- Every baseline in `tests/screens/__screens__/` - binding - the screens as they look today, which this keeps pixel for pixel
