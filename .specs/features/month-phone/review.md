verified_sha: 72eaed3d795821b3eb41f4afa4e08e7ca774c1c8
fix_pass_sha: ce529ab538fbd10d43af05fc4b68f61e1f64010a

# Review: month view of the agenda on the phone (FRY-63)

## Verdict

The behaviour does what the ticket, the plan's criteria and the replies in `## Answers` (Q1 to Q7) ask.
Each `## Must never` row holds on every path I read and ran. I found no money, stock or data that is lost or misstated, and nothing that is refused when it should pass.

Not ready as drawn. Captures 02 and 03 differ from the running screens in two ways. The day's way back sits 16 px lower than drawn, and the day's rows are 8 px taller, so the seventh row of capture 02 no longer fits above the assistant bar. Separately, the mid-build reply Q8 is departed from in one clause: the repo test stopped banning a third AD-009 label that the reply did not release.

How I checked:
- I ran `pnpm build`, then the e2e setup (port 3105, its own database `fairy_e2e_wt_feat_fry_63_month_phone`, which every run rebuilds). The dev server and its database were not touched.
- In that throwaway e2e database I seeded a dentist with the captures' December data through the API, with the browser clock pinned to Mon 14 Dec 2026 10:00 São Paulo. Viewport 390 × 844 at scale 2.
- I reached each captured state by tapping: "Mês", then "Sex 18", then the "Tiago Nunes" row and its way back, then "‹ Dezembro", then "Qua 23", then "Agendar consulta" and "Fechar".
- For loading and failure I stubbed `GET /appointments?from=` in the browser: held for 1.5 s, then answered 500.
- For the desktop I used 1280 × 800, plus 767 and 768 px.
- Scratch files, specs and screenshots are in `/tmp/fry63-review/`.

## Findings

1. **Capture 02 and 03, the day's way back and title (`differs`).**
   - Capture: "‹ Dezembro" is 15 px, chevron 18 px, gap 2 px, `min-height: 28px`, `margin-left: -4px`. The title "Sexta, 18" starts 28 px under the head's top (y ≈ 102).
   - Running: the link is 16 px, chevron 20 px, gap 6 px and 44 px tall. The title starts at y = 118, and the tabs, the count, the rows and the "Dia livre" card all sit 16 px lower than drawn.
   - Cause: `.month__back { min-height: 32px; font-size: 16px }` in `month.css` loses to `.back { min-height: 44px }` in `styles.css`, which loads later. So the override is dead code too.
   - A 44 px tap target may be the better choice, but the plan does not list it under "Differences from the source".

2. **Capture 02, the day's rows (`differs`).**
   - Capture: each row is `min-height: 60px` with `padding: 10px 16px`, and all seven rows fit above the assistant bar (the last ends at y ≈ 714).
   - Running: the rows reuse the agenda's `.row` (68 px, `padding: 12px 12px 12px 16px`). The list ends at y = 785, so "17:30 Helena Duarte" is cut by the bar (top at 760) until the dentist scrolls.
   - The plan's Shape says the day "reuses the agenda's … row look". "Differences from the source" says "None".

3. **Q8 ("Narrow the test … keeps banning AD-009's names and files, … no longer bans the two labels") is broken in one clause.**
   - `tests/repo/agenda-slice.test.ts` dropped the whole label regex `/Dia anterior|Próximo dia|Consultas do dia/`. The reply released only "Dia anterior" and "Próximo dia".
   - "Consultas do dia" is AD-009's day-list label: `agenda-hoje.spec.ts:447` still asserts it is absent. S2 briefly reintroduced it as the day's `aria-label`, and S3 renamed it to "Consultas" and lifted the ban in the same commit.
   - Probe: `/tmp/fry63-review/q8-probe.mjs` applies the test's per-file regexes from before and after to `<ul className="rows" aria-label="Consultas do dia">`. It returned `before: banned = true`, `after: banned = false`.

## Capture 01 - Mês (`01-mes.png`), running `/mes` on 14 Dec 2026

