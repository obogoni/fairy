verified_sha: 604a03be4a24c3d19a9a066868065aeff55fd18e
fix_pass_sha: 4af358d402616a543bcceba019859c5838b3ad4e

# Review: styling with Siso enforced by lint (FRY-71)

**Verdict:** the build does what the request and the plan ask, with one small gap. The toast is pixel-identical to all six captures, and so is every other baseline. Lint fails on what criteria 9 to 12 name. The ADR, the conventions, the design README and the 12 follow-up tickets are all there. One probe found a gap: a `md:` variant on a legacy class (`md:agenda__head`) passes lint even though nothing styles it (criterion 11). One example in criterion 9 (`text-14` → fail) contradicts door 3 and Q2, and the build follows Q2.

## How it was checked

- **Request and replies:** I read the ticket's Goal, Problem, Options, Suggested approach and Done when, and Q1 to Q7 in `## Answers`, against the diff `facb833..604a03b`. Nothing was uncommitted.
- **Screens:**
  - I ran `pnpm build`, then `pnpm screens`: 79 passed, 2 skipped, and no baseline file changed.
  - Playwright's `maxDiffPixels: 0` still allows a per-pixel colour threshold. So I shot the six captures again from the running built app (port 3107, throwaway e2e database `fairy_e2e_wt_gardening_fry_71_tailwind`, Docker browser 1.65.1). I used a scratch Playwright config (`/tmp/fry71-scratch/pw.config.ts`) that writes to `/tmp/fry71-scratch/shots`.
  - The failed and refused states come from the screens spec's own browser stub: the undo's PATCH is answered with 500 or 404. No real data was touched.
  - Each shot was compared to its baseline with no tolerance (`/tmp/fry71-scratch/cmp.py`, PIL `ImageChops.difference`). All six are identical: the difference image is empty. The aria YAML snapshots are identical too.
- **Criterion 4:** commit `dfdb039` adds the two new states' baselines while `toast.css` still exists. The converted toast in `cb4006e` reproduces them exactly.
- **Built CSS** (`dist/client/assets/index-Df0Phef5.css`):
  - No Preflight: no `file-selector-button` and no Tailwind `base` rules. The `@layer base,components;` declaration is empty.
  - Only the utilities in use are generated. `text-15` emits font-size only, so the button's line height is unchanged.
- **Lint:** `pnpm lint` passes (eslint and stylelint), and `tests/repo/siso-lint.test.ts` passes (29 tests).
- **Rewrites:** I read the 9 concatenation rewrites (`sheets.tsx`, `assistant.tsx`, `desktop-month.tsx`, `month-view.tsx`, `parts.tsx`) case by case against the old template strings. Each produces the same class string for every input.
- **Linear:** FRY-78 to FRY-89 exist once each, with labels `gardening` (11) and `ui` (FRY-89).

## Findings

**F1: a variant on a legacy class passes lint, though nothing styles it (criterion 11).**

- Probe: `/tmp/fry71-scratch/probe.mjs` lints snippets with the `better-tailwindcss/*` rules and settings that the repo's ESLint config resolves for `src/client/features/agenda/toast-view.tsx`.
- Input: `<p className="md:agenda__head" />`. Output: `PASSES`, no finding.
- Tailwind generates no `md:agenda__head`, and `.agenda__head` in `agenda.css` does not match the class `md:agenda__head`. So the class styles nothing, which is the silent failure criterion 11 exists to catch.
- Cause: `no-unknown-classes` applies the anchored `ignore` pattern (`^agenda__head$`) after stripping the variant. A legacy name is therefore allowed under any variant.
- This matters most while stylesheets are being converted: an agent that writes `md:` before a legacy class gets nothing on screen and nothing from lint.

**F2: criterion 9's example `text-14` → fail does not hold. It conflicts with door 3 and the Q2 reply.**

- Probe: same harness. Input: `<p className="text-14" />`. Output: `PASSES`.
- The theme defines `--text-14: 14px`, because 14 px is in use today (`sheets.css`, `agenda.css` ×9, `assistant.css` ×3). Door 3 and Q2 ("Today's values (Recommended)") require every font size in use.
- The build follows the reply, and the repo test replaced the example with `text-19`. The plan's example is the error and should be corrected. This is a plan fix, not a code fix.

**Capture rows:** no row differs (tables below).

## Capture inventories

Running screen: the built app at the capture's size (phone 390×844, desktop 1440×900, device scale 2), shot in the same Docker browser. Every row below is also confirmed by a zero-tolerance pixel comparison of the whole picture.

### cancelada-screens-phone (390×844)

