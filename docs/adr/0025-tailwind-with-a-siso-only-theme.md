# 0025. Tailwind with a Siso-only theme, enforced by lint

- **Status:** Accepted; amended by [0026](0026-legacy-stylesheets-in-a-layer-below-utilities.md) (legacy stylesheets load into a layer below utilities); the migration it planned closed in [FRY-87](https://linear.app/obogoni/issue/FRY-87): Preflight is on and the allow-list is gone (AD-061)
- **Date:** 2026-12-17
- **Decided by:** obogoni, in [FRY-71](https://linear.app/obogoni/issue/FRY-71) and its plan, `.specs/features/styling/plan.md` (AD-045, AD-046)
- **Builds on:** [ADR 0001](0001-react-spa-with-json-api.md), [ADR 0017](0017-client-slices-apart-and-zod-mini.md), [ADR 0024](0024-screenshot-tests-in-the-playwright-docker-browser.md)

## Context

Agents write most of Fairy's UI, and a styling mistake reaches `main` unless a person spots it in review. In December 2026 the client had 3,506 lines of CSS in 12 global stylesheets. Every class was visible everywhere, and 14 class names were defined in more than one file, so features restyled each other depending on load order. Siso was only partly tokenised: 8 colour tokens, while 115 raw colours in 16 values, 16 font sizes and 21 radii were typed by hand. Nothing linked a class name in TSX to a rule in CSS, so a misspelled class failed silently. FRY-72 added Stylelint for undefined custom properties. The FRY-71 audit (2026-12-17, attached to the ticket) gives the figures.

The goal is a check that fails CI, naming a file and line an agent can act on, for each value or class outside Siso.

## Decision

- **Tailwind CSS v4** (`tailwindcss` and `@tailwindcss/vite`) styles the client. New UI uses utilities on the element and adds no stylesheet.
- **A theme with only Siso's values**, in `src/client/siso.css`. `--*: initial` removes Tailwind's own palette and scales, so a class outside Siso generates nothing and is unknown to lint. The theme is `static`: every value is on `:root`, where the legacy stylesheets' tokens (`--indigo` in `styles.css`) are aliases of it.
- **Names**:
  - Colours are named (`--color-indigo`, `--color-sun`).
  - Font sizes, radii and line heights are named by their value (`--text-15`, `--radius-22`, `--leading-135`), so a drawing's px maps straight to a class: `text-15`, `rounded-22`.
  - Weights are `regular`, `semibold` and `bold`. Fonts are `title` (Fredoka) and `body` (Nunito).
  - The breakpoint is `--breakpoint-md: 768px`, Tailwind's own name and value.
  - Shadows are named by role (`--shadow-toast`).
- **Values**: until Siso's scale is designed, the theme holds the values in use today and nothing else, except the 15.5 px font size, which its stylesheet's ticket snaps with an approved screenshot change. A value joins the theme only from existing CSS, so each conversion keeps zero screenshot diffs ([ADR 0024](0024-screenshot-tests-in-the-playwright-docker-browser.md)).
- **Spacing** uses `--spacing: 4px`, Tailwind's default step: `p-4` is 16 px, as agents expect, and quarter steps reach any whole px (`p-3.75` is 15 px). It is not held to a scale, nor are opacity and border width, until Siso has one.
- **No Preflight** while a legacy stylesheet remains: `siso.css` imports only `tailwindcss/theme.css` and `tailwindcss/utilities.css` into their layers. Legacy stylesheets stay outside any layer and keep their order. A converted element drops its legacy class, so legacy rules do not reach it.
- **Lint**: `eslint-plugin-better-tailwindcss`, configured in `siso-lint.mjs`, runs on every `src/client/**/*.tsx` in `pnpm lint`. It fails on:
  - a class the theme does not generate, unless a remaining stylesheet defines it. That allow-list is read from the stylesheets' selectors at lint time, by whole name, so it shrinks as stylesheets convert, and `error` allows `error` but not `text-error`;
  - an arbitrary value, property, variant or variable, and `!important` (any class holding `[`, `(` or `!`);
  - a `/` modifier other than a fraction on a position or size utility (`left-1/2`);
  - a `leading-*` the theme does not name;
  - a class name built from pieces.

  Lint reads class strings in `className`, `cx()`, and variables named `className`, `classes` or ending in `Class`. `tests/repo/siso-lint.test.ts` proves each rule fails.

## Alternatives considered

- **CSS Modules with generated types** (`vite-css-modules`) and Stylelint `declaration-strict-value`. Keeps plain CSS and scopes each name to its file, but needs three tools and hand-written allow-lists to catch what one ESLint plugin catches. A misspelled `styles.txet` is only caught with the type plugin.
- **Tailwind's own names** (`text-sm`, `rounded-lg`) mapped to Siso's values. Siso's 15 px, 13 px and 22 px are not Tailwind steps, so a familiar name would mean an unfamiliar value.
- **A smaller scale now**, snapping today's values. Every conversion would change screens and need its pictures approved, so "zero screenshot diffs" could no longer prove a conversion.
- **The lint only on converted files**, a list that grows (the spike's suggestion). A typo or a new concatenation in an unconverted file would pass until that file converts.
- **Wrapping the legacy CSS in a layer.** Rewrites 3,500 lines for nothing a converted element needs.

## Evidence (2026-12-17)

| What | Result |
| --- | --- |
| Spike on branch `spike/fry-71-tailwind-lint` (FRY-71 comment) | Default palette, default scale, arbitrary values, typos and concatenations each fail `pnpm lint` |
| The legacy allow-list over the whole client | 373 classes read from 11 stylesheets; the lint found the 2 classes no stylesheet styles (`booking`, `primeiro-uso`), now removed, and 9 concatenations, now maps of whole names |
| Break round on the plan | Five ways past the spike's rules (`[color:#d33]`, `bg-indigo/37`, `leading-7`, class strings in variables, concatenations outside the covered files), each now a failing case in `tests/repo/siso-lint.test.ts` |
| The cancel toast converted, and the 9 rewrites | `pnpm screens`: every baseline passes with 0 differing pixels, phone and desktop, including two new pictures of the toast's failed and refused states taken from the old CSS |
| Lint time | About 7 s for the client's TSX with type-aware rules |

## Consequences

- **Browsers**: Tailwind v4 needs Chrome 111, Safari 16.4 and Firefox 128. The build already targeted Chrome 111 and Safari 16.4 (Vite's default), so only Firefox's floor rises, from 114 to 128.
- **Bundle**: the theme adds 1.4 KB and the toast's utilities 2 KB to the 71 KB stylesheet, before gzip. Utilities are only generated for classes in use.
- **Two systems for a while**: each remaining stylesheet converts in its own ticket, with zero screenshot diffs, moving the e2e locators it breaks to roles. Preflight turns on, and the allow-list goes, in the last one.
- **Long class strings**: a class string copied a third time becomes a component, as the toast did.
- **Siso in Claude Design** does not have the scale yet; a `ui` ticket adds it. Until then `siso.css` is the list of Siso's values.
