# appointment.css on Siso's Tailwind theme (FRY-83)

**Approved**: 2026-12-18 - user: "I approve. Go ahead."
**Settled mid-build:** none
**Review:** sent at 79ee6ed
**Fix pass:** done - no changes needed (review: no findings; notes listed in the report)
**Break the plan:** not owed - no third-party write and no `Landing` door: classes become utilities through the legacy layer (ADR 0026), and e2e locators change how they find the same elements

## Problem

Nova consulta, Editar consulta, the phone's form dimmed behind a sheet, the desktop's centred dialog, the "preenchido pelo assistente" line and the unsaved-booking sheet are styled by 38 global classes in `src/client/features/appointment/appointment.css` (374 lines). Nothing ties them to Siso's theme. `appointment.css:99` pads a focused field 15.5 px and `:107` pads a focused select 11.5 px, values Siso's spacing cannot make. 30 e2e locators find its elements by class. FRY-71 chose Tailwind with a Siso-only theme (ADR 0025); FRY-79 put the legacy stylesheets in a layer below utilities (ADR 0026). Evidence: the ticket, and the files named.

When this ships the dentist sees Agendar, Editar and the assistant's hand-offs exactly as before on the phone and the desktop. The one change is that a focused field's text sits 0.5 px further right. `appointment.css` is gone, and `legacy.css` loads only `agenda.css`, `assistant.css` and `styles.css`.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen changes anywhere other than a focused field | Every baseline passes with `maxDiffPixels: 0`. Only a picture with a focused field is taken again, and the user approves it in the PR. The form's refused save is pictured from today's CSS before the conversion | 1, 13, 14 |
| The desktop's centred dialog, its backdrop or the unsaved-booking dialog looks or stacks differently | The desktop pictures of `agendar`, `editar`, `sobreposicao`, `assistente-agendar` and `assistente-substituir` pass. An e2e test checks the unsaved-booking layer still covers the form (z-index 20) | 7, 8, 13 |
| A behaviour test is weakened while its locator is rewritten | Each rewritten locator asserts the same values in the same order | 15, 16 |

## External behavior

None - no third party is touched.

## Shape

This reuses Siso's theme, the legacy layer (ADR 0026) and `common/ui.tsx` (`Button`, `errorClass`, the `*Class` constants of FRY-86). No rule that changes an outcome moves.

1. `fields.tsx` (exists) - its field, label, optional, input, select, group, pair, chip and small-dot classes become utilities. A class string the fields would write a third time becomes a `*Class` constant or a small component in that file, or in `common/ui.tsx` if another feature uses it
2. `form-shell.tsx` (exists) - the form, head, title, close, footer, summary, refused line, the phone's compact form, box and dim, and the desktop layer become utilities with `md:`. The layer's three looks (plain, `sheet`, `cover`) are chosen in JSX
3. `booking-page.tsx` (exists), `edit-page.tsx` (exists) - the assistant line (`assisted*`) becomes `AssistedLine` in `assisted-line.tsx` (new), used by both
4. `unsaved-sheet.tsx` (exists) - the layer, sheet, title, text, actions, buttons and note become utilities with `md:`. The two buttons use `Button` if a variant matches pixel for pixel; otherwise their own class strings
5. `agenda-page.tsx` (exists) - `booking__backdrop` becomes `hidden md:block`
6. `appointment.css` (exists) deleted, its line removed from `legacy.css`, its classes gone from the lint's legacy allow-list
7. out: the same screens, pixel for pixel, except a focused field

