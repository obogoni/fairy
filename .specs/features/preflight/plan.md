# Preflight on, the migration's scaffolding gone (FRY-87)

**Approved**: 2026-12-20 - user: "approved"
**Settled mid-build:** none
**Review:** sent at bf6a9f0
**Fix pass:** done - no changes needed (review: no findings; notes listed in the report). After the-judge, the user said "just fix it and then merge": the `::placeholder` reverts' comment no longer calls them WebKit-only (the-judge F1), and `::-webkit-search-decoration` is set back too (review note 1, criterion 17)
**Break the plan:** round 1 - critical: 0, high: 3 - H1 deleting `styles.css` breaks Stylelint (`stylelint.config.mjs:17` imports it) and `tests/repo/stylelint.test.ts:38-40`: both added to the path, criterion 16. H2 Preflight's WebKit-only rules (`-webkit-text-size-adjust`, `-webkit-tap-highlight-color`, `::-webkit-datetime-edit`, `::-webkit-date-and-time-value`, the Safari placeholder guard) change iPhone screens the Chromium-only pictures cannot see: asked as Q4, undone in the base layer (criteria 17, 18). H3 a module-level read of `--breakpoint-md` runs before `siso.css` under `pnpm dev` (`main.tsx:14` before `:23`), and a throw renders React Router's English error page when the CSS fails: the read moves into `getSnapshot`/`subscribe` (criterion 12), what a missing variable does asked as Q5: phone layout, and a repo test keeps the variable in `siso.css` (criteria 14, 19)

## Problem

The client's styling still carries the scaffolding of the move to Tailwind (ADR 0025, ADR 0026), though no legacy stylesheet with a class remains since FRY-85. `src/client/siso.css` leaves out Tailwind's Preflight, so every element starts from the browser's own defaults (margins, 8 px `body` margin undone by hand, content-box sizing, button chrome), and each new element must undo them itself. `src/client/styles.css` (35 lines) holds `:root` aliases (`--indigo`, `--lilac`, …) that nothing but itself reads, and element rules (`body`, `a`, `a:hover`, `p`) loaded through `src/client/legacy.css` into a `legacy` layer that exists for nothing else. `siso-lint.mjs` still builds an allow-list of legacy classes, read from the stylesheets, plus a legacy-variant rule and an empty `TEST_HOOKS` list, all tested against a fixture stylesheet because the repo holds none. The 768 px phone/desktop split is written twice: `--breakpoint-md: 768px` in `siso.css` and `(min-width: 768px)` in `src/client/common/use-is-desktop.ts:4`, so changing one leaves the layout and the hook disagreeing. Evidence: the ticket, and the files named.

A spike (2026-12-20, this branch, reverted) turned Preflight on alone: all 95 screen pictures differed. With `html { line-height: normal }` restored, 54 still differed, from Preflight's per-element resets.

When this ships, the dentist sees every screen exactly as before, phone and desktop. For whoever builds the next screen, elements start from Preflight's reset with Siso's page defaults, there is one stylesheet (`siso.css`), lint knows no class outside Siso's theme, and the 768 px split lives only in the theme.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| Any screen changes, phone or desktop | Every baseline passes with zero differing pixels; no picture is retaken | 5 |
| The phone/desktop switch moves off 768 px, or picks the wrong layout on first paint | The hook reads `--breakpoint-md` from `:root` when it subscribes or reads, never at module load; an e2e test checks the layout at 767 and 768 px wide; a repo test fails if `siso.css` stops declaring the variable | 12, 13, 19 |
| The dentist sees an error page in place of the agenda because the breakpoint cannot be read | A missing variable makes the hook answer phone layout, never throw | 14 |
| An iPhone screen changes through a WebKit-only Preflight rule the Chromium pictures cannot see | The base layer sets each such property back to the browser's own value with `revert`; a repo test names each one | 17, 18 |
| A link loses its colour, its underline or its índigo hover | Base rules for `a` and `a:hover` in `siso.css`; an e2e test reads a link's colour and decoration, then under the pointer | 3 |
| Lint stops failing on a class outside Siso once the allow-list is gone | `tests/repo/siso-lint.test.ts` keeps proving an unknown class fails, including a former legacy class name | 9 |
| An e2e test or an aria baseline changes | `pnpm e2e` passes and no `*.yml` under `tests/screens/__screens__/` changes in the diff | 6 |

## External behavior

