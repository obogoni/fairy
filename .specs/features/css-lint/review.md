verified_sha: e77ab16da99a40f65465063c3251e950035cbe46

# Review: CSS lint (FRY-72)

**Verdict: does what the request, the ticket and the plan ask.** No probe confirmed a problem. All four captured states are pixel-identical before and after the branch's CSS. The `differs` rows below were already there at `fa31fe0`: this branch did not cause them, but the spec does not approve them either, so they are listed.

Scope: commits `854eedc` and `e77ab16` after `fa31fe0`, plus the uncommitted edit to `plan.md` (the `**Review:**` line only).

## How it was checked

- `pnpm lint` exits 0. `pnpm format:check` and `pnpm typecheck` pass, and `pnpm test:unit` passes (46 files, 223 tests).
- The touched e2e specs (`agenda-mes-desktop`, `agenda-semana`, `assistant-choose`, `assistant-proposal`, `assistant-turns`, `workplace`, `appointment`, `changes-editar`) pass at both widths after `pnpm build`: 160 passed, 36 skipped by layout.
- **Screens.** I did not use `pnpm dev`: its database would have needed new rows, and the instructions said not to change it. Instead a throwaway Playwright config and spec in `/tmp/fry72-review/pw/` reused the repo's e2e helpers. It ran against the e2e server (port 3106) and its own throwaway database, `fairy_e2e_wt_chore_fry_72_css_lint`. The assistant's turn was stubbed in the browser with the repo's `stubTurns`, which is how MC-23 does it. The captures' sizes were 390 × 844 and 1440 × 900, both at device scale 2. I ran each state twice:
  - with the branch's CSS;
  - with the CSS bundle built from `fa31fe0` (`git archive fa31fe0` into `/tmp/fry72-review/old`, then `vite build`), served in place of the branch's by a browser route.
- **Result.** The screenshot diff between the two runs is empty in all four states. Among the computed values, only the `.visually-hidden` elements differ (`clip` → `clip-path: inset(50%)`), and they stay 1 × 1 px, absolute and overflow hidden.

## Request and replies, clause by clause

| Clause | Built | Status |
| --- | --- | --- |
| "simply adding lint to CSS" | `pnpm lint` = `eslint . && stylelint "src/client/**/*.css"`, using `stylelint.config.mjs` | same |
| Ticket: `var(--ink)` defined or replaced, the assistant shows the intended colour | `assistant.css` `.thread__card` now uses `color: var(--indigo)`. Computed `rgb(42, 30, 92)`, which is `#2A1E5C` in the design source | same |
| Ticket: Ajustes labels for duração and fuso use a rule that exists and match the capture | Both labels are `class="field__label"`, 15 px, weight 700, `rgb(42, 30, 92)`, with 4 px to the select, as in captures 18 and 36 | same |
| Ticket: `assistant-mark` defined once, in a stylesheet that `brand.tsx` imports | Only `src/client/common/brand.css` defines it, and `brand.tsx:2` imports `./brand.css`. No other `.assistant-mark` rule remains, so moving it does not change the cascade order | same |
| Ticket: `desktop-month.css:257` uses `var(--lilac)` | Yes. The computed colour stays `rgb(124, 92, 255)` (e2e) | same |
| Ticket: `pnpm lint` runs Stylelint over `src/client/**/*.css`, and CI fails when it fails | CI Gate 2 runs `pnpm format:check && pnpm lint` (`ci.yml:41`) | same |
| Ticket: an undefined custom property in any stylesheet fails `pnpm lint`, naming the file and line | Probe 1: it fails in `styles.css`, in a nested feature file and inside `@media`, with `file`, `line:col` and the property, and exits 2 | same |
| Ticket: rules for real errors only (unknown properties, invalid values, duplicate selectors, undefined custom properties) | The config holds only `stylelint-config-recommended` and the plugin rule | same |
| Q1 "Your list (Recommended)": Must never rows 1-3 | Row 1: the four states are pixel-identical to `fa31fe0`, and the e2e checks hold for week, month, banner and mark. Row 2: the visually-hidden helper stays 1 × 1 px and clipped. "Sua resposta" is still the reply field's accessible name, and the announcer and "Outro dia…" e2e tests pass. Row 3: config, plus the repo test that a style-only sample gives no warnings | same |
| Q2 "Keep it on (Recommended)": `no-descending-specificity` stays on | It is on through the recommended config. The two rules were reordered, and their computed values are unchanged (14 px, 700, 4 px; 8 px and 10 px dots) | same |

