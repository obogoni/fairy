verified_sha: 48d82751d346a421b131815457656ac1709dc2c2

# Review: FRY-85, agenda.css on Siso's theme

**Verdict:** does what the request and the plan ask, with one small gap against criterion 29. `agenda.css` is deleted and `legacy.css` loads only `styles.css`. I found no `@keyframes` outside `siso.css`, and no TSX or test still uses one of the 96 classes. `pnpm lint`, `pnpm typecheck` and `pnpm test:unit` pass (470 tests). `pnpm screens` passes 95 tests with 0 differing pixels. The full `pnpm e2e` passes 435 tests (108 skipped by phone-only or desktop-only guards). The only re-taken baselines are `assistente-cancelar` on phone and desktop. Compared with bdf6bc9, their differing pixels lie only inside the cancel card's title line (see the inventories). No probe was needed: no money, stock, data or refusal path was touched, and nothing suggested a quoted reply was broken.

## How it was checked

- Read FRY-85 and the plan's `## Answers` Q1 to Q4 one sentence at a time against the diff `bdf6bc9..HEAD`. Read every TSX hunk next to `agenda.css` as it was at bdf6bc9, checking selector specificity (`:hover`, `:disabled:not()`, `.agenda .agenda__loading`, `:last-child`) and the legacy `a`/`a:hover`/`p` rules.
- `pnpm build`, then `pnpm screens` and `pnpm e2e` on port 3109 with the e2e database.
- `.specs/features/agenda-tailwind/captures/` does not exist. The captures the plan cites (13, 31) are `docs/design/assistant-screens/13-cancelar.png` and `31-desktop-cancelar.png`, and I used those. To bring the app to that state, I ran a throwaway Playwright spec from `/tmp/claude-1000/s/197768327412/scratchpad/pw/` against the e2e server and its own database. The spec ran at 390×844 and 1440×900, stubbed the assistant's endpoint with the repo's `stubTurns`, read computed styles and boxes, and took screenshots. It never touched the dev app's data. To see the disabled look of "Cancelar consulta", it set `disabled` in the browser DOM only.
- I compared the old and new `assistente-cancelar` baselines with PIL. The phone diff box is (165,422)-(685,452) device px, 6,331 px. The desktop diff box is (2166,422)-(2685,452), 5,453 px. Both are the title row, inside the card.

## Inventory: capture 13 (assistant-screens 13-cancelar, phone 390×844)

| Thing drawn | Capture | Running screen | Mark |
| --- | --- | --- | --- |
| Back link | "‹ Hoje" | "‹ Semana" (the test opens it from Semana) | differs: predates FRY-85, old baseline identical, kept by criterion 27 |
| Place line | gold dot, "Odonto Centro", 15 px muted | the same: 15 px, rgb(91,84,128), 8 px gap | same |
| Name | "Juliana Rocha", Fredoka 32 semibold | the same: Fredoka 32 px / 600, line height 36.8 px | same |
| When | "Quinta, 3 dez · **11:30 – 12:30** · 60 min", 17 px | the same: 17 px | same |
| Card box | mist #ECE6FF, radius 28, padding 18/20/28 | rgb(236,230,255), 28 px, 18px 20px 28px, 350×244 | same |
| Card mark | índigo circle with a gold star, 32 px | 32×32, rgb(42,30,92), 50 % radius | same |
| Card title | "Pedido para cancelar esta consulta.", 15.5 px bold, one line | 15 px bold, 0.35 px tracking, line height 19.5 px, one line (1 rect, 20 px tall) | differs: approved, AD-059 / Q4 |
| Card text | 14 px muted, 1.5 line height, two lines | 14 px, 21 px line height, rgb(91,84,128), 12 px top margin, two lines | same |
| Red button | "⊗ Cancelar consulta", danger red, 52 px, radius 26 | rgb(180,35,24), 52 px tall, 26 px radius, 16 px bold white, 10 px gap | same |
| Red button disabled | not drawn | opacity 0.6, default cursor | same as agenda.css (criterion 20) |
| "Não é esta" | 15 px bold link colour, underlined, centred | 15 px / 700, rgb(75,54,184), underline, centred, 20 px top margin | same |
| Contact card | none: the phone sits as the last row of the changes card | white card with "(11) 90000-0002", "Ligar", "WhatsApp" and the note | differs: predates FRY-85, kept by criterion 27 |
| Changes card | white, radius 28, padding 8/20 | white, 28 px, 8px 20px | same |
| Change rows | "Mover…", "Corrigir…", 1 px mist line between them | the same, 1 px solid rgb(236,230,255), 16 px bold índigo, 14 px gap | same |
| Last row | phone line "(11) 90000-0002 · Ligar ou WhatsApp" | "Faltou / Disponível depois do horário da consulta", greyed, default cursor | differs: predates FRY-85, kept by criterion 27 |
| Fit | the whole screen fits in 844 px | the page is 850 px tall: scrolls by 6 px | differs: predates FRY-85 (the contact card was there before), kept by criterion 27 |