No third party is touched; the rows are the browsers' own behaviour the plan relies on.

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| Preflight sets WebKit-only rules (`-webkit-text-size-adjust: 100%` and `-webkit-tap-highlight-color: transparent` on `html`; `::-webkit-date-and-time-value`, `::-webkit-datetime-edit` and its fields; a Safari-only `::placeholder` colour under `@supports`) that Chromium-only pictures cannot show | doc | `node_modules/tailwindcss/preflight.css` (4.3.5), read 2026-12-20; `playwright.config.ts:32` "Both are Chromium" |
| `revert` on a property rolls it back to the user-agent's value, whatever an earlier author layer set | doc | https://developer.mozilla.org/en-US/docs/Web/CSS/revert |
| In the built app the CSS is a `<link>` ahead of the module script, so `:root` holds the theme before the app renders; under `pnpm dev` the CSS is injected when `siso.css`'s module runs, after `main.tsx` line 14's imports | test | the break round read `dist/client/index.html` and `main.tsx:14`, `:23` (2026-12-20); criterion 13 runs against the built app |

## Shape

This reuses Siso's theme in `src/client/siso.css`, Tailwind's own `preflight.css`, and the existing screen suite (`pnpm screens`) as the proof that nothing moved. The rules that change an outcome are the phone/desktop split in `useIsDesktop` (read by `agenda-page.tsx`) and the lint's class rules; the first is covered by e2e at both sides of 768 px, the second by `tests/repo/siso-lint.test.ts`.

