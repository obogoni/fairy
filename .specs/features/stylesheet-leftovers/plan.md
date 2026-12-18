# What the stylesheet conversions left behind (FRY-90)

**Approved**: 2026-12-18 - user: "No. You can go ahead. Plan approved."
**Settled mid-build:** the e2e locator rule (AD-050) gets a bullet in `docs/conventions/tests-and-ci.md`, in S3 - asked where to record it, user chose "This PR, in S3 (Recommended)"
**Review:** sent at 18afab6
**Fix pass:** done - F1: the rule reads a class's kind as its first `-` part, so a hyphenated colour (`text-lilac-light`) is the same kind as `text-white` and Q2's case passes; the probe's inputs are tests. Notes listed in the report, not fixed
**Break the plan:** not owed - no third-party write and no `Landing` door: one component replaces three copies of a class string, `pnpm lint` gains a check, and an e2e helper changes how it finds the same names

## Problem

The reviews of FRY-78 to FRY-82 and FRY-86 found three debts outside each ticket's scope. The place line under a patient, `flex items-center gap-1.5 text-13 text-muted` with the dot and the workplace's name, is written whole three times (`src/client/common/sheets.tsx:84`, `src/client/features/agenda/cancelados.tsx:54`, `src/client/features/agenda/desktop-month.tsx:108`), where the styling convention asks for a component at the third. `pnpm lint` lets a `hover:` class repeat the class it hovers over (`text-white … hover:text-white`), which does nothing, since the legacy stylesheets sit in a layer below utilities (ADR 0026); the-judge found two in PR #82 and they were fixed by hand. And `locaisNames` in `tests/e2e/support.ts:226` finds a LOCAIS row's name as "a span with text", so a second span with text in a row would be read as a name too. Evidence: the ticket, and the lines named.

When this ships the dentist sees every screen exactly as before. A developer changes the place line in one component, `pnpm lint` stops a `hover:` copy that does nothing, and the Ajustes tests read each row's name without depending on which element holds it.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen looks or reads differently | Every screenshot and aria baseline passes with `maxDiffPixels: 0` and none changes; the component keeps each place's element (`p` in the sheets, `span` in the rows), since the aria baselines read the sheet's line as a `paragraph` | 2, 3 |
| `pnpm lint` fails on correct code | The check fires only when the `hover:` class repeats a class of the same string with the same variants before `hover:`, and stays silent when another variant of the same prefix is in the string (Q2); `pnpm lint` passes on today's code; the tests prove the pairs that differ pass | 6, 7 |
| An Ajustes test is weakened while its helper is rewritten | Each test asserts the same names in the same order as before | 11, 12 |

## External behavior

None - no third party is touched.

## Shape

This reuses `Place` and `PlaceDot` in `src/client/common/place.tsx`, the class-string selectors `siso-lint.mjs` already gives better-tailwindcss (`className`, `cx()`, `*Class` variables), and the e2e `locaisRows` helper. The new lint check is a rule in `siso-lint.mjs`, proven by `tests/repo/siso-lint.test.ts` through the config `eslint.config.mjs` resolves for a client file.

1. `common/place.tsx` (exists) - gains a place line component: the dot and name in `flex items-center gap-1.5 text-13 text-muted`, its element (`p` or `span`) by a prop
2. `common/sheets.tsx` (exists), `features/agenda/cancelados.tsx` (exists), `features/agenda/desktop-month.tsx` (exists) - use it in place of the class string and `Place`
3. `siso-lint.mjs` (exists) - gains a rule that reads each class string where better-tailwindcss reads one and reports a `hover:` class whose copy without `hover:` is in the same string; `eslint.config.mjs` (exists) turns it on for client TSX files through `sisoTailwind()`
4. `tests/e2e/support.ts` (exists) - `locaisNames` finds each row's name by its text; `workplace.spec.ts` and `changes-arquivar.spec.ts` (exist) keep their assertions
5. out: the same screens, a lint error on a useless `hover:` copy, the same e2e assertions