## Must never, on every path

- **Row 1, a fix changes a screen.** The bundle diff is limited to: the `.thread__card` colour (before, invalid at computed time, so it inherited indigo; now indigo); the `.assistant-mark` move (one rule, same declarations); two reorders where the higher-specificity rule shares no property with a same-specificity rival; `clip` → `clip-path`; and `--lilac`, which equals the literal. The pixel diffs are empty.
- **Row 2, hidden text exposed.** All `.visually-hidden` elements in the four states measure 1 × 1 px with `clip-path: inset(50%)`. The accessible-name and announcer e2e tests pass.
- **Row 3, style preferences fail lint.** The config extends only `stylelint-config-recommended`. No formatting or naming rules are added.

## Capture inventories

The running screen is the branch build on the e2e server, with the test data that each e2e test seeds.

### 10-varias.png (phone, 390 × 844)

| Thing drawn | Status | Running screen |
| --- | --- | --- |
| Agenda behind the dimmed sheet: siso logo, settings button, "Segunda, 30 de novembro", the top of "Hoje" | same | |
| Sheet handle | same | |
| "Assistente" title, round close button with X | same | |
| Request bubble, indigo with white bold text on 2 lines | same | |
| Assistant mark: round indigo disc, yellow star, 32 px | same | 32 × 32, `rgb(42, 30, 92)`, radius 50% |
| "Qual consulta?" heading | same | |
| "Encontrei duas com esse nome." muted | same | |
| Card 1: "Juliana Rocha" bold, "Quinta, 3 dez · 11:30", ocre dot with "Odonto Centro" muted | same | dot 8 × 8 px |
| Card 2: "Juliana Moraes", "Quinta, 3 dez · 16:00", lilac dot with "Clínica Bela Vista" | same | |
| Card text colour indigo `#2A1E5C` | same | `rgb(42, 30, 92)` |
| Card white background, light lilac border, 24 px radius, 12/16 padding, gap between cards | same | |
| "Nenhuma destas" underlined link | same | |
| Image button left of the reply box | differs (approved) | No image button. The design README says the built bar has none (AD-033) |
| Reply box "Ou escreva a resposta" | same text; differs in width (approved) | Starts at the left margin, because the image button is gone |
| Round lilac send button with arrow | same | |
| Everything fits in the window, with empty space above the reply row | same | |

### 28-desktop-varias.png (desktop, 1440 × 900)

| Thing drawn | Status | Running screen |
| --- | --- | --- |
| siso logo | same | |
| View switch "Hoje / Semana", with Semana selected | differs | "Semana / Mês", with Semana selected. Identical at `fa31fe0`, so it predates this branch (the desktop month, FRY-69) |
| Arrows and "30 nov – 5 dez" | same | |
| Assistant bar: mark and placeholder "Peça ao assistente. Ex.: marcar Pedro na quinta às 15h no Odonto Centro" | same | |
| Now card: "Agora 10:00 – 11:00", "Carlos Lima", "Clínica Bela Vista", Ligar, WhatsApp | same | |
| "DEPOIS, HOJE" list: Juliana Rocha, Marcos Pereira, Beatriz Alves with dots | same | |
| Seg 30 · hoje column, 5 cards | same | |
| Ter 1: "Paulo Mendes" on one line | differs | "Paulo / Mendes" wraps onto 2 lines, which pushes Renata Costa down. Identical at `fa31fe0`, so it predates this branch |
| Qua 2 "Livre" dashed | same | |
| Qui 3: Tiago Nunes, Lúcia Freitas | differs (data) | It also shows Juliana Rocha 11:30 and Juliana Moraes 16:00: the two appointments the panel lists are in the week, and the drawing leaves them out |
| Sex 4 column cut off by the panel | same | |
| Panel: "Assistente", close button, request bubble on 2 lines | same | |
| Mark, "Qual consulta?", "Encontrei duas com esse nome." | same | |
| Two cards, with name, date and time, dot and place, indigo text | same | `rgb(42, 30, 92)` |
| "Nenhuma destas" | same | |
| Image button left of the reply box | differs (approved) | None (AD-033) |
| Reply box and send button | same | Box wider, as above |

### 18-ajustes.png (phone, 390 × 844)