1. `src/client/siso.css` (exists) - imports `tailwindcss/preflight.css` into the `base` layer; the layer order drops `legacy` (`theme, base, components, utilities`). Its own `@layer base` holds Siso's page defaults, which Preflight would otherwise change: `html` line height `normal`, Nunito, índigo text on lavender, and links in `link` colour, underlined, índigo under the pointer. Its header comment loses "No Preflight while legacy stylesheets remain"
2. `src/client/styles.css`, `src/client/legacy.css` (exist) - deleted. `p { margin: 0 }` and `body { margin: 0 }` are Preflight's own; the `:root` aliases go, as nothing reads them. `main.tsx` imports `./siso.css` alone
3. the client TSX files (exist) - each element Preflight still changes (the spike's 54 pictures: box sizing, buttons, inputs, lists, headings, SVG display) gets the theme utilities that put it back, on the element, or in the shared component of `common/ui.tsx` (exists) it already uses
4. `use-is-desktop.ts` (exists) - builds its media query from `--breakpoint-md`, read from the document root inside `getSnapshot` and `subscribe`, never when the module loads, since under `pnpm dev` `main.tsx` imports the agenda (line 14) before `siso.css` (line 23) (door 1). The theme is `static`, so the variable is on `:root` whether or not a class uses it
5. `siso-lint.mjs` (exists), with `siso-lint.d.mts` - `legacyClasses`, `TEST_HOOKS`, `LEGACY_VARIANT` and the allow-list's `ignore` and restriction go; `no-unknown-classes` checks every class against the theme alone
6. `tests/repo/legacy-layer.test.ts`, `tests/repo/siso-lint.test.ts`, `stylelint.config.mjs`, `tests/repo/stylelint.test.ts` (exist) - the legacy-layer test becomes a test that `siso.css` is the only stylesheet and only `main.tsx` imports it; the lint tests lose the legacy fixture and its cases, and keep every other claim; Stylelint's `importFrom` lists `siso.css` alone, and its test's known-token case uses a theme variable (`var(--color-indigo)`) in place of the alias
7. docs (exist) - `docs/conventions/layout-and-style.md` (Styling), ADR 0025 and ADR 0026 statuses, `.specs/STATE.md` (AD-045's Preflight clause and AD-048 superseded by AD-061; AD-062 for door 1)
8. out: the same screens, pixel for pixel; one stylesheet; the split in one place

```mermaid
flowchart LR
    A["1. siso.css: Preflight + base (exists)"] --> C["3. TSX utilities, common/ui.tsx (exists)"]
    B["2. styles.css, legacy.css (exists) deleted"] --> A
    A --> D["4. use-is-desktop.ts reads --breakpoint-md (exists, door 1)"]
    E["5. siso-lint.mjs, stylelint.config.mjs (exists)"] --> F["6. repo tests (exists)"]
    C --> H["8. out: same screens"]
    D --> H
    F --> H
    G["7. docs, STATE.md (exists)"] --> H
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate |
| readers | every screen: each picture in `tests/screens/__screens__/` must stay identical. The launch screen in `src/client/index.html` uses inline styles, which beat any layer, and is replaced by the app once it renders |
| styles (AD-061) | AD-061: three elements whose padding or border sat outside their size carry `box-content`, found by the pictures and a grep for a size beside padding or a border: the change rows' links (`changeClass.link` in `features/agenda/parts.tsx`, the buttons keep `changeClass.plain`, Chromium sizes a button border-box already), the pasted message (`features/agenda/assistant.tsx`), and the desktop month's grid (`features/agenda/desktop-month.tsx`, whose 640 px basis decides where the row wraps) |
| shared code | `useIsDesktop` - callers (`grep -rn useIsDesktop src`): `features/agenda/agenda-page.tsx:36`, `:91`; its return is unchanged, criterion 12. `sisoTailwind`, `legacyClasses`, `TEST_HOOKS`, `LEGACY_VARIANT` in `siso-lint.mjs` - callers: `eslint.config.mjs:6` (`sisoTailwind`, criteria 8-10), `tests/repo/siso-lint.test.ts` (criterion 10), `siso-lint.d.mts` (types, criterion 10). The `:root` aliases (`--indigo` …) - readers (`grep -rn "var(--indigo"` and the others over `src/client`): only `styles.css` itself; `stylelint.config.mjs:17` lists `styles.css` in `importFrom`, and `tests/repo/stylelint.test.ts:38-40` asserts `var(--indigo)` is known (criterion 16). The `legacy` layer - read by `legacy-layer.test.ts` (criterion 7) |

Data: none - styling only.

States: none - each screen's states are unchanged and pictured.

## Surface

None - nothing consumed outside.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Client code reads a theme value from its CSS variable on `:root`, so a value lives only in `siso.css` | inside `getSnapshot`/`subscribe`: `getComputedStyle(document.documentElement).getPropertyValue('--breakpoint-md').trim()` → `(min-width: 768px)`; empty → not desktop. `tests/repo/` asserts `siso.css` declares `--breakpoint-md` in `@theme static` | A TS constant kept equal by a repo test: two places, the ticket asks for one. Importing `siso.css?raw` and parsing it: ships the theme's text in the JS bundle |

- Nothing else in this change is hard to reverse

## Criteria

### S1: Preflight on, the screens unchanged (P1)

Preflight resets every element, Siso's page defaults sit above it, and no screen moves.

**Acceptance Criteria**

1. The system SHALL import Tailwind's `preflight.css` into the `base` layer of `siso.css`, with the layer order `theme, base, components, utilities`
2. WHEN the app loads THEN the page SHALL have line height `normal`, Nunito, índigo text (`rgb(42, 30, 92)`) on lavender (`rgb(247, 244, 255)`), and a `body` margin of 0, set in `siso.css`'s base layer or by Preflight
3. WHEN a link such as "Cancelados" shows THEN it SHALL be `link` blue (`rgb(75, 54, 184)`) and underlined, and WHEN the pointer is over it THEN it SHALL be índigo, as today; a link with a colour utility keeps that colour
4. The system SHALL have `src/client/styles.css` and `src/client/legacy.css` deleted, and `main.tsx` SHALL import `./siso.css` and no other stylesheet
5. WHEN `pnpm screens` runs THEN every baseline SHALL pass with zero differing pixels on phone and desktop, with no PNG under `tests/screens/__screens__/` changed in the diff
6. WHEN `pnpm e2e` runs THEN every test SHALL pass, with no aria baseline (the YAML files under `tests/screens/__screens__/`) changed and no assertion weakened
7. The repo test that replaces `legacy-layer.test.ts` SHALL fail IF a second stylesheet appears under `src/client/`, IF a component imports a stylesheet, or IF `siso.css` stops importing Preflight into `base`
17. `siso.css`'s base layer SHALL set back, with `revert`, every property Preflight sets only for WebKit: `-webkit-text-size-adjust` and `-webkit-tap-highlight-color` on `html`, the `::-webkit-date-and-time-value` and `::-webkit-datetime-edit*` rules, and the Safari `::placeholder` colour where no utility sets one, so an iPhone draws as today
18. IF one of those reverts is removed THEN a repo test that lists each property and pseudo-element SHALL fail

### S2: Lint knows only Siso (P1)

**Acceptance Criteria**

8. The system SHALL have no legacy allow-list in `siso-lint.mjs`: `legacyClasses`, `TEST_HOOKS` and `LEGACY_VARIANT` gone, and `no-unknown-classes` given no `ignore`
9. IF a client TSX file uses a class the theme does not make THEN `pnpm lint` SHALL fail with `no-unknown-classes`
   - `agenda__head` (a former legacy class) → fails; `md:row` → fails; `text-15 md:text-16` → passes
10. WHEN `pnpm test` runs THEN `tests/repo/siso-lint.test.ts` SHALL pass with the legacy fixture and its cases removed and every other case unchanged in what it asserts
11. The Styling section of `docs/conventions/layout-and-style.md` SHALL describe one stylesheet with Preflight in its base layer, with no legacy layer, legacy stylesheet or legacy `a:hover` left in it; ADR 0025 and ADR 0026 SHALL say FRY-87 closed the migration; `.specs/STATE.md` SHALL hold AD-061 superseding AD-048 and AD-045's Preflight clause
16. WHEN `pnpm lint` runs with `styles.css` gone THEN Stylelint SHALL run on `siso.css` with the theme as its only known variables, fail on an undefined variable, and pass on `var(--color-indigo)`; `tests/repo/stylelint.test.ts` SHALL prove both

### S3: The 768 px split lives only in the theme (P1)

**Acceptance Criteria**

12. The system SHALL build `useIsDesktop`'s media query from `--breakpoint-md` read on `:root` when the hook subscribes or reads, never when its module loads, with no `768` left in `use-is-desktop.ts`, and `.specs/STATE.md` SHALL hold AD-062 for the pattern (door 1)
13. WHILE the window is 767 px wide THEN the agenda SHALL show the phone layout, and WHILE it is 768 px wide THEN the desktop layout, both on first paint
    - 767 → phone (tabs at the foot, no desktop bar); 768 → desktop bar with "Agendar"
14. IF `--breakpoint-md` is missing from `:root` THEN `useIsDesktop` SHALL return `false` (phone layout) and SHALL NOT throw
    - stylesheet not loaded → phone layout, agenda renders; variable `768px` at 1440 px wide → desktop
15. WHEN the window crosses 768 px while the agenda shows THEN the layout SHALL switch, as today
19. IF `siso.css` stops declaring `--breakpoint-md` inside `@theme static` THEN a repo test SHALL fail

## Out of scope

| Excluded | Why |
| --- | --- |
| The 26 hex colours written in TSX | FRY-88 |
| Replacing `index.html`'s inline launch styles with theme values | The launch screen paints before any stylesheet loads; inline is why it shows at once |
| Using Preflight's reset to remove now-redundant utilities (`m-0` on `hiddenClass`, explicit margins) | Not asked; each is harmless and its own cleanup |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| How the screens come out under Preflight | Zero differing pixels: page-wide defaults in `siso.css`'s base layer, each other difference fixed with utilities on its element | Asked Q1; user chose "Zero pixels (Recommended)" | y |
| Where `useIsDesktop` reads 768 px | The `--breakpoint-md` CSS variable on `:root` | Asked Q2; user chose "Read the CSS variable (Recommended)" | y |
| Preflight's WebKit-only rules | Undone in the base layer, so an iPhone is unchanged | Asked Q4; user chose "Undo them all (Recommended)" | y |
| A missing `--breakpoint-md` | Phone layout, and a repo test keeps the variable declared | Asked Q5; user chose "Phone layout + repo test (Recommended)" | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 How the screens come out once Preflight is on: "Zero pixels (Recommended)" - criteria 2, 3, 5 / Assumptions
- Q2 How `useIsDesktop` gets 768 px from the theme: "Read the CSS variable (Recommended)" - criteria 12-14 / door 1 / AD-062 / Assumptions
- Q3 What must never happen: "That list (Recommended)" - `## Must never`, criteria 3, 5, 6, 9, 13, 14
- Q4 How to treat Preflight's WebKit-only rules the Chromium pictures cannot see: "Undo them all (Recommended)" - criteria 17, 18 / `## Must never` / Assumptions
- Q5 What `useIsDesktop` does when `--breakpoint-md` cannot be read: "Phone layout + repo test (Recommended)" - criteria 14, 19 / door 1 / `## Must never` / Assumptions

## Differences from the source

None - the product matches the source

## Sources

- FRY-87 - binding - the done-when lines: Preflight in `siso.css`, element rules kept, dropped or moved to base, the aliases and allow-list gone, `styles.css` deleted or base only, `use-is-desktop.ts` reading 768 px from the theme, `pnpm screens` with zero differing pixels
- Every baseline in `tests/screens/__screens__/` - binding - the screens as they look today, kept pixel for pixel
