# 0026. Legacy stylesheets in a layer below utilities

- **Status:** Accepted; retired by [FRY-87](https://linear.app/obogoni/issue/FRY-87): no legacy stylesheet remains, and the `legacy` layer and `legacy.css` are gone (AD-061)
- **Date:** 2026-12-17
- **Decided by:** the FRY-79 build, under the run obogoni pre-approved for FRY-78 to FRY-86, in `.specs/features/month-tailwind/plan.md` (AD-048, AD-049)
- **Builds on:** [ADR 0025](0025-tailwind-with-a-siso-only-theme.md), which it amends

## Context

ADR 0025 kept the legacy stylesheets outside any cascade layer and had each converted element drop its legacy class. It rejected layering the legacy CSS because wrapping the files would rewrite 3,500 lines for nothing a converted element needed.

Converting `month.css` (FRY-79) showed that a converted element does need it. Unlayered CSS beats every layer, whatever the specificity (CSS Cascade 5). So:

- `a { color }` and `a:hover` in `styles.css` beat a colour utility on every link. The month's days and rows are links, so `text-indigo` on them lost.
- `month.css` overrides shared classes (`.row.month__row`, `.back.month__back`, `.switch.switch--three`, `.agenda__head:has(.month__back)`). Utilities beside `row` or `back` lost to those classes' own rules. Dropping the class would mean copying `.row` into every element that uses it.

## Decision

- The stylesheets not converted yet load only through `src/client/legacy.css`. It holds one `@import '<file>' layer(legacy);` per stylesheet, in the order the bundle held them, so their cascade among themselves is unchanged. No component imports a stylesheet.
- `siso.css` orders the layers `theme, base, legacy, components, utilities`. A utility on an element beats any legacy rule on it, so a converted element can keep a shared legacy class and override it with utilities beside it.
- A converted stylesheet is deleted and its line removed from `legacy.css`. `tests/repo/legacy-layer.test.ts` fails on a stylesheet missing from `legacy.css`, imported twice, imported unlayered, or imported by a component.
- Today's 2.5 px outline joins the theme as `--outline-width-2\.5`, named by its value like the 1.5 px border (AD-047, AD-049).

This amends ADR 0025's "Legacy stylesheets stay outside any layer and keep their order. A converted element drops its legacy class" and its rejected alternative "Wrapping the legacy CSS in a layer".

## Alternatives considered

- **Wrapping each stylesheet in `@layer legacy { }`.** Prettier reindents about 3,000 lines, and every later conversion diffs against the reindented files.
- **Layering only `a` and `a:hover`.** `a:hover` now beats class rules that set a link's colour without a `:hover` of their own (`.switch__option`), so those links would change colour on hover.
- **Dropping the legacy class from a converted element and copying its rules into utilities.** It still loses to `a { color }`, and it duplicates `.row` and `.back` until their stylesheets convert.

## Evidence (2026-12-17)

| What | Result |
| --- | --- |
| The built bundle before and after, split into top-level rules | The same 441 legacy and font rules in the same order, all legacy ones inside `@layer legacy`; the theme and utilities identical. Layer order: `properties, theme, base, legacy, components, utilities` |
| Every class string in `src/client/**/*.tsx` | No element mixed a legacy class with a utility before this change, so layering could change no element |
| `pnpm screens` after layering, and after converting `month.css` | Every baseline passes with 0 differing pixels, phone and desktop |

## Consequences

- Each remaining conversion can keep a shared class and override it, instead of waiting for that class's stylesheet.
- Load order is now explicit in `legacy.css`, not implied by import order across components. A new stylesheet must be added there, which the repo test enforces, and new UI still adds none.
- `index.html`'s inline `body` style, unlayered, now beats `styles.css`'s `body` rule. Their values are the same.
- Preflight, when it turns on (FRY-87), goes in the `base` layer, below `legacy`, so it cannot restyle a legacy element either.
