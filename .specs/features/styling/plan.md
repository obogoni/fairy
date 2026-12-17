# Styling with Siso enforced by lint (FRY-71)

**Approved**: 2026-12-17 - user: "Approved"
**Settled mid-build:** follow-up tickets - user: "All 12 (Recommended)"
**Review:** sent at de4a5c4
**Fix pass:** done - F1: lint now fails on a variant on a legacy class (`md:agenda__head`), with a repo test; F2: criterion 9's example `text-14` corrected to `text-19`, since Q2 puts 14 px in the theme. Notes not fixed (listed in the report)
**Break the plan:** round 1 - critical: 0, high: 5 - H1 the spike's arbitrary-value pattern misses `[color:#d33]`, `bg-(--x)`, `!`, `/50`, `min-[900px]:`: the ban now covers any class holding `[`, `(` or `!` (criterion 10). H2 `bg-indigo/37`, `text-15/7` and `leading-7` pass as known: a `/` modifier is banned outside fractions, and `leading-*` is limited to the theme's names (criteria 9, 10); opacity and border widths stay unbounded like spacing (Assumptions). H3 class strings outside `className`, a `*Class` variable or `cx()` are not read: now a stated limit, a convention line and an Out of scope row (criterion 17). H4 concatenations outside the covered files pass silently: Q4's recommendation is now to rewrite the 9 and run the rule everywhere. H5 the allow-list must be anchored, escaped and read without comments: written into door 4 and criteria 11 and 13

## Problem

Agents write most of Fairy's UI, and a styling mistake reaches `main` unless a person spots it in review. The client has 3,506 lines of CSS in 12 global stylesheets. Each class name is visible everywhere, and features restyle each other depending on load order. Siso is only partly tokenised: 8 colour tokens, while 115 raw colours in 16 values, 16 font sizes (one of them 15.5 px) and 21 radii are typed by hand. Nothing links a class name in TSX to a rule in CSS, so a misspelled or orphaned class fails silently. The FRY-71 audit (2026-12-17, attached to the ticket) gives the figures. The spike comment of 2026-12-17 shows `eslint-plugin-better-tailwindcss` failing `pnpm lint` on a class outside a Siso-only theme. A sandbox run on 2026-12-17 found 3 class names in TSX that no stylesheet defines (`booking` at `agenda-page.tsx:101`, `primeiro-uso` at `primeiro-uso-page.tsx:44`, `month__empty` at `month-view.tsx:107`) and 9 class names built from pieces.