## Inventory: capture 31 (assistant-screens 31-desktop-cancelar, 1440×900)

| Thing drawn | Capture | Running screen | Mark |
| --- | --- | --- | --- |
| Dim over the page | índigo at 45 % | rgba(42,30,92,0.45), full window | same |
| Side panel | 440 px, lavender, shadow cast left, padding 16/20/28, gap 16 | 440 px, rgb(247,244,255), `-24px 0 64px rgba(42,30,92,.25)`, 16px 20px 28px, gap 16 px | same |
| Top bar's view switch | "Hoje / Semana" | "Semana / Mês" | differs: predates FRY-85 (FRY-80 Mês), kept by criterion 27 |
| Week behind the dim | Ter 1 has two rows, Qui 3 and Sex 4 shown | Ter 1 and Qua 2 "Livre", Qui 3 partly shown | differs: test data, predates FRY-85 |
| Back link | "‹ Hoje" | "‹ Semana" | differs: predates FRY-85 |
| Place, name, when | as on the phone | the same values, 400 px column | same |
| Card, mark, text, button, "Não é esta" | as on the phone | the same values; card 400×244 | same |
| Card title | 15.5 px, one line | 15 px, 0.35 px tracking, one line | differs: approved, AD-059 |
| Contact card | none | present | differs: predates FRY-85 |
| Changes | Mover, Corrigir, phone line | Mover, Corrigir, "Faltou" 64 px tall, greyed, default cursor; 56 px under the pointer | differs: predates FRY-85 (the hover drop is criterion 17's kept bug) |
| Fit | the panel's contents end at about 1060/1512 | they end at about 1360/1512; the document is 901 px tall | differs: predates FRY-85 |

Every `differs` row except the title shows identically in the bdf6bc9 baseline, which matches the new one outside the title line pixel for pixel. Criterion 27 keeps those differences, so they are noted and not counted. The title row is approved by AD-059. None is counted.

## Findings

None. No probe confirmed a problem, and no counted `differs` row remains.

## Notes

- Criterion 29 / the ticket's "a class string written a third time becomes a component" is not met as written. Four short strings now appear three or more times in `src/client`, each three times or more for the first time because of this change:
  - `min-w-0 grow`: `parts.tsx:55`, `desktop.tsx:142`, `desktop-month.tsx:106`, `sheets.tsx:82`
  - `text-14 leading-150 text-muted`: `parts.tsx:773`, `assistant.tsx:233`, `primeiro-uso-page.tsx:73`
  - `text-13 text-muted`: `phone.tsx:349`, `agenda-section.tsx:74`, `:99`
  - `text-13 leading-150 text-muted`: `parts.tsx:566`, `assistant.tsx:233`, `unsaved-sheet.tsx:58`

  The lint does not catch this.
- `changeClass.plain`, `.danger` and `.faltou` (`parts.tsx:706-715`) are three near-copies of a 20-class string that differ in one or two classes. They are within the letter of criterion 29 but not its spirit; the same goes for `rowClass.time`/`timeEnded`, `weekDayClass` and `freeClass`.
- The ticket asks for locators "by role, label or text". About 25 new `data-testid`s are used instead, as the plan approves (criterion 30, AD-050/AD-055). This is not counted.
- The ticket's "whose new pictures the user approves in the PR" cannot be checked yet: no PR is open.
- The plan's `**Review:** sent at 703dd67` predates HEAD 48d8275, which only edits that line. This review is at 48d8275.
- The plan names `.specs/features/agenda-tailwind/captures/`, but the directory does not exist. The cited captures are in `docs/design/assistant-screens/`.
- On the phone, "Faltou" reads 56 px tall after the assistant's "Enviar" tap, because the pointer stays over it. This is criterion 17's kept `:hover` bug. It behaves as it did before (the `hover:` variant is plain `:hover`, AD-052).
- The loader keeps `transform-origin: 32px 66px` on the shadow and fill-box/centre on the stars. The phone loader still carries 120 px bottom padding and a −104 px bottom margin, and the appointment's own loader has no negative margin, as `.agenda .agenda__loading` scoped it before. Checked in the browser.
- The Hoje row's `PlaceLine` now carries `" · sem telefone"` as a child inside the same flex line, as `.row__place` did. `PlaceLine`'s other callers pass no child.
- `sisoTailwind` drops the `LEGACY_VARIANT` rule when the allow-list is empty. The rule is still tested against a fixture stylesheet that `mkdtempSync` writes under the OS temp folder and `afterAll` removes.