```mermaid
flowchart LR
    A["1. common/place.tsx (exists)"] --> B["2. sheets, cancelados, desktop-month (exist)"]
    B --> E["5. out: the same screens"]
    C["3. siso-lint.mjs and eslint.config.mjs (exist)"] --> F["5. out: lint error on a useless hover: copy"]
    D["4. tests/e2e/support.ts (exists)"] --> G["5. out: the same e2e assertions"]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | the overlap sheet, Cancelados and the desktop month's chosen day: same pixels, same aria |
| shared code | `Place` is unchanged; its other callers (`grep -rn "<Place " src/client`) keep using it. `locaisNames` - callers (`grep -rn "locaisNames" tests`): `tests/e2e/workplace.spec.ts:268,330,351,356,382,436`, `tests/e2e/changes-arquivar.spec.ts:44,97,115,157,279,284,…` (eight uses), each keeping its assertion (criterion 11). `sisoTailwind()` - callers: `eslint.config.mjs`, `tests/repo/siso-lint.test.ts` |

Data: none - styling, lint and tests only.

States: none - nothing moves through states.

## Surface

None - nothing consumed outside.

## Landing

None - a component, a lint rule and a test helper, each changed freely by a later ticket.

- Nothing else in this change is hard to reverse

## Criteria

### S1: The place line is one component (P1)

The dot and workplace name under a patient come from one component in the three places that wrote it.

**Acceptance Criteria**

1. The system SHALL draw the place line (dot and workplace name, `flex items-center gap-1.5 text-13 text-muted`) from one component in `src/client/common/place.tsx`, used by the overlap sheet's row, Cancelados' row and the desktop month's chosen-day row, and the class string SHALL appear in no other client file
2. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop, and no baseline SHALL change
3. The overlap sheet's place line SHALL stay a `paragraph` and the two rows' a `span`, so every aria baseline holds as it is

### S2: Lint stops a `hover:` copy of the class it hovers over (P1)

**Acceptance Criteria**

4. IF a client TSX class string holds a class and the same class under `hover:` with the same variants before it THEN `pnpm lint` SHALL fail at the `hover:` class with a message saying the copy does nothing and to remove it
   - `text-white hover:text-white` → fails; `text-15 hover:text-15` → fails; `md:text-white md:hover:text-white` → fails
5. The check SHALL read class strings where the other Siso rules read them: a `className` string or template literal, `cx()` arguments, and a variable ending in `Class` (its strings and object values)
   - `const linkClass = { on: 'bg-mist hover:bg-mist' }` → fails; `cx('underline', 'hover:underline')` → fails (Q1)
6. IF the `hover:` class differs from every class in its string, or the string holds a class of the same prefix under another variant, THEN the check SHALL pass
   - `text-link hover:text-indigo` → passes; `text-white md:text-indigo hover:text-white` → passes (another variant of `text-`, Q2); `hover:text-white` alone → passes; `md:text-white hover:text-white` → passes (the base differs: `md:` only); `text-white md:hover:text-white` → passes
7. WHEN `pnpm lint` runs on today's client THEN it SHALL pass
8. The repo test `tests/repo/siso-lint.test.ts` SHALL prove criteria 4 to 6 through the config `eslint.config.mjs` resolves for a client file, so switching the check off there fails the test
9. The styling convention in `docs/conventions/layout-and-style.md#styling` SHALL say `pnpm lint` rejects a `hover:` copy of a class in the same string

### S3: Ajustes' tests read each row's name by its text (P1)

**Acceptance Criteria**

10. The e2e helper `locaisNames` SHALL find each LOCAIS row's name by role, label or text, with no element-type or class selector (`locator('span')`, `.locais__name`)
11. WHEN the Ajustes e2e tests run THEN each SHALL assert the same names in the same order as before: `workplace.spec.ts` at its six uses and `changes-arquivar.spec.ts` at its eight (the plan first counted two: its grep was cut short)
12. WHEN `pnpm e2e` runs THEN every test SHALL pass on phone and desktop

## Out of scope

| Excluded | Why |
| --- | --- |
| Other repeated class strings | The ticket names the place line; a third copy found elsewhere is drafted as its own ticket |
| `focus:`, `active:` or `disabled:` copies of a base class | The ticket and the-judge's finding are about `hover:`; widening is a new ticket if one shows up |
| Changing the LOCAIS row's markup | The ticket changes the test, not the screen; the screenshot and aria baselines of Ajustes stay as they are |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Which classes the `hover:` check covers | Any class repeated under `hover:` (`bg-`, `border-`, `underline`, `text-` size or colour), not only `text-X` | Every such copy does nothing for the same reason, and one rule is simpler than a list of prefixes | y |
| A `hover:` copy that does matter because another variant changes the class in between (`text-white md:text-indigo hover:text-white`) | The check stays silent when the string also holds a class of the same prefix (the class's first `-` part: `text`, `bg`, so `text-lilac-light` is `text`) under any variant other than the base's and `hover:` | Lint never fails correct code (Must never, row 2); a rare useless copy it misses costs nothing | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 which classes the check covers: "Any class (Recommended)" - criteria 4, 5; Assumptions
- Q2 the `hover:` copy another variant makes useful: "I don't understand this one" - asked again below, which settles criterion 6
- Q2 (again) stay silent when the string holds the same kind of class under another variant: "Stay silent (Recommended)" - criterion 6; Assumptions
- Q3 what must never happen: "That list (Recommended)" - Must never, criteria 2, 3, 6, 7, 11

## Differences from the source

None - no source draws anything this changes; the screenshot baselines are kept as they are.

## Sources

- FRY-90 - binding - the three debts and their done-when lines
- Every baseline in `tests/screens/__screens__/` - binding - the screens as they look today, kept pixel for pixel