When this ships, an agent that writes a colour, font size, radius or line height outside Siso, an arbitrary value, or a class that exists nowhere gets a failing `pnpm lint` with its file, line and column, in any client TSX file. The cancel message is styled from Siso's theme and looks exactly as before. The ADR, the conventions and the design README say how UI is styled from now on, and the remaining stylesheets each have a ticket.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screen looks different because of this change | Every screenshot baseline in `tests/screens/__screens__/` passes with `maxDiffPixels: 0`, and no existing baseline is rewritten by this branch. The toast's two states that have no baseline yet get one from the old CSS, in a commit before the conversion | 4, 5, 6, 7 |
| Tailwind's reset (Preflight) restyles the app's elements | `siso.css` imports only Tailwind's theme and utilities layers, never Preflight. Every screenshot baseline still passes | 2, 7 |
| `pnpm lint` fails on correct code, such as a class from a stylesheet not converted yet | The unknown-class rule allows every class that a remaining stylesheet defines, read from those files at lint time, so the list shrinks as stylesheets are deleted. `pnpm lint` passes on the branch | 11, 14 |
| A value or class outside Siso passes lint silently in a client file | The rules run on every `src/client/**/*.tsx` file, not a list of converted files. A repo test lints fixtures that must fail | 9, 10, 11, 12 |
| Siso's values are defined in two places that drift apart | The theme is the only definition. `styles.css`'s `:root` tokens become aliases of the theme variables | 3 |
| A follow-up ticket is duplicated or opened unasked | `list_issues` is searched before each ticket is created. The drafts are listed to the user, and only the ones they pick are opened | 19 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| `eslint-plugin-better-tailwindcss` 4.12.0 reports a class that the theme does not generate (default palette, default scale, typo) under `no-unknown-classes`, an arbitrary value under a `no-restricted-classes` pattern, and a class built from pieces under `no-concatenated-classes`, all as ESLint errors, so `pnpm lint` exits 1 | sandbox | Spike of 2026-12-17 (FRY-71 comment, branch `spike/fry-71-tailwind-lint`), repeated in this worktree on 2026-12-17 |
| `no-unknown-classes` takes an `ignore` list of regular expressions. Given the 376 class names read from today's 12 stylesheets, it reports only the 3 orphan classes over the whole client, in about 1.3 s | sandbox | 2026-12-17, `eslint` over `src/client/**/*.tsx` with the allow-list built in the config: 3 unknown, 9 concatenated, nothing else. Option read in `lib/rules/no-unknown-classes.js:24` |
| `--*: initial` inside `@theme` removes every default theme value. Static utilities such as `flex` stay | doc, sandbox | [tailwindcss.com/docs/theme](https://tailwindcss.com/docs/theme): "none of the default utility classes that are driven by theme variables will be available". The sandbox flagged `rounded-lg` and `text-14` |
| With `--spacing: 4px`, spacing takes any multiple of 0.25 (`p-3.75` = 15 px, `p-4.5` = 18 px). `p-1.33` is unknown | sandbox | 2026-12-17 |
| Tokens named by size work as classes: `text-15`, `rounded-22`, `leading-135` | sandbox | 2026-12-17, no finding on them |
| Importing `tailwindcss/theme.css` and `tailwindcss/utilities.css` into their layers, without `preflight.css`, leaves Preflight out | doc | [tailwindcss.com/docs/preflight](https://tailwindcss.com/docs/preflight), "Disabling Preflight": "simply omit its import while keeping everything else" |
| Tailwind v4 needs Chrome 111, Safari 16.4 and Firefox 128 or later | doc | [tailwindcss.com/docs/compatibility](https://tailwindcss.com/docs/compatibility) |
| The client's build already targets Chrome 111, Edge 111, Firefox 114 and Safari 16.4, so Tailwind raises only Firefox's floor, from 114 to 128: a Firefox 114 to 127 would show converted elements unstyled | doc | Vite 8's default `build.target` `baseline-widely-available`, `node_modules/vite/dist/node/chunks/node.js:722`; `vite.config.mts` sets no target |
| CSS outside any layer beats CSS inside a layer, whatever the specificity. So a legacy rule (unlayered) that matches a converted element wins over its utilities | doc | [CSS Cascade 5, cascade layers](https://www.w3.org/TR/css-cascade-5/#cascade-layering): unlayered styles form an implicit final layer |
| Linear `save_issue` with no `id` creates a new issue on every call: a repeat makes a duplicate | doc | The Linear MCP server's instructions: "omit id to create a new entity". `list_issues` with `query` searched FRY on 2026-12-17 and found no ticket per stylesheet |

## Shape

This reuses `pnpm lint`, CI Gate 2 (lint) and Gate 8 (screenshots), and the ESLint config already in the repo, instead of new scripts or CI steps. The rules that decide an outcome are the theme in `src/client/siso.css` and the ESLint block for Tailwind. A repo test under `tests/repo/` lints fixtures against both, and the screenshot suite proves the toast unchanged.

1. `src/client/main.tsx` (exists) imports `src/client/siso.css` (door 1) before `styles.css`. The theme holds Siso's values (door 3), and `styles.css`'s `:root` tokens alias them
2. Vite (exists), with `@tailwindcss/vite` (door 2), generates a utility only for each class the client uses
3. `features/agenda/toast-view.tsx` (exists) draws its three messages through one `Toast` component (new) with utilities. `toast.css` is deleted
4. `eslint.config.mjs` (exists) takes its Tailwind block from `siso-lint.mjs` (door 4), which reads `siso.css` and the remaining stylesheets' class names, and reports each class outside them with file, line and column. `tests/repo/siso-lint.test.ts` lints samples against the block as the config resolves it
5. out: CI Gate 2 (exists) fails on a lint error, and Gate 8 (exists) fails on a pixel that moved

```mermaid
flowchart LR
    A["1. main.tsx (exists)"] --> B["siso.css theme (door 1, 3)"]
    B --> C["2. Vite + @tailwindcss/vite (door 2)"]
    D["3. toast-view.tsx (exists) + Toast (new)"] --> C
    B --> E["4. eslint.config.mjs (exists) + allow-list (door 4)"]
    F["remaining *.css (exists)"] --> E
    E --> G["5. CI Gate 2 (exists)"]
    C --> H["5. CI Gate 8 screenshots (exists)"]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none - no term changes meaning |
| stored data | none - nothing stored |
| readers | Every screen loads `siso.css`: theme variables on `:root`, and utilities only for classes in use. Gate 8's baselines are the check for every screen |
| shared code | `styles.css` `:root` tokens (`--indigo` and 7 more) become `var(--color-*)` aliases. Callers: every stylesheet's `var(--…)` (199 uses, `grep -rn "var(--" src/client`), unchanged in value. `stylelint.config.mjs` reads custom properties from `styles.css` and must also read `siso.css` and accept `@theme` and `@import … layer()`. `CancelledMessage` keeps its export, used by `desktop-frame.tsx`, `phone.tsx` and `main.tsx` (`grep -rn "toast-view"`). The e2e helper `cancelledMessage` (`tests/e2e/changes-support.ts:70`) finds the toast by role, not class. `.month__empty`, used by the locator at `tests/e2e/agenda-mes.spec.ts:154`, stays |

Data: none - no stored data is read or written.

States: none - nothing moves through states.

## Surface

None - nothing is consumed outside the client.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Tailwind CSS v4 is how the client is styled (ADR 0025) | `tailwindcss` and `@tailwindcss/vite` 4.3.5, `eslint-plugin-better-tailwindcss` 4.12.0 as dev dependencies. `src/client/siso.css`: `@layer theme, base, components, utilities;` `@import 'tailwindcss/theme.css' layer(theme);` `@import 'tailwindcss/utilities.css' layer(utilities);` then `@theme { --*: initial; … }`. No Preflight while legacy CSS remains. Legacy stylesheets stay unlayered, so they keep their order among themselves | CSS Modules with `vite-css-modules` and Stylelint `declaration-strict-value`: three tools and hand-written allow-lists to catch what one ESLint plugin catches. Wrapping legacy CSS in a layer: it rewrites 3,500 lines for nothing a converted element needs, since a converted element drops its legacy class |
| 2. Theme names that agents copy into every class | Colours by name (`--color-indigo`, `--color-sun` for `#ffc94a`, and so on). Font sizes, radii and line heights by value: `--text-15`, `--radius-22`, `--leading-135`. Weights `--font-weight-regular/semibold/bold`. Fonts `--font-title` (Fredoka), `--font-body` (Nunito). Breakpoint `--breakpoint-md: 768px`, Tailwind's default name and value. Shadows by role (`--shadow-toast`). A value from a drawing maps to a class by its number | Tailwind's names (`text-sm`, `rounded-lg`): Siso's 15 px, 13 px and 22 px are not Tailwind steps, so the names would mean values agents don't expect. Role names (`text-body`): 14 sizes would need 14 roles nobody has defined |
| 3. Which values the theme holds (AD-045) | Every colour, font size, radius, line height and weight in use today, named per door 2, except the 15.5 px font size; `--spacing: 4px`; the toast's shadow. Values join the theme only from today's CSS until Siso's scale is designed | A smaller scale designed now: every follow-up conversion would change screens (Q2) |
| 4. Unknown classes are checked over the whole client from day one | The ESLint block for `src/client/**/*.tsx` builds `no-unknown-classes`' `ignore` list from the class selectors of every `src/client/**/*.css` except `siso.css`, plus a named list of test hooks with no CSS (`month__empty`). Each entry is a whole name, escaped and anchored (`^agenda__head$`), read from selectors with comments stripped, so `error` allows `error` and not `text-error`. `no-restricted-classes` bans any class holding `[`, `(` or `!`, a `/` modifier other than a fraction on position and size utilities (`left-1/2`, `w-1/2`), and `leading-*` other than the theme's names. `no-concatenated-classes` applies per Q4 | A list of converted files that grows (the spike's suggestion): typos in unconverted files pass until their stylesheet converts |

- Nothing else in this change is hard to reverse

## Criteria

### S1: the cancel message is styled from Siso's theme, unchanged (P1)

Tailwind runs in the build with a Siso-only theme, and the toast uses it on phone and desktop with zero screenshot diffs.

**Acceptance Criteria**

1. The client build SHALL include Tailwind's theme and utilities layers generated from `src/client/siso.css`, imported by `main.tsx` before `styles.css`
2. The built CSS SHALL contain no Preflight rule. Example: no `*, ::after, ::before { box-sizing: border-box; … }` rule from Tailwind in `dist/client/assets/*.css`
3. The theme SHALL be the only place each Siso value is written. `styles.css` `:root` tokens read `var(--color-…)`, and no other stylesheet changes
4. WHEN the toast is converted THEN the commit before it SHALL already hold, in the screens suite, baselines for the toast's failed state ("Não conseguimos confirmar. Confira a conexão e tente de novo." with "Tentar de novo") and refused state, on phone and desktop, shot from the old CSS and committed on their own
5. WHEN the dentist cancels an appointment THEN the toast "Consulta de Juliana Rocha cancelada. O horário ficou livre." with "Desfazer" SHALL match the existing `cancelada` baselines, phone and desktop, with 0 differing pixels
6. WHEN the undo fails or is refused THEN the toast SHALL match the baselines of criterion 4 with 0 differing pixels
7. The screens suite SHALL pass every other baseline in `tests/screens/__screens__/` unchanged, and this branch SHALL modify no existing baseline file
8. The toast view (`toast-view.tsx`) SHALL draw its three messages through one `Toast` component that takes the text and an optional action, using theme utilities only, and `features/agenda/toast.css` SHALL be deleted

### S2: lint fails on anything outside Siso, anywhere in the client (P1)

An agent's class outside Siso fails `pnpm lint` with file, line and column, in any client TSX file.

**Acceptance Criteria**

9. IF a client TSX file uses a colour, font size, radius, line height, shadow or breakpoint the theme does not define THEN `pnpm lint` SHALL fail at that class
   - `bg-red-500` → fail; `text-19` → fail (`text-14` passes: 14 px is in use, so Q2 puts it in the theme - review F2); `rounded-lg` → fail; `leading-7` → fail; `bg-indigo/37` → fail; `text-15/7` → fail; `md:p-4` → passes; `text-15` → passes; `leading-135` → passes; `left-1/2` → passes
10. IF a client TSX file uses an arbitrary value, property, variant or variable, or `!important` THEN `pnpm lint` SHALL fail with "Arbitrary values are outside Siso: use a theme value."
    - `bg-[#123456]` → fail; `p-[13px]` → fail; `md:text-[15px]` → fail; `[color:#d33]` → fail; `bg-(--x)` → fail; `min-[900px]:p-4` → fail; `[&>p]:p-4` → fail; `bg-indigo!` → fail; `!bg-indigo` → fail
11. IF a client TSX file uses a class that is neither generated by the theme, nor defined by a remaining stylesheet, nor on the test-hook list THEN `pnpm lint` SHALL fail at that class
    - `toast__txet` → fail; `agenda__head` (in `agenda.css`) → passes; `toast` once `toast.css` is deleted → fail; `text-error` (where `error` is a legacy class) → fail; `md` (a word in a stylesheet comment) gives no entry
    - the class is read in `className`, in a variable named `className`, `classes` or ending in `Class`, and in a `cx()` call
12. IF a client TSX file builds a class name from pieces THEN `pnpm lint` SHALL fail with `better-tailwindcss/no-concatenated-classes` (per Q4; recommended: every client file, with the 9 legacy concatenations rewritten as maps of whole names and their screens' baselines unchanged)
    - ``className={`rounded-${r}`}`` → fail; ``className={`month__day--${shade}`}`` → fail
13. The repo tests SHALL include one under `tests/repo/` that lints fixtures for criteria 9 to 12 with the repo's ESLint config, expects each to fail and each passing example to pass, so the rules cannot be switched off unnoticed
14. The branch SHALL pass `pnpm lint`: `booking` and `primeiro-uso`, which no stylesheet styles, are removed from their elements, and `month__empty` is on the test-hook list with its reason
15. The Stylelint run SHALL pass over `siso.css` and count the theme's variables as known custom properties

### S3: the choice is written down, and the rest of the migration is ticketed (P1)

16. An ADR `docs/adr/0025-tailwind-with-a-siso-only-theme.md` SHALL record Tailwind against CSS Modules, the spike, the theme's naming and values, no Preflight until the last stylesheet is converted, and the lint coverage, and the ADR index SHALL list it
17. `docs/conventions/layout-and-style.md` SHALL gain a Styling section: utilities on the element, values only from the theme, phone first with `md:` beside the phone class, no class names built from pieces, class strings only in `className`, a `*Class` variable or `cx()` (the places lint reads), a third repeat becomes a component, and new UI never adds a stylesheet
18. `docs/design/README.md` SHALL say how a drawing's px values map to theme classes (15 px text → `text-15`, a 22 px radius → `rounded-22`, 18 px padding → `p-4.5`), and that `src/client/siso.css` is the list of Siso's values
19. WHEN the ADR is written THEN the follow-up tickets SHALL be drafted per Q6 (9 stylesheet tickets, Preflight on, colours in TSX) plus the Claude Design `ui` ticket of Q5, listed to the user, and only the ones they pick opened in FRY with label `gardening`, after a `list_issues` search for each

## Out of scope

| Excluded | Why |
| --- | --- |
| Siso's tokens in Claude Design | Q5: "Drop it from this ticket" - its own `ui` follow-up ticket (criterion 19) |
| Converting any stylesheet other than `toast.css` | The ticket: one stylesheet per PR, as follow-up tickets |
| Turning Preflight on | Only once no legacy stylesheet remains: the last follow-up ticket |
| Moving e2e locators from CSS classes to roles | Each stylesheet's ticket moves the locators its conversion breaks |
| `use-is-desktop.ts` reading 768 px from the theme | It works, and it moves with the stylesheet ticket that needs it |
| Colours written in TSX (26 uppercase copies of tokens in inline styles and SVG) | Not classes, so the lint cannot see them. A follow-up ticket (Q6) |
| Shadows and indigo overlays with alpha (13 uses), other than the toast's shadow | They join the theme with their stylesheet's ticket, where a screenshot proves them |
| Class strings held anywhere else (a plain `let layer = 'booking__layer'` at `form-shell.tsx:198`, an object of tones) | The plugin reads only the places criterion 11 names. The convention (criterion 17) keeps class strings there; legacy indirections move with their stylesheet's ticket |
| Opacity, border width and other utilities that take any number (`opacity-37`, `border-3`) | Same as spacing: Siso has no scale for them yet. Bounded when it does |
| Class ordering, line wrapping and other stylistic rules of the plugin | Fairy lints errors only. Prettier owns formatting |
| Button, Card and Field components | Each one is made by the stylesheet ticket that first needs it |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Tailwind or CSS Modules | Tailwind v4 | The ticket's lean, and its condition (a spike showing lint failing CI) held on 2026-12-17 || y |
| Which values the theme holds | Every value in use today, except the 15.5 px font size, which its stylesheet's ticket snaps to a neighbour with an approved screenshot change. A smaller scale is designed later | Zero screenshot diffs for each conversion is only possible if today's values exist in the theme || y |
| Spacing | `--spacing: 4px` multiplier (Tailwind's default step), not limited to a scale | Agents already read `p-4` as 16 px. Any whole px is still reachable through quarter steps, so drawings convert without a diff. Spacing is not in the ticket's list of tokens || y |
| Concatenated class names | Rewrite the 9 legacy concatenations now (6 files) as maps of whole names, and run the rule on every client file | The break round (H4) showed any narrower coverage lets a new concatenation through silently, and `no-unknown-classes` skips a concatenated literal's edges || y |
| Follow-up tickets | Plus a `ui` ticket to add Siso's tokens to Claude Design (Q5). One `gardening` ticket per remaining stylesheet, ordered small to large: the 7 feature stylesheets, `common/` (`sheets.css`, `place.css`, `brand.css`) as one, and `styles.css` - 9 tickets. Each converts its stylesheet with zero screenshot diffs, moves the e2e locators it breaks to roles, and rewrites its concatenated names. Plus a last ticket: Preflight on, the legacy allow-list removed. Plus one for the colours written in TSX | The ticket asks for one stylesheet per PR || y |
| What must never happen | The six rows of `## Must never` | Drafted from the ticket's goal and the audit || y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 Tailwind or CSS Modules: "Tailwind v4 (Recommended)" - door 1, AD-045, criteria 1, 16
- Q2 which values the theme holds: "Today's values (Recommended)" - door 3, AD-045, Assumptions, criteria 3, 9
- Q3 spacing: "4px step, unbounded (Recommended)" - door 2, Assumptions, Out of scope (opacity, border width), criterion 9
- Q4 how far the concatenation rule reaches: "Everywhere, rewrite 9 now (Recommended)" - AD-046, Assumptions, criterion 12
- Q5 Siso in Claude Design: "Drop it from this ticket" - Out of scope, criteria 18, 19
- Q6 follow-up tickets: "9 + Preflight + TSX colours (Recommended)" - Assumptions, criterion 19
- Q7 what must never happen: "That list (Recommended)" - `## Must never`, criteria 2, 3, 7, 9 to 14, 19

## Differences from the source

None - the product matches the source: the toast's screenshot baselines are the binding source, and nothing in them changes.

## Sources

- [FRY-71](https://linear.app/obogoni/issue/FRY-71) - binding - the goal, options and Done when
- FRY-71 spike comment, 2026-12-17 - binding - the lint's behaviour, and the three decisions it leaves open (spacing, coverage, concatenations)
- [FRY-71: what Tailwind would change in Fairy](https://claude.ai/artifact/FHVWWs8aQeGGB4rmoWXnDe) - binding - the audit's figures, the converted toast and the front-end principles
- `tests/screens/__screens__/` baselines of the screens holding the 9 concatenations - binding - unchanged after their rewrite
- `tests/screens/__screens__/cancelada-screens-phone.png` and `cancelada-screens-desktop.png` (ADR 0024) - binding - how the toast looks, to the pixel