| Thing drawn | Capture | Running | Mark |
| --- | --- | --- | --- |
| Logo (tooth with star, "siso" Fredoka 22/700) | top left | same place and size | same |
| Ajustes button | 44 px white round, top right | 44 × 44, white, radius 22 | same |
| Year line | "2026", Nunito 15, `#5B5480` | "2026", 15 px, rgb(91,84,128) | same |
| Title | "Dezembro", Fredoka 32/600, lh 1.1 | "Dezembro", Fredoka 32/600, lh 35.2 px | same |
| Month arrows | two 44 px white round buttons, ‹ ›, centred on the title block | 44 × 44 at y 80, centred on the 55 px head | same |
| Arrows' names | "Mês anterior", "Próximo mês" | same | same |
| Tabs | "Hoje", "Semana", "Mês" in three equal columns, `#ECE6FF` track, radius 24, 4 px padding | same, 350 × 48 | same |
| Selected tab | "Mês" white, `#2A1E5C` | white, rgb(42,30,92), `aria-current=page` | same |
| Other tabs | `#4B36B8`, 15/700 | rgb(75,54,184), 15/700 | same |
| Grid card | white, radius 20, padding 12/10, gap 6 | same | same |
| Weekday heads | Seg Ter Qua Qui Sex Sáb Dom, 12/700, `#5B5480`, centred | same | same |
| Layout | 1st under Ter, 5 rows, empty cells before the 1st and after the 31st | same | same |
| Cell | 52 px tall, radius 14, 7 px vertical padding, gap 4 | 44 × 52, radius 14, padding 7/0 | same |
| Day number | 15/18, 700 | same | same |
| Count | 11/12, 700, opacity .85 | same | same |
| Free cell (0) | dashed 1.5 px `#D9D2F2`, `#5B5480` number, no count | same: dashed rgb(217,210,242), muted, empty count | same |
| 1–2 cell | `#ECE6FF`, indigo text | rgb(236,230,255) | same |
| 3–4 cell | `#B9A8FF`, indigo text | rgb(185,168,255) | same |
| 5+ cell | `#4B36B8`, white text | rgb(75,54,184), white | same |
| Today (14) | 2.5 px `#FFC94A` outline, offset 1 | same rule; only the 14 carries it | same |
| Every day's shade and count (1:3 … 31:0) | as drawn | identical, cell by cell | same |
| Accessible names | "Sex 18, 7 consultas", "Qua 23, livre", "Ter 29, 1 consulta", "Seg 14, 5 consultas, hoje" | exactly these | same |
| Legend | dashed swatch "Livre", "1–2", "3–4", "5 ou mais"; 16 px swatches radius 5; 13 px muted; gaps 6/10 | same; text sits within ~2 px of the capture (glyph widths) | same |
| Help line | "Quanto mais escuro, mais cheio o dia. Toque num dia para abrir a agenda dele." 13 px muted, two lines | same text, 13 px, two lines | same |
| Assistant bar | white, radius 28 top, "Peça ao assistente" / "Escreva ou cole do WhatsApp", star badge | same, y 760, 84 tall | same |
| Round "+" | 52 px `#2A1E5C` | 52 × 52, rgb(42,30,92) | same |
| What fits | header to help line, with empty space above the bar | same | same |

## Capture 02 - Dia (`02-dia.png`), running `/mes/dia?dia=2026-12-18` reached by tapping "Sex 18"

| Thing drawn | Capture | Running | Mark |
| --- | --- | --- | --- |
| Header (logo, Ajustes) | as capture 01 | same | same |
| Way back | "‹ Dezembro", 15/700, `#4B36B8`, chevron 18, gap 2, min-height 28, margin-left −4 | "‹ Dezembro", 16/700, rgb(75,54,184), chevron 20, gap 6, 44 tall, no negative margin | differs |
| Way back's target | the month | `/mes?de=2026-12` | same |
| Title | "Sexta, 18", Fredoka 32/600, top ≈ y 102 | same text and type, top at y 118 | differs (position) |
| Day arrows | 44 px white round, aligned to the title's bottom | 44 × 44, bottom aligned with the title (153) | same |
| Arrows' names | "Dia anterior", "Próximo dia" | same | same |
| Tabs | "Mês" selected | "Mês" selected; 16 px lower | same (look); position follows row 2 |
| Count | "7 CONSULTAS", 13/700, uppercase, .06em, muted | same, letter-spacing 0.78 px | same |
| Rows | white, radius 20, gap 8, `min-height 60`, `padding 10px 16px` | white, radius 20, gap 8, 68 tall, `padding 12px 12px 12px 16px` | differs |
| Row order and content | 08:00 Tiago Nunes … 17:30 Helena Duarte, by start | same order and text | same |
| Time | 16/700, 48 px column | same | same |
| Patient | 16/700, `#2A1E5C` | same | same |
| Workplace | 8 px dot (`#7C5CFF`, `#C98A00`, `#138A82`) and name, 13 px muted, gap 6 | same colours and size | same |
| Assistant bar and "+" | at the bottom | same | same |
| What fits | all 7 rows above the bar | 6 rows; the 7th is cut by the bar | differs |

## Capture 03 - Dia livre (`03-dia-livre.png`), running `/mes/dia?dia=2026-12-23` reached by tapping "Qua 23"

