# CSS lint

**Approved**: 2026-12-17 - user: "Yeah go ahead"
**Settled mid-build:** none
**Review:** sent at e77ab16
**Fix pass:** done - no changes needed: no probe confirmed a problem, and every `differs` row was already on fa31fe0 (outside this ticket)
**Break the plan:** round 1 - critical: 0, high: 0 - re-ran the dependencies with pnpm 12.23.0 on Node 26.13.1 and the config from the repo root (same 4 errors); added to criterion 7 the hidden date input that "Outro dia…" opens, and to Out of scope `var(--x, fallback)`, which the plugin skips

## Problem

The client's 11 stylesheets (3,515 lines) are formatted by Prettier, and nothing checks them. Agents write most of Fairy's UI, so a mistake in CSS reaches `main` unless a person spots it in review, and errors fail silently in the browser. The FRY-71 audit (2026-12-17) found four that shipped:

- `var(--ink)` at `src/client/features/agenda/assistant.css:375` is never defined. The browser treats the declaration as `inherit`, so the assistant's appointment cards take whatever colour their parent has.
- `field__label--small` is used at `src/client/features/workplace/agenda-section.tsx:50` and `:80`, and no rule defines it. Only `.field--small` exists, on the wrapper.
- `.assistant-mark` has the same rule in `src/client/features/agenda/assistant.css:3` and `src/client/features/appointment/appointment.css:263`. `src/client/common/brand.tsx:285` uses it and imports neither file, so it works only because both stylesheets happen to load globally.
- `#7c5cff` at `src/client/features/agenda/desktop-month.css:257` is the `--lilac` token written as a literal.

A trial Stylelint run on 2026-12-17 found three more errors that the recommended rules flag: the deprecated `clip` in `.visually-hidden` (`src/client/styles.css:307`), and two rules written after a more specific rule for the same element (`agenda.css:553`, `assistant.css:418`).