| Thing drawn | Result |
| --- | --- |
| Header: tooth mark, "siso", settings button | same |
| "Segunda, 30 de novembro", "Hoje", "Cancelados (1)" link | same |
| Segmented control Hoje / Semana / Mês, Hoje selected | same |
| Now card: "Agora" pill, "10:00 – 11:00", "Carlos Lima", "Clínica Bela Vista", Ligar and WhatsApp buttons, lilac fill, radius | same |
| "DEPOIS" eyebrow | same |
| Rows 14:00 Marcos Pereira (dot, Consultório Jardins, call and chat icons) and 15:30 Beatriz Alves ("sem telefone"): row height, spacing | same |
| "Mais cedo: 08:30 Ana Souza" / "Ver" outlined bar | same |
| Toast box: indigo fill, 22 px radius, 20 px side insets, 96 px above the bottom, left padding 18 px, right 10 px | same |
| Toast text "Consulta de Juliana Rocha cancelada. O horário ficou livre.": white, 15 px, 1.35 line height, wraps to 2 lines | same |
| "Desfazer" button: sun fill, indigo bold 15 px, 22 px radius, 44 px tall, vertically centred | same |
| Bottom bar: "Peça ao assistente" / "Escreva ou cole do WhatsApp", sparkle, "+" button | same |
| What fits: toast sits above the bottom bar, nothing clipped | same |

### cancelada-screens-desktop (1440×900)

| Thing drawn | Result |
| --- | --- |
| Top bar: logo, Semana / Mês, arrows, "30 nov – 5 dez", "Cancelados", "+ Agendar", settings | same |
| Assistant bar with placeholder and "Enviar" | same |
| Now card (Carlos Lima) and "DEPOIS, HOJE" list (14:00, 15:30) | same |
| Week columns: Seg 30 · hoje with 4 cards; Ter 1 to Sáb 5 with "Livre" dashed slots | same |
| Toast: centred horizontally, 32 px from the bottom, 24 px radius, shadow `0 12px 32px` indigo 30 % | same |
| Toast text on one line (nowrap), 22 px left padding, 16 px gap | same |
| "Desfazer" button: 18 px horizontal padding, sun, bold indigo | same |
| What fits: toast clear of the week grid, single line | same |

### desfazer-nao-confirmado-screens-phone (390×844)

| Thing drawn | Result |
| --- | --- |
| Header, date, "Hoje", "Cancelados (1)" | same |
| Segmented control, now card, DEPOIS rows, "Mais cedo" bar | same |
| Toast box: indigo, 22 px radius, insets and padding as above, taller for 3 lines | same |
| Text "Não conseguimos confirmar. Confira a conexão e tente de novo." on 3 lines, white 15 px | same |
| "Tentar de novo" button: sun, bold indigo, 44 px, no wrap (shrink-0) | same |
| Bottom bar with assistant and "+" | same |
| What fits: toast above the bottom bar | same |

### desfazer-nao-confirmado-screens-desktop (1440×900)

| Thing drawn | Result |
| --- | --- |
| Top bar, assistant bar, now card, DEPOIS list, week columns | same |
| Toast centred, wider for the longer text, shadow, 24 px radius | same |
| Text on one line, "Tentar de novo" button at right | same |
| What fits: one line, inside the window | same |

### desfazer-recusado-screens-phone (390×844)

| Thing drawn | Result |
| --- | --- |
| Header, date, "Hoje", "Cancelados (1)", segmented control, now card, rows, "Mais cedo" bar | same |
| Toast box with no action: indigo, 22 px radius, 10 px right padding | same |
| Text "Esta consulta já tinha mudado. Confira como ela está agora." on 2 lines, white 15 px | same |
| Bottom bar | same |

### desfazer-recusado-screens-desktop (1440×900)

| Thing drawn | Result |
| --- | --- |
| Top bar, assistant bar, now card, DEPOIS list, week columns | same |
| Toast centred, no button, text on one line, 22 px left and 10 px right padding, shadow | same |
| Vertical position: shorter box, bottom edge 32 px from the foot | same |

## Notes

- Request "Done when: Siso's tokens … in Siso in Claude Design" is not built here. Q5 ("Drop it from this ticket") approves that, and FRY-89 carries it.
- Must never "Siso's values are defined in two places": `styles.css` `:root` aliases the theme, but the legacy stylesheets still hold raw hex (`#ffffff` ×63 and others). Criterion 3 ("no other stylesheet changes") allows this until each conversion ticket.
- Door 3 ("every radius in use today"): `border-radius: 50%` is in use and has no theme value. On square elements `rounded-pill` (999 px) draws the same, but a non-square 50 % has no equivalent. That is a question for the conversion ticket that meets it.
- `max-md:p-4` passes lint. It is derived from the only breakpoint, so I count it as inside Siso, not a gap.
- Lint correctly fails on `sm:`, `max-lg:`, `bg-black`, `border-red-500`, `drop-shadow-md`, `text-shadow-lg`, `inset-shadow-sm`, and on class strings in a `classes` or `className` variable, `clsx()` and a ternary (same probe).
- `desktop-month.tsx` declares `const dayClass` between two import statements. It works because imports hoist, but it reads oddly.
- The ADR's "Lint time: about 7 s" was not measured here. The whole `pnpm lint` (eslint over the repo plus stylelint) took 25 s wall time on this machine.
- The undo paths keep their behaviour. `Toast` passes `disabled={busy}` and the same `undo` and `change.retry` handlers, roles stay `status` and `alert`, and the texts are unchanged.
- The legacy allow-list reads selectors by regex. It would misread a nested rule that follows a declaration with no `;`, but there is no such CSS today.
- Playwright's screenshot check allows a per-pixel colour threshold (default 0.2) despite `maxDiffPixels: 0`. The zero-tolerance comparison above shows the toast needed no slack.