| Thing drawn | Capture | Running | Mark |
| --- | --- | --- | --- |
| Header | as capture 01 | same | same |
| Way back | "‹ Dezembro" as in capture 02 | as running capture 02 | differs (Finding 1) |
| Title | "Quarta, 23" | same text and type, 16 px lower | differs (position) |
| Day arrows, tabs | as capture 02 | same look | same |
| Card | white, radius 32, padding 40/28, gap 14, margin-top 12, centred | same | same |
| Icon | 96 px `#FFF1C7` circle, tooth with amber star | 96 × 96, rgb(255,241,199), tooth with star | same |
| "Dia livre" | Fredoka 28/600 | same | same |
| Sentence | "Nenhuma consulta nesta quarta, em nenhum local.", 16/1.5, muted, wraps after "em" | same text, same wrap | same |
| "Agendar consulta" | `#7C5CFF`, 52 tall, radius 26, padding 0 28, "+" 18 px | same, 214 × 52 | same |
| Próxima line | calendar icon, 15 px, "Próxima: **seg 28, 08:30** · Ana Souza", 1.5 px `#D9D2F2` border, radius 20, padding 14/16 | same | same |
| Assistant bar and "+" | at the bottom | same | same |
| What fits | all of the above with space to spare | same | same |

## Checked and holding

- **Criterion 19 and Q1.**
  - "Agendar consulta" on Wed 23 opened Nova consulta with the chip "Qua, 23 dez" pressed. "Fechar" returned to `/mes/dia?dia=2026-12-23`.
  - In code, a restored draft wins over the opener's day. Hoje's free day and the round "+" pass no day, so they start on today.
- **Q2 and criterion 16.** From the "Tiago Nunes" row, the appointment screen's back link read "Sexta, 18" and returned to `/mes/dia?dia=2026-12-18`. Without that history state, `consultaBack` falls back to AD-042's `backLink`.
- **Q3 and criteria 9 and 17, desktop at 1280 px.**

  | Address | Opened |
  | --- | --- |
  | `/mes` | `/semana` (14–19 dez) |
  | `/mes?de=2026-12` | `/semana` (14–19 dez) |
  | `/mes?de=2027-02` | `/semana?de=2027-02-01` (1–6 fev) |
  | `/mes?de=2026-13` | `/semana` |
  | `/mes/dia?dia=2027-01-06` | `/semana?de=2027-01-06` (4–9 jan) |
  | `/mes/dia?dia=2026-12-40` | `/semana` |
  | `/mes/dia` | `/semana` |

  No "Mês" appears on any of them. At 767 px, `/mes?de=2027-02` stays the month. At 768 px it opens the week.
- **Q4.** `dayView` gives no "Próxima" on a past day. Otherwise it takes the first non-cancelled appointment 1 to 40 days later, and the server orders by date and start. The read is day..day+40, 41 days, under the 42-day cap.
- **Q6.** The count drops only cancelled appointments, both server-side and again in `monthWeeks`. A missed appointment counts and shows "Faltou".
- **Must never 1.**
  - Month: stubbed, it shows "Carregando sua agenda…", then "Não foi possível carregar sua agenda" with "Tentar de novo". It never shows a grid.
  - Day: the same, and never "Dia livre".
  - The month and day reads don't use `keepPreviousData`, so a new month never shows the last month's counts.
- **Must never 2.** The addresses carry only `de=AAAA-MM` and `dia=AAAA-MM-DD`. The grid cells carry date and count only.
- **Must never 3.** Each busy cell shows its number and has an accessible name. The legend sits under the grid.
- **Must never 4.** The desktop header is unchanged, and `ViewSwitch` is used only by the phone `Shell`.

## Notes

- The plan's Shape puts the rules in `rules.ts`. They are in a new `month.ts`, and `parts.tsx` now imports `consultaBack` from it.
- `monthAsked` accepts any `\d{4}-MM`. For years 0000–0099, `Date.UTC` maps the year to 19xx, so `/mes?de=0050-03` reads `0050-03-01..1950-03-31`, which the server refuses (range over 42 days), and the phone shows Falha ao carregar instead of the current month. Not probed; no dentist reaches it by the arrows.
- Year 9999: "Próximo mês" builds `/mes?de=10000-01`, which falls back to the current month. Harmless.
- A booking saved from the month's free day lands where AD-016 says (Hoje or Semana), not back on the day. Not asked either way.
- "Agendar consulta" on a past free day starts the form on that past day. Criterion 19 does not restrict it.
- `DiaWaiting` and `MesWaiting` show the title "Mês" while the tenant's today is unknown. The address is valid, so this lasts only until the settings arrive.
- The legend's labels sit about 2 px right of the capture's (en dash glyph width). Not counted.
- The 1.5 px dashed borders and the 2.5 px today outline compute as 1 px and 2 px in Chromium at scale 2, from the same CSS values as the capture. Not counted.
