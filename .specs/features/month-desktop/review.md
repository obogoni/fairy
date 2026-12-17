verified_sha: 9cedacdfbb587bd685e53a653b53896c17fc57e8
fix_pass_sha: 7d5282f477dd85994e86029a2cae2394d912da56

# Review: month view of the agenda on desktop (FRY-69)

**Verdict:** the build does what the request, the plan and its quoted answers ask. A probe confirmed no behavior problem. One visual row differs: the legend's spacing under the grid.

**How it was checked**

- Read the request, the plan's criteria and `## Must never`, each reply in `## Answers`, and the diff `aa03b19..HEAD`. The only uncommitted change is the plan's `Review:` line.
- Ran the built app on a throwaway database through a scratch Playwright config in `/tmp/fry69-review`: port 3197, database `fairy_e2e_scratch_fry69_review`, spec files in `/tmp/fry69-review/specs`. The running app's data was not touched.
- Seeded capture 04's sample month (December 2026, today Mon 14, the source's counts, and the seven rows of Fri 18 in three workplaces). Opened `/mes/dia?dia=2026-12-18` (capture 04), clicked "Qua 23, livre" (capture 05), and did both at 1440×900 (the captures' `$preview` size) and at 768×900. Screenshots, computed styles and boxes are in `/tmp/fry69-review/*.png|json`.
- Reached loading and failure by stubbing `GET /appointments` in the browser: a 500 response, and a request left unanswered.
- Ran `agenda-mes`, `agenda-mes-desktop`, `agenda-desktop` and `agenda-hoje` e2e on both projects: 45 passed, 37 skipped.

## Capture 04: `04-desktop-mes.png`, 1440×900, Fri 18 chosen

| Thing drawn | Capture | Running screen | Mark |
| --- | --- | --- | --- |
| Logo: tooth and "siso", Fredoka 24/700 | at left | same, x32 | same |
| View switch | "Hoje · Semana · Mês", 330 px wide, "Mês" white and selected | "Semana · Mês", 244 px, "Mês" white with `aria-current` | differs, approved (AD-044, Differences from the source) |
| Month arrows: 44 px white circles, chevrons | either side of the title | same, at x401 (moved left because the switch is narrower) | same (follows the approved switch) |
| Title "Dezembro 2026", Fredoka 24/600 | between the arrows | same | same |
| "Hoje" by the arrows | none (current month) | none | same |
| "Cancelados" link, 15/700, underlined | right | same | same |
| "+ Agendar" button: indigo, 48 high, radius 24 | right | same, 137×48 | same |
| Ajustes: 48 px white circle, sliders icon | far right | same | same |
| Assistant bar: star badge, placeholder "Peça ao assistente. Ex.: marcar Pedro na quinta às 15h no Odonto Centro", "Enviar" | full width under the header | same, 1376×68, radius 30 | same |
| Left card: white, radius 24, padding 20/16/16, 280 + padding wide | x32, 312 wide | same, 312 wide | same |
| Kicker "Dia escolhido", 14/700 `#4B36B8` | top of the card | same | same |
| Title "Sexta, 18 de dezembro", Fredoka 24/600 | under the kicker | same | same |
| Count line "7 CONSULTAS", 13/700, uppercase, 0.06em, `#5B5480` | under the title | same (0.78 px letter-spacing) | same |
| Rows: lavender `#F7F4FF`, radius 18, padding 10/12, ~57 px high, 8 px apart | 7 rows | same, 58 high | same |
| Row start, 15/700, 44 px wide | "08:00" … "17:30" | same | same |
| Row patient 15/700; place 13 `#5B5480` with an 8 px dot in the workplace colour | Bela Vista purple, Odonto Centro amber, Jardins teal | same colours | same |
| Grid card: white, radius 24, padding 16 | right, flex | x368, 1040 wide | same |
| Weekday heads "Seg … Dom", 13/700 muted, centred | top of the grid | same | same |
| Empty cell before the 1st | blank under "Seg" | blank | same |
| Cells: 92 high, radius 16, padding 10/12, 8 px gap, number 16/700 top-left, count 13/700 at 0.85 bottom-left | 31 cells | same, 137×92 | same |
| Shade 0: dashed `#D9D2F2` outline, muted text, "livre" | 2, 6, 9, 16, 20, 23–27, 31 | same | same |
| Shade 1–2: `#ECE6FF` | e.g. 3, 5, 8 | same | same |
| Shade 3–4: `#B9A8FF` | e.g. 1, 7, 10 | same | same |
| Shade 5+: `#4B36B8`, white text | 4, 11, 14, 18 | same | same |
| Today (14): 3 px `#FFC94A` outline, offset 2 | yes | same | same |
| Chosen (18): 3 px `#2A1E5C` outline, offset 2 | yes | same | same |
| Counts "1 consulta" / "N consultas" | per cell | same | same |
| Legend swatches: 16 px, radius 5; dashed, `#ECE6FF`, `#B9A8FF`, `#4B36B8` | "Livre", "1–2", "3–4", "5 ou mais" | same swatches and text | same |
| Legend spacing | 16 px between items; help text about 16 px after "5 ou mais" (x≈669) | 10 px between items (`.legend` gap from the phone's `month.css`), 14 px to the help text (x650) | **differs** |
| Help "Clique num dia para ver as consultas ao lado.", 13 muted | after the legend, same line | same text, same line | same |
| What fits the window | whole page, grid ends about y≈757 | whole page, grid ends y758; document 901 high in a 900 window | same (see note) |

## Capture 05: `05-desktop-dia-livre.png`, 1440×900, Wed 23 chosen

| Thing drawn | Capture | Running screen | Mark |
| --- | --- | --- | --- |
| Header, switch, arrows, title, Cancelados, + Agendar, Ajustes, assistant bar | as capture 04 | as in the 04 table | same, with the switch differing as approved |
| Left card height | fits its content, about 281 high | 312×281 | same |
| Kicker "Dia escolhido" | yes | same | same |
| Title "Quarta, 23 de dezembro" | yes | same | same |
| Count line "SEM CONSULTAS" | yes | same | same |
| Free card: 1.5 px dashed `#D9D2F2`, radius 18, padding 20/8, centred, 10 px gap | yes | same, 280×149 | same |
| "Dia livre", Fredoka 20/600 | yes | same | same |
| "Nenhuma consulta, em nenhum local.", 14 muted | yes | same | same |
| "Agendar consulta": `#7C5CFF`, 44 high, radius 22, 15/700 white, no icon | yes | same, 164×44 | same |
| "Próxima" line | none | none | same |
| Chosen 23: dashed free cell with a 3 px `#2A1E5C` outline | yes | same | same |
| 18: no outline now; 14: still `#FFC94A` | yes | same | same |
| Rest of the grid, legend and help | as capture 04 | as capture 04 | same, with the legend spacing differing as in 04 |

## Findings

- **differs**, legend spacing (captures 04 and 05): items sit 10 px apart instead of the source's 16 px, and the help line 14 px after the legend instead of 16 px, so "Clique num dia…" starts at x650 instead of x≈669. The cause is `.dmonth__foot .legend`, which reuses the phone's `.legend { gap: 10px }` (`month.css`), and `.dmonth__foot { gap: 14px }` (`desktop-month.css`).

No probe confirmed a behavior problem. These probes, all on the throwaway database, returned what the plan asks:
- Addresses, today 2026-12-14:
  - `/mes` → December, "Seg 14" chosen, kicker "Hoje", no header "Hoje".
  - `/mes?de=2027-02` → February, 1 Feb chosen, header "Hoje".
  - `/mes/dia?dia=2027-01-06` → January, 6 chosen.
  - `/mes?de=2026-13`, `/mes/dia?dia=2026-12-40`, `/mes/dia?dia=2027-02-30`, `/mes?de=abc` and `/mes/dia` → December with 14 chosen.
- Header "Hoje" on March 2027 → `/mes`, 14 chosen, focus on "Dezembro 2026". "Próximo mês" → `?de=2027-01`; "Mês anterior" twice → `?de=2026-11`.
- Fri 18, seeded 17:00 then 08:00 → rows in start order, "2 CONSULTAS". A missed, past row on the 10th → `dmonth__row--ended` and "Faltou". Three cancelled out of four on the 15th are left out of the count (the existing e2e).
- A row's panel shows the month behind it. Esc, a click outside and the back link each return to `/mes/dia?dia=2026-12-18` with 18 chosen. `/consulta/<id>?dia=2026-12-18` opened by its address alone keeps the week ("14 – 19 dez") behind it.
- "Agendar consulta" on free Wed 23 → `/agendar` over the month with 23 chosen, the day chip "Qua, 23 dez" selected; "Fechar" → `/mes/dia?dia=2026-12-23`. "+ Agendar" on January 6 → chip "Hoje"; "Fechar" → `/mes/dia?dia=2027-01-06`, 6 chosen.
- Loading and failure, stubbed in the browser: a 500 gives "Falha… Tentar de novo" with no `.dmonth`; an unanswered request gives "Carregando sua agenda..." with no `.dmonth`, while the header already reads "Maio 2027".
- At 768×900 the document is 768 wide, with no sideways scroll. The left card (352) sits above the whole grid (704), and the counts fit on one line.

## Notes

- Criterion 13 names "×", but the side panel has no × button. It closes by Esc, a click outside, or its back link "‹ Sexta, 18", as the week's panel already does.
- Cancelling from the panel over the month lands on the week or Hoje of that day (`useCancelTap` → `agendaPath`), not the month. The plan's state diagram doesn't cover this, and the phone month behaves the same way.
- Saving a booking made from the month's "Agendar consulta" lands on the week of that day (`booking-page.tsx` `agendaPath`), not the month. Criterion 15 binds only "Fechar".
- "Mover para outro horário" from the month's panel saves to `navigate(appointmentPath(stored))` without `backDay`, so after an edit the panel shows the week behind it, not the month. Not probed: no data is lost.
- At 768 px the left column sits above the grid, so clicking a day low in the grid changes the column off-screen. 768 isn't drawn, and criterion 18 only asks that both are whole.
- At 768 px the header wraps to two rows (Cancelados, + Agendar and Ajustes below). This is the existing header's wrap, not drawn.
- At 1440×900 the document is 901 px high, one pixel more than the window. Its source wasn't traced.
- A past free day still offers "Agendar consulta". Capture 05 doesn't say otherwise, and the phone's free day does the same.
- The plan's `Changes underneath` row says `FreeDay` (`parts.tsx`) changes for the desktop month. Instead the build added its own `ChosenFree` and left `FreeDay` untouched, which keeps criterion 17 trivially.
- `Topbar` keeps the focus state key `'week-label'` for the month's "Hoje". It works, but the name is now inexact.
