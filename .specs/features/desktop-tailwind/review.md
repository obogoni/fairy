verified_sha: 2fe9f5cb2c913a521744a00ee940f227a4930058

# Review: the desktop's Hoje and Semana on Siso's Tailwind theme (FRY-80)

**Verdict: passes.** The build does what the request and the plan ask. I found no behavior problem, and no inventory row differs.

Work reviewed: every commit after 956e22c (55f5db7, 17c5b0a, 6adbf2e, 4df4796, 2fe9f5c). The tree had nothing uncommitted.

## How it was checked

- `pnpm lint` exit 0. `pnpm build` exit 0. `pnpm screens`: 85 passed, 4 skipped, exit 0, at `maxDiffPixels: 0`. `pnpm e2e`: 406 passed, 97 skipped (project skips), exit 0. That covers phone, desktop and both screens projects.
- **The running app.** I used the built app that the e2e web server serves on this worktree's port 3108, with its own e2e database. The scratch Playwright config and spec are in `/tmp/fry80-review/` and import the repo's own helpers. I brought each desktop capture to its state the same way the screens suite does:
  - Clock pinned to Monday 2026-11-30, seeded through the test helpers.
  - Week and appointments reads held or failed with `page.route` stubs in the browser.
  - Carlos marked missed through `setStatus` for Faltou.

  The pictures were taken in the Playwright Docker browser at 1440x900, scale 2, and the phone ones at 390x844. I also dumped every element's computed style. I diffed each live picture against its baseline pixel by pixel with PIL (`/tmp/fry80-review/diff.py`): **0 differing pixels** in all 7 desktop captures and the 5 phone counterparts that exist. Nothing in the app's dev data was touched.
- I compared the deleted `desktop.css` (956e22c) rule by rule with the utilities that replace it. The theme values I checked: spacing 4 px, so `max-w-80` = 320, `basis-70` = 280, `basis-160` = 640, `pt-45` = 180, `pt-50` = 200, `max-w-130` = 520, `w-11` = 44. `text-16` sets no line height. `bg-mist` = #ece6ff. The computed styles confirm each one.
- I checked the shared components' other callers. `phone.tsx`, `month-view.tsx` and `desktop-month.tsx` pass no `wide`/`inCard`. `look="desk-card"` is reached only through `TodayCard wide`. Consulta keeps `look="consulta"`.

## Inventory

Every row was compared against the live screen at the capture's size and state. The pixel diff is 0 for each capture, so a row reads `same` both by eye and by pixel. Computed values come from `/tmp/fry80-review/shots/*-desktop.json`.

### hoje-screens-desktop.png (10:20, Carlos under way)

| Thing drawn | Result | Live screen |
| --- | --- | --- |
| Header: logo, Semana/Mês switch (Semana selected), ‹ 30 nov – 5 dez ›, Cancelados link, Agendar, settings icon | same | unchanged, not in scope |
| Assistant bar: sparkle, placeholder, Enviar | same | |
| Body: today panel 280 px left, week right, 24 px gap, top-aligned | same | aside x=32 w=280; main x=336 w=1072 |
| Today card: purple, 20 px padding, radius 28 | same | `now-card p-5`, padding 20 |
| "Agora" badge, "10:00 – 11:00", "Carlos Lima", "Clínica Bela Vista" | same | |
| "Ligar" / "WhatsApp" pills, white, 44 px high, 16 px text, icons | same | `now-card__action text-16`, 16px, h=44 |
| Card → later block gap 12 px | same | aside gap 12px |
| Later block: white, radius 24, padding 16, gap 8 | same | |
| "DEPOIS, HOJE" eyebrow, muted 13 px, 4 px under-margin | same | `eyebrow mb-1`, mb 4px |
| Later rows ×3: lavender, radius 18, padding 10/12, row height 56, gap 12 | same | |
| Row times 11:30, 14:00, 15:30: 44 px wide, 15 px bold | same | |
| Names Juliana Rocha, Marcos Pereira, Beatriz Alves: indigo 15 px bold, no underline | same | rgb(42,30,92), none |
| Places with dot (amber, teal, teal), muted 12 px, gap 6 | same | |
| Week: 6 columns Seg–Sáb, 8 px gap | same | |
| Today's column: mist background, radius 22, padding 12 | same | rgb(236,230,255) |
| "Seg 30 · hoje" in link purple 15 px bold; other day names indigo | same | rgb(75,54,184) |
| Cards ×5: white, radius 16, padding 10/12, gap 2, height 77, workplace edge on the left | same | |
| Card time 13 px bold, name 15 px bold lh 1.25, place 12 px muted | same | |
| Ended card Ana Souza in muted, others indigo | same | |
| "Livre" boxes ×5: dashed border, radius 16, padding 14, muted 14 px centered | same | |
| What fits: whole page in 1440x900, empty below | same | |

### dia-livre-screens-desktop.png (07:42, nothing today)

