verified_sha: 960eea2239f293dd82ae502eb18e1be01f0d801f

# Review: the desktop's Mês on Siso's Tailwind theme (FRY-82)

**Verdict: passes.** No problem was confirmed. The request's four done-when lines and criteria 1-13 hold. Every capture matches the running app with zero differing pixels.

Scope: commits 8d77035..960eea2 after 8c5d8ac. The working tree was clean.

## How it was checked

- Commands run at 960eea2. `pnpm lint` passed with no findings. So did `pnpm typecheck` and `pnpm build`.
- `pnpm screens` gave 92 passed and 7 skipped, with `maxDiffPixels: 0` (`playwright.config.ts:28`).
- `pnpm e2e`, the whole suite on phone, desktop and screens, gave 414 passed and 101 skipped. `pnpm test` gave 449 passed.
- The screens suite drove the built app in the Playwright Docker browser at each capture's size and state. Each picture was compared with its baseline, and no data was changed by hand. Sizes and states:
  - 1440x900: busy day chosen, free day chosen, today chosen, day with a missed appointment.
  - 1024x768: narrow month, scrolled to the grid.
- Because every compare matched at 0 pixels, each row in the tables below reads `same`. I also looked at each baseline image to list what it draws.
- I checked the baselines' history:
  - The three new ones (`mes-hoje`, `mes-dia-faltou`, `mes-estreito`) were added in 8986c01, while `desktop-month.css` still existed.
  - 1afd4a0, the conversion, does not touch them.
  - No baseline that existed before the branch changed (`git diff --stat` on `tests/screens/__screens__` only adds files).
- I compared each deleted rule in `desktop-month.css` with the utilities that replace it. I also checked them against the theme in `siso.css` and the legacy rules they meet (`.eyebrow`, `a`, `a:hover`, `p` in `styles.css`). They match: h-23 = 92 px, py-2.5 = 10 px, basis-70 = 280 px, max-w-80 = 320 px, basis-160 = 640 px, `grow-999`, `box-content`, `wrap-anywhere`, `opacity-85`, `leading-120`, and the colours mist, lilac-light, link, sun and indigo.
- No probe was run. The change is styling only: no money, stock, data or permission is involved, and no suspicion reached the probe bar.

## Must never

| Must never | Holds? | Evidence |
| --- | --- | --- |
| A screen looks different, in any state or width | yes | `pnpm screens`: every baseline passes at 0 px, and none changed on the branch |
| A narrow desktop cuts a day's count | yes | `px-3 max-lg:px-2` with `--breakpoint-lg: 1100px`. The 768 px "every count whole" e2e test passes, and `mes-estreito` (1024 px, 8 px sides) matches |
| A day or a row changes colour on hover | yes | Utilities sit in a layer above legacy `a:hover`. The new e2e hover test passes for a free, a full and a busy day and an ended row |

## Request, line by line

| Line | Built |
| --- | --- |
| `desktop-month.css` deleted; every element it styled uses theme utilities | Deleted, and its line removed from `legacy.css`. Every former `dmonth__` element carries utilities. `git grep dmonth` finds no hit outside `.specs` |
| A class string written a third time becomes a component | None is written three times. The row's two strings differ by colour (2x). `outline-3 outline-offset-2` appears 2x. `grid grid-cols-7 gap-2` appears 2x |
| `pnpm screens` zero differing pixels, phone and desktop | Passes |
| e2e locators by role, label or text | There is no `.dmonth__` locator in `tests/`. FRY-79 had already moved the 10. The class locators still left belong to other stylesheets that are not converted yet |
| `pnpm lint` passes, its classes gone from the legacy allow-list | Passes. The allow-list is read from the stylesheets (`siso-lint.mjs:21`), so the deleted file's classes left it |
| The `.eyebrow` workaround (`desktop-month.css:35`) | Gone. `eyebrow mb-1.5` in the utilities layer beats `.eyebrow { margin: 0 }` in the legacy layer |

## Answers

None: the plan asked no question.

## Captures

The running screen equals each capture at 0 differing pixels, so every row is `same`.

### mes-screens-desktop.png (1440x900, Fri 18 chosen)