```mermaid
flowchart LR
    A["1. fields.tsx (exists)"] --> G["7. out: the same screens"]
    B["2. form-shell.tsx (exists)"] --> G
    C["3. booking-page, edit-page (exists), assisted-line.tsx (new)"] --> G
    D["4. unsaved-sheet.tsx (exists)"] --> G
    E["5. agenda-page.tsx (exists)"] --> G
    F["6. appointment.css, legacy.css (exists)"] --> G
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | Agendar, Editar, the phone's form behind a sheet, the desktop dialog, the assistant's hand-offs and the unsaved-booking sheet |
| shared code | `.dot` is used only by the Local chips' small dot: `common/place.tsx`'s `PlaceDot` already drew its own (FRY-81), so it is unchanged (criterion 9). `FormShell`, `BookingFields` and `UnsavedSheet` keep their props. Where `agenda.css` or `assistant.css` sets the same property on one of these elements with a higher specificity, the utility now wins; the screenshot suite finds each such element |

Data: none - styling only.

States: none - each screen's states are unchanged and pictured.

## Surface

None - nothing consumed outside.

## Landing

None - utilities and constants, which a later ticket can change freely.

- Nothing else in this change is hard to reverse

## Criteria

### S1: The form's refused save is pictured from today's CSS (P1)

**Acceptance Criteria**

1. WHEN a save on Nova consulta is refused with a `4xx` other than `409 overlap` and `401` THEN `pnpm screens` SHALL match a phone and desktop baseline `recusado`, showing "Não foi possível salvar. Confira os campos.", taken from today's CSS in a commit before the conversion

### S2: Every class of appointment.css is a utility (P1)

**Acceptance Criteria**

2. The system SHALL have `appointment.css` deleted and its line removed from `legacy.css`, and `tests/repo/legacy-layer.test.ts` SHALL pass
3. The system SHALL style Nova consulta and Editar consulta's fields (Paciente, Telefone, day chips, time, Duração, Local) by theme utilities
4. WHEN a field or select of the form is focused THEN its border SHALL be 2 px lilac `rgb(124, 92, 255)` with no outline, and its padding SHALL stay what it is unfocused: 16 px on a field, 12 px on a select (AD-054)
5. WHEN a day or Local chip is pressed (`aria-pressed="true"`) THEN it SHALL draw índigo with white text, by an `aria-pressed:` utility on the chip
6. WHILE the window is narrower than 768 px the form SHALL fill the screen on lavender, and WHILE a sheet is open over it the form SHALL show summed up and dimmed, as today
7. WHILE the window is 768 px or wider the form SHALL be a 480 px dialog centred over the agenda with the sheet shadow, the summed-up form and the dim hidden, and the agenda's backdrop shown
8. WHEN the unsaved-booking sheet opens THEN it SHALL sit above the form (z-index 20), at the bottom on the phone and centred at 480 px on the desktop, with the form hidden behind it on the desktop as today
9. The workplace dot (`PlaceDot`) and the chips' small dot SHALL keep their sizes (10 px and 8 px) from utilities
10. The system SHALL draw "preenchido pelo assistente" and its link on Nova consulta and Editar consulta from one shared piece, styled by theme utilities
11. IF a client TSX file uses one of `appointment.css`'s classes THEN `pnpm lint` SHALL fail with `no-unknown-classes`
12. The system SHALL write no class string three times; a third becomes a component or a named constant the lint reads
13. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop. The only baselines that change are those with a focused form field (`agendar`, `editar` and the assistant's `assistente-agendar` and `assistente-editar`, and any other the run names); the PR lists them for the user's approval
14. WHEN a re-taken baseline is compared with the old one THEN the pixels that differ SHALL lie inside the focused field only

### S3: The e2e tests find these elements by role, label or text (P1)

**Acceptance Criteria**

15. The e2e tests SHALL find no element by one of `appointment.css`'s classes. The form is found by its `dialog` role or a field's label, the summary and the sheet's text by their text, the assistant line by its text, and the desktop backdrop and the dot by a `data-testid` where they have no role, label or text (AD-050)
16. WHEN a rewritten test checks an element THEN it SHALL assert the same values in the same order as before
17. WHEN `pnpm e2e` runs THEN every test SHALL pass on phone and desktop

## Out of scope

| Excluded | Why |
| --- | --- |
| `agenda.css` and `assistant.css` classes, and their locators | FRY-85 and FRY-84 convert them |
| The `:root` aliases and the `body`, `a`, `a:hover`, `p` rules | Kept until Preflight, FRY-87 |
| A `Field` component shared with Primeiro uso and Ajustes | The ticket calls it a candidate. The booking field (52 px, 18 px radius, white) and `inputClass` (48 px, 16 px radius, lavender) differ in every value, so sharing one means a variant prop and no saved code. The builder makes one only if the third-use rule (criterion 12) asks for it |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| A focused field's padding | Stays 16 px (12 px on a select); the text moves 0.5 px right while focused | Asked Q1; user chose "Keep 16 px (Recommended)" | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 What should a focused field do, now that the theme cannot pad 15.5 px: "Keep 16 px (Recommended)" - criteria 4, 13, 14 / AD-054 / Assumptions
- Q2 What must never happen: "That list (Recommended)" - `## Must never`, criteria 1, 7, 8, 13, 15, 16

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| A focused field's text in the same place as unfocused (15.5 px padding beside a 2 px border) | The text 0.5 px further right while focused (16 px padding beside a 2 px border) | y - AD-054 |

## Sources

- FRY-83 - binding - what is converted and the done-when lines
- Every baseline in `tests/screens/__screens__/` - binding - the screens as they look today, which this keeps pixel for pixel except a focused field
