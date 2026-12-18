verified_sha: 4b3205427c6a6c6b494d13862c498b67cf4f3297

# Review: the phone's Mês on Siso's Tailwind theme (FRY-79)

**Verdict: passes.** What was built does what FRY-79 and the plan ask. `month.css` is gone. Every element it styled now uses theme utilities. Its rules on `row`, `back`, `switch` and `agenda__head` are now utilities on those elements. Every screenshot baseline passes with zero differing pixels on phone and desktop, and no baseline changed. The legacy rules are the same and in the same order, now inside `@layer legacy`. No `.month__`, `.dmonth__` or `.legend` locator remains in `tests/`, and lint passes with `TEST_HOOKS` empty. No probe confirmed a problem.

## How it was checked

- **Request and plan.** I read the request's four done-when lines and every criterion (1-20) against the diff `637d44b..4b32054`. Nothing is uncommitted. `## Answers` is "none", so there are no quoted replies to check.
- **Repo commands.** `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (276 passed) and `vitest run tests/repo` (132 passed, including `legacy-layer.test.ts` and the new `siso-lint` cases for `month__day`, `legend`, `switch--three` and `month__empty`) all pass.
- **Screenshots.** `pnpm build && pnpm screens`: 83 passed, 2 skipped (`Mês: a day` is `phoneOnly`, so there is no desktop shot), with `maxDiffPixels: 0`. `git diff --stat 637d44b..HEAD -- tests/screens` is empty, so no baseline changed.
- **e2e.** `pnpm e2e tests/e2e/agenda-mes.spec.ts tests/e2e/agenda-mes-desktop.spec.ts`: 21 passed, including the new hover test (criterion 12). The full `pnpm e2e --project phone --project desktop`: 319 passed and 1 failed. The failure is an assistant timer test that passes when run alone (see Notes).
- **Bundle comparison (criterion 3).** I extracted `git archive 637d44b` into the scratch directory `/tmp/fry79-review/base` (with a symlink to the worktree's `node_modules`) and built it with `vite build`. A postcss script, `/tmp/fry79-review/scripts/cmp.cjs`, flattened both bundles into top-level rules by layer:
  - All 392 legacy rules in the new bundle appear in the old bundle's unlayered rules, in the same order.
  - The new bundle has no legacy rule the old one lacked.
  - The old unlayered rules missing from `@layer legacy` are exactly the 26 rules of `month.css` and `.dmonth__foot .legend`. The rest are the `@font-face` rules (still unlayered from `main.tsx`), `@property` and the layer statement.
  - The theme is identical. The utilities layer only gains the 31 utilities the month now uses, among them `.outline-2\.5{outline-width:2.5px;outline-style:solid}`.
- **Dev server.** I ran `vite` alone on 5181 (no API, no data touched). `/legacy.css` is served as 9 `@layer legacy` blocks, and `/siso.css` declares `@layer theme, base, legacy, components, utilities` first.
- **Captured states.** The screens suite reached them on its own e2e database, seeded by `month.spec.ts`: December 2026, today Monday 14, 7 appointments on Friday 18, Wednesday 23 free. Neither the dev database nor any stubbed response was used.
- **Cascade reading.** I read the cascade where layering could change behaviour:
  - `a`/`a:hover` in `styles.css` now lose to `text-indigo`/`text-muted`/`text-white`/`no-underline`, as intended.
  - The client CSS has no `:focus`/`:focus-visible` rule on links, so the browser's focus ring stays below today's outline, as before.
  - No legacy stylesheet uses `!important`, so the layer's reversal of important declarations changes nothing.
  - Old `.month__row` beat `.row--ended`'s colour only on children, as now.

## Inventory

Each row was checked against the running build by the zero-pixel comparison at 4b32054: 390x844 for phone and 1440x900 for desktop, both at scale 2, in the Playwright Docker browser. The utilities behind each row were also read against the deleted `month.css` rule.

### mes-screens-phone.png (390x844)

| Thing drawn | Result | Running screen |
| --- | --- | --- |
| Header: tooth mark, "siso", settings button | same | identical pixels |
| "2026" line over "Dezembro" title, head items centred | same | `agenda__head` without `items-end` (line is text) |
| ‹ › month arrows, white circles | same | identical |
| View switch: three equal columns, "Mês" selected white | same | `switch grid-cols-3` beats `.switch`'s 2 columns |
| Month card: white, 20 px radius, 12/10 px padding, 6 px gap | same | `rounded-20 bg-white px-2.5 py-3 gap-1.5` |
| Weekday heads Seg-Dom, 12 px bold muted, centred, 4 px gaps | same | `grid-cols-7 gap-1 text-12 font-bold text-muted text-center` |
| Blank cell before Tue 1 | same | classless `span` |
| Free days: 1.5 px dashed border, muted text | same | `border-1.5 border-dashed border-border text-muted` |
| Light days (8, 9, 29): mist fill, indigo text | same | `bg-mist text-indigo` |
| Busy day (1): lilac-light fill | same | `bg-lilac-light text-indigo` |
| Full days (14, 18): link-blue fill, white text | same | `bg-link text-white` |
| Today (14): 2.5 px sun outline 1 px off | same | `outline-2.5 outline-sun outline-offset-1` |
| Day: 52 px height, 14 px radius, 7 px vertical padding, date top and count bottom | same | `h-13 rounded-14 py-1.75 flex-col justify-between` |
| Date 15/18 bold; count 11/12 bold at 0.85 opacity | same | `text-15 leading-18px font-bold`; `text-11 leading-12px font-bold opacity-85` |
| No underline on day links | same | `no-underline` |
| Legend: swatches 16 px, 5 px radius, 6 px to text, 10 px between items, 4 px side padding, 13 px muted | same | `legendClass.phone`, `size-4 rounded-5`, `gap-1.5` |
| Help line, 13 px muted, 4 px side padding, wraps on 2 lines | same | `m-0 px-1 text-13 text-muted` |
| Assistant bar and + button at the foot | same | identical |
| What fits in the window: whole month, legend, help, bar | same | identical |

### mes-dia-screens-phone.png (390x844)

| Thing drawn | Result | Running screen |
| --- | --- | --- |
| Header | same | identical |
| "‹ Dezembro": 15 px link, 18 px chevron, 2 px gap, -4 px left margin, 28 px min height | same | `back -ml-1 inline-flex min-h-7 gap-0.5 text-15`, chevron `size-4.5` |
| "Sexta, 18" title; arrows aligned to the head's foot | same | `agenda__head items-end` (way back) |
| Switch, "Mês" selected | same | identical |
| "7 CONSULTAS" kicker | same | unchanged |
| Seven rows: white, 20 px radius, 60 px min height, 10/16 px padding | same | `row min-h-15 px-4 py-2.5` |
| Row time 16 px bold indigo; name bold indigo; place dot and muted place | same | `text-indigo`; children unchanged |
| No underline on rows | same | `no-underline` |
| Row gaps | same | identical |
| What fits: all seven rows above the assistant bar | same | identical |

### mes-dia-livre-screens-phone.png (390x844)

| Thing drawn | Result | Running screen |
| --- | --- | --- |
| Header, "‹ Dezembro" way back, "Quarta, 23", arrows at the foot | same | as above |
| Switch | same | identical |
| "Dia livre" card: tooth on sun circle, title, text, "+ Agendar consulta" | same | unchanged code, identical pixels |
| "Próxima: ter 29, 08:00 · Ana Souza" line | same | identical |
| Assistant bar | same | identical |
| What fits | same | identical |

### mes-screens-desktop.png (1440x900)

| Thing drawn | Result | Running screen |
| --- | --- | --- |
| Top bar: siso, Semana/Mês switch, ‹ Dezembro 2026 ›, Cancelados, + Agendar, settings | same | identical (all legacy, now layered) |
| Assistant input row | same | identical |
| Left panel: "Dia escolhido", "Sexta, 18 de dezembro", "7 CONSULTAS", seven rows | same | identical |
| Grid heads and days with "livre" / "n consultas", shades, today's yellow and chosen's indigo outline | same | `dmonth__` unchanged |
| Legend under the grid: 16 px between items, no padding | same | `MonthLegend wide` (`gap-4 p-0`) |
| Legend swatches: dashed, mist, lilac-light, link | same | shared swatch utilities |
| "Clique num dia para ver as consultas ao lado." beside the legend | same | identical |
| What fits | same | identical |

### mes-dia-livre-screens-desktop.png (1440x900)

| Thing drawn | Result | Running screen |
| --- | --- | --- |
| Top bar, assistant row | same | identical |
| Left panel: "Dia escolhido", "Quarta, 23 de dezembro", "SEM CONSULTAS", dashed "Dia livre" box with "Agendar consulta" | same | identical |
| Grid with day 23 outlined indigo as chosen, 14 yellow as today | same | identical |
| Legend 16 px spacing and help line | same | `MonthLegend wide` |
| What fits | same | identical |

## Findings

None. No probe confirmed a problem, and no inventory row differs.

## Notes

- Flaky test, not caused by this change: `tests/e2e/assistant-turns.spec.ts:274` ("no answer in 35 seconds") failed once on phone in the full run. It passed alone (1.5 s). It is an assistant timer test that this change does not touch.
- `isWayBack` in `phone-shell.tsx` treats any non-string, non-null `line` as a way back. That includes a number or boolean, so `false` would align the head to the bottom. Today only `DayShell` passes an element, and every other caller passes a string or `undefined`.
- Criterion 11: no whole class string is written three times. The fragment `text-13 text-muted` does appear in three different strings (both legend variants and the help line). The row's string is written twice, in the `row--ended` ternary.
- AD-048 and ADR 0026 cite "441 rules". My split counts 392 legacy rules plus 21 unlayered `@font-face` rules kept. The order and content match either way.
- The desktop's kicker and count-line checks now assert `getByText(..., { exact: true })` visible inside "Dia escolhido", rather than the element's text. Same values, as criterion 16 asks.
- `monthShape` checks "nothing blank before the 1st" in February 2027 through `firstUnder: 'Seg'`, not through a blank count.
- Scratch files are in `/tmp/fry79-review/`: the base extract and build, `cmp.cjs`, and the vite log. Nothing in the repository was changed except this file.