| Thing drawn | Result |
| --- | --- |
| Top bar: logo, Semana/Mês switch, "Dezembro 2026" with arrows, Cancelados, Agendar, filter button | same |
| Assistant bar: mark, placeholder, Enviar | same |
| Chosen panel: white, 24 px radius, 20/16/16 padding, about 280 px wide, content-box | same |
| Kicker "Dia escolhido", 14 px bold, link colour | same |
| Title "Sexta, 18 de dezembro", Fredoka 24 semibold | same |
| Count line "7 CONSULTAS" (eyebrow) with 6 px below it | same |
| 7 rows: lavender, 18 px radius, 10/12 padding, 12 px gap, 8 px between rows | same |
| Row time, 44 px wide, 15 bold | same |
| Row name 15 bold, place 13 muted with dot | same |
| Month panel: white, 24 px radius, 16 px padding, 24 px from the chosen panel | same |
| Heads Seg-Dom, 13 bold, muted, centred | same |
| 7-column grid with 8 px gaps; cells 92 px tall, 16 px radius | same |
| Free cells: dashed 1.5 px border, transparent, muted text | same |
| Light cells (1-2): mist fill and border | same |
| Busy cell (3): lilac-light fill and border | same |
| Full cells (5, 7): link fill, white text | same |
| Today (14): 3 px sun outline, 2 px offset | same |
| Chosen (18): 3 px índigo outline, 2 px offset | same |
| Date 16 bold top-left; count 13 bold, 1.2 line height, 0.85 opacity, bottom-left | same |
| 12 px side padding in the cells | same |
| Foot: legend (Livre, 1-2, 3-4, 5 ou mais) and help text 13 muted, 16 px gap, 6/4/0 padding | same |
| Everything fits in the 900 px window | same |

### mes-dia-livre-screens-desktop.png (1440x900, Wed 23 chosen)

| Thing drawn | Result |
| --- | --- |
| Top bar and assistant bar | same |
| Kicker "Dia escolhido", title "Quarta, 23 de dezembro", "SEM CONSULTAS" | same |
| Free box: dashed 1.5 px border, 18 px radius, 20/8 padding, centred, 10 px gap | same |
| "Dia livre", Fredoka 20 semibold | same |
| "Nenhuma consulta, em nenhum local." 14 muted | same |
| "Agendar consulta": lilac pill, 44 px tall, 20 px sides, 15 bold, white | same |
| Grid: shades, today's sun outline on 14, índigo outline on free day 23 | same |
| Foot legend and help text | same |

### mes-hoje-screens-desktop.png (1440x900, today 14 chosen)

| Thing drawn | Result |
| --- | --- |
| Kicker "Hoje", title "Segunda, 14 de dezembro", "5 CONSULTAS" | same |
| 5 rows 08:00-12:00 with places | same |
| Chosen panel height ends below the 5th row | same |
| Day 14 has the índigo chosen outline, not sun; 18 has none | same |
| Other cells, shades, foot | same |

### mes-dia-faltou-screens-desktop.png (1440x900, Tue 8 chosen)

| Thing drawn | Result |
| --- | --- |
| Kicker "Dia escolhido", title "Terça, 8 de dezembro", "1 CONSULTA" | same |
| Row 08:00 Ana Souza in índigo text, place Clínica Bela Vista | same |
| "Faltou" tag at the row's right | same |
| Day 8 is light with an índigo outline; 14 has the sun outline | same |
| Grid and foot | same |

### mes-estreito-screens-desktop.png (1024x768, Fri 18 chosen, scrolled to the grid)

| Thing drawn | Result |
| --- | --- |
| The month wraps under the chosen panel (bottom rows 13:00 and 14:00 visible) | same |
| Month panel spans the width; heads centred | same |
| Cells 92 px tall, with 8 px side padding below 1100 px | same |
| Counts whole on one line ("3 consultas", "7 consultas") | same |
| Sun outline on 14, índigo outline on 18 | same |
| Foot legend and help text on one line | same |

## Findings

None. No probe confirmed a problem, and no capture row differs.

## Notes

- The e2e hover test (criterion 9) covers a free, a full and a busy day and an ended row. A light day and a not-ended row are not hovered. Their `text-indigo` utility beats `a:hover` the same way, so I see no fault.
- `mes-hoje` pictures today when it is chosen, so it shows the índigo outline. Today's sun outline is pictured only beside another chosen day, in `mes`, `mes-dia-livre`, `mes-dia-faltou` and `mes-estreito`, which is enough.
- `max-lg:` and `max-width: 1099px` differ only for a fractional viewport between 1099 and 1100 px. The plan notes this as harmless.
- The plan's Problem gives `desktop-month.css` 247 lines, the ticket says 263, and the deleted file had 256. This is only a count in the docs.
- The plan's **Approved** date (2026-12-18) and AD-051's date are a day after the commits' local date (2026-12-17).
- The ChosenRow's two class strings repeat everything but the colour. A shared base with a colour map would read better, but the convention only requires a component at three copies.
- Class-based e2e locators remain in `appointment.spec.ts`, `agenda-isolation.spec.ts` and `agenda-semana.spec.ts`. They belong to stylesheets this ticket does not convert.