When this ships, an agent that writes an undefined CSS variable gets a failing `pnpm lint` naming the file and line, in its own run and in CI, and the four errors above are gone with no screen looking different from its design.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A fix changes how any screen looks: each fix is meant to be invisible | Every touched element keeps the computed values its design draws, asserted in the browser | 6, 7, 8, 10, 11, 12 |
| Hidden screen-reader text (the visually-hidden helper) becomes visible or unreadable | `.visually-hidden` keeps a 1 px clipped box, and its text stays the accessible name or live text it is today | 7 |
| Lint fails a PR over style preferences instead of real errors | The Stylelint config holds only `stylelint-config-recommended` and the unknown-custom-property rule; a repo test lints style-only quirks and expects no warnings | 3 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| `stylelint-value-no-unknown-custom-properties` reads the custom properties declared in the files listed in `importFrom`, so tokens from `src/client/styles.css` used in a feature stylesheet are not flagged | sandbox | 2026-12-17, throwaway install in `/tmp/stylelint-spike` run over `src/client/**/*.css` with `importFrom: [<abs>/src/client/styles.css]`: only `--ink` was flagged among 199 `var()` uses |
| The plugin resolves relative `importFrom` paths from the current working directory | doc | README of 6.1.1, section `importFrom`: "The plugin resolves relative paths from the current working directory" |
| `stylelint` 18.2.0, `stylelint-config-recommended` 19.1.0 and the plugin 6.1.1 install together; the plugin's 7.0.0 cannot, its peer range `> 18` excludes Stylelint 18 | sandbox | 2026-12-17: `npm i` of 7.0.0 with stylelint 18.2.0 fails `ERESOLVE`; with 6.1.1 (peer `>=16`) it installs. Config 19.1.0 peers `stylelint ^18.0.0` |
| Stylelint 18 runs on Node 26, the repo's engine | doc | `npm view stylelint@18.2.0 engines`: `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`; `package.json` engines `>=26 <27` |
| `stylelint-config-recommended` reports possible errors only, no formatting or naming rules | sandbox | 2026-12-17 run reported 4 findings on 3,515 lines, all errors (`property-no-deprecated`, `no-descending-specificity` x2, plus the plugin's `--ink`) |
| An undefined custom property makes the declaration behave as `inherit` for an inherited property such as `color` | doc | [CSS Custom Properties, invalid at computed-value time](https://www.w3.org/TR/css-variables-1/#invalid-at-computed-value-time) |

## Shape

This reuses the existing `pnpm lint` script and CI Gate 2, which already runs it, instead of a new script or CI step. The rules that decide an outcome are the Stylelint config, exercised by a repo test under `tests/repo/` that the unit project already runs.

1. `pnpm lint` (exists) - runs ESLint as today, then Stylelint over `src/client/**/*.css` with `stylelint.config.mjs` (door 1)
2. `stylelint.config.mjs` (door 1) - extends `stylelint-config-recommended`, adds `csstools/value-no-unknown-custom-properties` with `importFrom` `src/client/styles.css`
3. out: exit 0, or non-zero with `file:line` and the rule for each error
4. CI Gate 2 (exists) - `pnpm format:check && pnpm lint` fails the PR on a non-zero exit

```mermaid
flowchart LR
    A["1. pnpm lint (exists)"] --> B["ESLint (exists)"]
    A --> C["2. Stylelint + stylelint.config.mjs (door 1)"]
    C --> D["3. out: exit code, file:line per error"]
    D --> E["4. CI Gate 2 (exists)"]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | none - no screen shows new data |
| shared code | `pnpm lint` gains Stylelint - callers (`grep -rn "pnpm lint"`): `.github/workflows/ci.yml` Gate 2, `tests/repo/ci-workflow.test.ts:63`, `docs/conventions/tests-and-ci.md` Gate 2 (criteria 4, 5) |
| shared code | `.visually-hidden` changes how it clips - callers (`grep -rn "visually-hidden" src/client`): `features/appointment/fields.tsx:143`, `features/agenda/assistant.tsx:220`, `:494`, `:717`, `features/workplace/locais-section.tsx:98`, `common/assistant.tsx:396` (criterion 7) |
| shared code | `.assistant-mark` moves to one stylesheet - callers: `common/brand.tsx:285` (`AssistantMark`), used by `features/agenda/parts.tsx:459`, `features/appointment/edit-page.tsx:289`, `features/appointment/booking-page.tsx` (criterion 11) |
| shared code | `.thread__card`, `.week__day`, `.thread__dot`, `.dmonth__free-action` change in place - each used only by its own feature's TSX (criteria 6, 8, 12) |

Data: none - no stored data is read or written.

States: none - a lint run has no states, and no entity changes state.

## Surface

None - nothing consumed outside.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Three new dev dependencies and a root Stylelint config | `stylelint` `^18.2.0`, `stylelint-config-recommended` `^19.1.0`, `stylelint-value-no-unknown-custom-properties` `6.1.1` (pinned) in `devDependencies`; `stylelint.config.mjs` at the repo root; `"lint": "eslint . && stylelint \"src/client/**/*.css\""` | `stylelint-config-standard`: it adds formatting and naming rules, which breaks Must never 3. The plugin's 7.0.0: its peer range `> 18` cannot install with Stylelint 18 |

- Nothing else in this change is hard to reverse

## Criteria

### S1: an undefined CSS variable fails `pnpm lint` and CI (P1)

An agent that writes `var(--something-undefined)` in a client stylesheet sees `pnpm lint` fail with the file and line, and the client's CSS passes the new lint.

**Acceptance Criteria**

1. WHEN `pnpm lint` runs THEN the system SHALL run ESLint and Stylelint over `src/client/**/*.css`, and exit non-zero when either reports an error
2. IF a client stylesheet uses a custom property declared neither in that file nor in `src/client/styles.css` THEN `pnpm lint` SHALL fail with an error naming the file, the line and the property, from rule `csstools/value-no-unknown-custom-properties`
   - `color: var(--nope)` in a feature stylesheet → error at its line; `color: var(--indigo)` in a feature stylesheet → no error; `--local: 1px` declared and used in the same file → no error
3. The Stylelint config SHALL report errors only: linting a sample with uppercase hex (`#FFF`), no blank line between rules, single-quoted strings and a long BEM selector SHALL produce no warnings
4. WHEN a pull request changes a client stylesheet that fails Stylelint THEN CI Gate 2 SHALL fail, through the `pnpm lint` it already runs
5. The CI gates doc, `docs/conventions/tests-and-ci.md`, SHALL list Gate 2 as "Prettier check, ESLint and Stylelint"
6. WHEN the assistant lists several appointments (`.specs/features/move-and-cancel/captures/10-varias.png`, `.specs/features/move-and-cancel/captures/28-desktop-varias.png`) THEN each appointment card's text colour SHALL be `rgb(42, 30, 92)`, from `var(--indigo)`
7. The `.visually-hidden` helper SHALL hide its text without the deprecated `clip`: its box SHALL be 1 × 1 px with `clip-path: inset(50%)`, and its text SHALL stay the accessible name of the control it labels
   - the reply field's label "resposta" in the assistant → still the field's accessible name; the announcer (`data-testid="announcer"`) → still updated as `assistant-turns.spec.ts` asserts
   - the hidden date input of the booking and edit forms (`fields.tsx:141`) → "Outro dia…" still opens its picker, and `appointment.spec.ts:231` and `changes-editar.spec.ts:73` still fill it
8. The two rules reordered for `no-descending-specificity` SHALL keep their computed values: a `.week__day` inside `.week__section` keeps font size 14 px, weight 700 and a 4 px bottom margin; a `.thread__dot` inside `.thread__card-place` keeps 8 × 8 px, and elsewhere its own size
9. WHEN `pnpm lint` runs on the branch THEN it SHALL exit 0

### S2: the errors lint cannot see are fixed (P1)

The class with no rule, the duplicated rule and the token written as a literal are gone, and every screen they touch looks as its design draws.

**Acceptance Criteria**

10. WHEN the dentist opens Ajustes (`.specs/features/workplace/captures/18-ajustes.png`, `.specs/features/workplace/captures/36-desktop-ajustes.png`) THEN the labels "Duração padrão" and "Fuso horário" SHALL carry only the class `field__label` and render at 15 px, weight 700
11. `.assistant-mark` SHALL be defined once, in a stylesheet that `src/client/common/brand.tsx` imports, and WHEN the mark shows on the agenda's assistant bar or the booking form THEN it SHALL keep its round indigo background, `rgb(42, 30, 92)`, at the size `AssistantMark` passes
12. `src/client/features/agenda/desktop-month.css` SHALL set the free-day action's background with `var(--lilac)`, and WHEN the desktop month shows a free day's action THEN its background SHALL stay `rgb(124, 92, 255)`

## Out of scope

| Excluded | Why |
| --- | --- |
| Raw colours, and Siso's type and radius scale | FRY-71 decides the styling approach and its tokens |
| A check for classes used in TSX but defined in no CSS | Global CSS has no ready-made check; it comes with the styling choice in FRY-71 |
| A check for the same class defined in more than one file | Same: FRY-71's scoped styles remove the cause |
| Screenshot tests | FRY-73 |
| `booking`, `primeiro-uso` and `month__empty`, used in TSX with no rule | Not errors: the first two are block names whose elements carry the styles; `month__empty` needs no style and only `agenda-mes.spec.ts:154` reads it |
| An undefined custom property written with a fallback, `var(--x, red)` | The plugin skips it by design (break round, sandbox 2026-12-17); a fallback is a deliberate default, and the ticket's case has none |
| Banning CSS-class locators in e2e, axe checks, `eslint-plugin-jsx-a11y` | Not in FRY-72; listed as open in the FRY-71 doc |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Whether `no-descending-specificity` stays on | On, and the two places today are reordered | user chose "Keep it on (Recommended)" | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 What must never happen: "Your list (Recommended)" - Must never rows 1-3; criteria 3, 6, 7, 8, 10, 11, 12
- Q2 Keep `no-descending-specificity` on: "Keep it on (Recommended)" - Assumptions; criterion 8

## Differences from the source

None - the product matches the source

## Sources

- FRY-72 (Linear), "Gardening: fix the styling errors from the FRY-71 audit and lint CSS in CI" - binding - the four errors, the lint scope and Done when
- ![10-varias](../move-and-cancel/captures/10-varias.png) - binding - the assistant's appointment cards on the phone, text `#2A1E5C` in `docs/design/assistant-screens/source/varias.dc.html`
- ![28-desktop-varias](../move-and-cancel/captures/28-desktop-varias.png) - binding - the same cards on the desktop
- ![18-ajustes](../workplace/captures/18-ajustes.png) - binding - the AGENDA labels at 15 px, 700 in `ajustes.dc.html`
- ![36-desktop-ajustes](../workplace/captures/36-desktop-ajustes.png) - binding - the same on the desktop, `desktop-ajustes.dc.html`
- FRY-71 doc, "FRY-71: what Tailwind would change in Fairy" (https://claude.ai/artifact/FHVWWs8aQeGGB4rmoWXnDe) - non-binding - the audit behind the problem section