| Thing drawn | Status | Running screen |
| --- | --- | --- |
| "< Agenda" back link | same | |
| "Ajustes" title | same | |
| "LOCAIS" eyebrow | same | |
| Workplace rows: dot, name, "Arquivar" link (Bela Vista, Odonto Centro, Jardins) | same | |
| Workplace row height: 48 px pitch | differs | 44 px pitch, so everything below sits 12 px higher. Identical at `fa31fe0`, so it predates this branch |
| "Nome do novo local" input and lilac "Adicionar" | same | |
| "AGENDA" eyebrow | same | |
| "Duração padrão" label, 15 px, 700, indigo | same | `field__label`, 15 px, 700, `rgb(42, 30, 92)` |
| Label to select spacing (about 14 px between baseline and box) | same | 4 px gap, as `.field--small` sets |
| "60 min" select with chevron, 48 px | same | |
| "Vale para as próximas consultas." hint | same | |
| "Fuso horário" label, 15 px, 700 | same | Same rule |
| "Brasília (GMT-3)" select | same | |
| Hint "Só muda o que é "hoje" e "agora". Horários marcados não mudam." on 2 lines | same | |
| "CONTA", "Você entra com sua conta Google.", red outlined "Sair de todos os aparelhos" | same | |
| Everything fits in the window | same | |

### 36-desktop-ajustes.png (desktop, 1440 × 900)

| Thing drawn | Status | Running screen |
| --- | --- | --- |
| Header: siso logo, "Cancelados" link, "+ Agendar" indigo pill, settings button | same | |
| "< Agenda", "Ajustes" in the centred column | same | |
| "LOCAIS" card, rows with dot, name, "Arquivar" | same | |
| Workplace row height: 48 px pitch | differs | 44 px pitch. Identical at `fa31fe0`, so it predates this branch |
| Input and "Adicionar" | same | |
| "AGENDA", "Duração padrão" label 15 px 700, full-width select, hint | same | |
| "Fuso horário" label, select, hint on one line | same | |
| "CONTA" card with "Sair de todos os aparelhos" | same | |
| Everything fits in the window | same | |

## Findings

No probe confirmed a problem with behaviour.

`differs` rows (none caused by this branch: each is pixel-identical with the CSS from `fa31fe0`):

- 28-desktop-varias: the view switch reads "Semana / Mês", where the capture has "Hoje / Semana".
- 28-desktop-varias: "Paulo Mendes" wraps onto 2 lines in the Ter 1 column.
- 28-desktop-varias: Qui 3 also shows the two Julianas the panel lists, which the drawing leaves out (data).
- 18-ajustes: workplace rows are 44 px apart, against 48 px in the capture.
- 36-desktop-ajustes: workplace rows are 44 px apart, against 48 px in the capture.

**Probe 1** (`/tmp/fry72-review/probe1`, a copy of `package.json`, `stylelint.config.mjs` and `src/`, with the repo's `node_modules` linked). It checks the Done-when line "fails … naming the file and line".

Input:
- `var(--nope-root)` appended to `styles.css`;
- `var(--nope-media)` inside `@media` in `features/deep/nested/x.css`;
- `var(--week-column-min)`, which is declared in `agenda.css`, used in another feature file.

Returned, exit 2:
```
src/client/styles.css  582:14  ✖  Unexpected custom property "--nope-root" ...
src/client/features/deep/uses-other-file.css  2:14  ✖  Unexpected custom property "--week-column-min" ...
src/client/features/deep/nested/x.css  7:27  ✖  Unexpected custom property "--nope-media" ...
```
Works as specified.

## Notes

- The `--ink` fix changes no pixel: the old declaration was invalid at computed time and inherited indigo from its parent. The new value makes the colour explicit.
- A custom property declared in one feature stylesheet and used in another fails lint (probe 1, `--week-column-min`), although the browser would resolve it. This matches criterion 2 ("that file nor `styles.css`"), but an agent may be surprised by it.
- `var(--x, fallback)` with an undefined `--x` passes lint. The plan approves this as out of scope.
- `pnpm lint` chains with `&&`, so when ESLint fails, Stylelint does not run and its errors appear only on the next run.
- Criterion 7 calls the reply label "resposta". Its text is "Sua resposta" (`label[for="resposta"]`), and that is still the field's accessible name.
- `plan.md` has an uncommitted edit (`**Review:** sent at e77ab16`).
- The old `.running.png` captures differ from today's build in places this branch does not touch, such as the gap before the card's place text. They are stale and were not used as the baseline. The baseline is the `fa31fe0` CSS.
- The e2e assertions use CSS-class locators (`.week__day`, `.thread__dot`, `.assistant-mark`). The plan marks this as open in FRY-71.