| Thing drawn | Result | Live screen |
| --- | --- | --- |
| Header and assistant bar | same | |
| Free day card at the panel's top (0 top margin), white, radius 32 | same | `free mt-0`, y=176 |
| Tooth icon in sun circle, "Dia livre", "Nenhuma consulta hoje, em nenhum local.", "Agendar consulta" | same | |
| "Próxima: amanhã, 08:00 · Tiago Nunes" box with calendar icon | same | |
| "Agenda atualizada às 07:42" | same | |
| Today's column mist with "Livre" dashed box, column height to the row's | same | section h=129 |
| Ter 1 card 08:00 Tiago Nunes Clínica Bela Vista, purple edge, indigo | same | |
| Qua–Sáb "Livre" | same | |
| What fits | same | |

### carregando-screens-desktop.png (all reads held)

| Thing drawn | Result | Live screen |
| --- | --- | --- |
| Header and assistant bar | same | |
| Loader centered horizontally, 200 px from the body's top | same | `flex justify-center pt-50`, pt 200px |
| Tooth with sparkles and shadow, "Carregando sua agenda..." | same | |
| No today panel, no week | same | |

### falha-ao-carregar-screens-desktop.png (reads fail)

| Thing drawn | Result | Live screen |
| --- | --- | --- |
| Header and assistant bar | same | |
| Failure wrapper: column centered, 48 px top padding, 16 px gap | same | `flex flex-col items-center gap-4 pt-12` |
| Column 520 px wide | same | `max-w-130`, w=520 |
| Card with danger border, wifi-off icon, "Não foi possível carregar sua agenda", body text, "Tentar de novo" | same | |
| Note "Para não te mandar ao lugar errado, …" under it | same | |

### semana-carregando-screens-desktop.png (week read held, today answered)

| Thing drawn | Result | Live screen |
| --- | --- | --- |
| Header and assistant bar | same | |
| Today panel exactly as in Hoje (card, actions, later rows) | same | |
| Week area: loader centered, 180 px top padding | same | main `flex … justify-center … pt-45`, pt 180px |
| "Carregando sua agenda..." | same | |

### dia-encerrado-screens-desktop.png (18:00, all ended)

| Thing drawn | Result | Live screen |
| --- | --- | --- |
| Header and assistant bar | same | |
| "Sem mais consultas hoje." at the panel's top | same | |
| "Agenda atualizada às 18:00" | same | |
| No today card, no later block | same | |
| Today's column mist, 5 cards all muted (time, name, place) | same | all `text-muted` |
| Ter–Sáb "Livre" | same | |

### faltou-screens-desktop.png (Carlos missed, Consulta panel open)

| Thing drawn | Result | Live screen |
| --- | --- | --- |
| Dimmed page behind, panel on the right | same | |
| Today card "Próxima 11:30 – 12:30 Juliana Rocha Odonto Centro", Ligar/WhatsApp | same | |
| Later rows Marcos Pereira 14:00, Beatriz Alves 15:30 | same | |
| Carlos's week card with the "Faltou" tag at the card's start, 4 px under the place | same | `faltou-tag mt-1 self-start`, mt 4px, w=53 |
| Card heights: Carlos 4 px + tag taller, others 77 | same | |
| Panel: "‹ Hoje", Clínica Bela Vista, "Carlos Lima", date line, "Faltou" badge, phone, Ligar/WhatsApp, note, warning, "Desfazer falta", footer | same | not in scope |

## Must never

| Row | Result |
| --- | --- |
| A screen looks different in any state | Holds. All baselines pass at 0 px. The two new baselines were added in 17c5b0a, before the conversion in 6adbf2e, and have not changed since. No earlier baseline changed (`git diff --name-status 956e22c..HEAD` shows only 4 added files under `__screens__`). |
| The phone's Hoje changes | Holds. The phone never passes `wide`/`inCard`. The phone baselines and my phone captures differ by 0 px. |
| A link changes colour on hover | Holds. Utilities sit above `a:hover` in the legacy layer. The new e2e test hovers a later name, a card and an ended card, and it passes. |
| A test is weakened while its locator is rewritten | The rewritten assertions keep the same values in the same order: the later rows, the five cards, today's column the only one in mist, 1 ended card at 10:20 and 5 at 18:00. |

## Findings

None. No probe was owed: nothing touches money, stock or stored data, the plan quotes no replies (`## Answers`: none), and no inventory row differs.

## Notes

- The request asks for "`md:` beside the phone's class". The four shared components take a desktop variant as a prop instead: `TodayCard wide`, `FreeDay wide`, `ContactLinks look="desk-card"`, `FaltouTag inCard`. The approved plan chose this (criterion 5). The desktop tree is chosen in JS at 768 px (`use-is-desktop.ts`), so the result is the same. `FaltouTag inCard` could not be `md:` anyway, because the desktop month renders the tag without it.
- `desktop.tsx`'s own elements render only on the desktop tree, so there is no phone class for an `md:` to sit beside.
- No class string is written three times. The longest repeats appear twice, as the ended/not-ended and today/not-today pairs.
- `pnpm lint`'s legacy allow-list is derived from the CSS files (`siso-lint.mjs` `legacyClasses`), so the `desk__` classes left it when the file was deleted. No `desk__` remains in `src/` or `tests/`.
- Chromium reports the dashed "Livre" border's computed width as 1px for `border-1.5`. The pixels match the baseline drawn from the old `1.5px` rule, so nothing changes.
- I did not rebuild 956e22c to retake the two new baselines independently. I relied on their commit order, before the conversion.
- The request says `desktop.css` was 182 lines; it was 181. This has no effect.
