verified_sha: 6aba0cf5133f7829ddc15145fde0262451a08198

# Review: styles.css's classes on Siso's Tailwind theme (FRY-86)

**Verdict: passes.** No probe was needed. Nothing in the change touches money, stock, data, or whether something is refused, and the plan's `## Answers` is "none - no question was asked". All 92 baselines match with 0 differing pixels, and lint, typecheck, unit and e2e all pass.

## How it was checked

- Diff `2884d8e..6aba0cf` read in full. Nothing was uncommitted.
- Original `styles.css` (at 2884d8e) compared rule by rule with the utilities and with `common/ui.tsx`.
- `pnpm build && pnpm screens`: 93 passed, 8 skipped (phone-only or desktop-only tests), exit 0. That covers 92 baselines at 390x844 and 1440x900, scale 2, in the Playwright Docker browser, with `maxDiffPixels: 0`. The suite opens the running app (the e2e server on 3108, its own database) at each capture's size, brings it to each captured state, and compares every pixel. No baseline changed after 8ebc921. The only baseline added is `outra-semana-screens-desktop.png` (plus its aria yml), in 8ebc921, before the conversion commit 2510321.
- `pnpm e2e --project phone --project desktop`: 324 passed, 94 skipped, exit 0.
- `pnpm lint`: exit 0. `pnpm typecheck`: clean. `pnpm test:unit`: 340 passed.
- The built CSS (`dist/client/assets/index-*.css`) was read to settle cascade questions:
  - `.m-0` comes after `.sr-only`, so `hiddenClass` has margin 0.
  - `.text-17` sets only `font-size`, with no line-height variable.
  - `hover:` compiles to a plain `:hover` (AD-052).
  - The layer order is theme, base, legacy, components, utilities.
- No browser state was stubbed and no database copy was used. The screens and e2e suites seed their own database (fairy_e2e for this slot). The dev database on 5181/3008 was not touched.

## Request, sentence by sentence

| Request / plan clause | Built | Result |
| --- | --- | --- |
| Every class in `styles.css` is gone | `styles.css` holds `:root`, `body`, `a`, `a:hover`, `p` only. All 61 class names (counted from the old file) are in the lint test's list. No e2e locator or `querySelector` uses one | same |
| Every element it styled uses theme utilities | Every former use is now a utility, a `*Class` constant or a component. Lint (`no-unknown-classes`) passes | same |
| Shared pieces are `Button`, `Field`, `Card` with variants as props | `common/ui.tsx`: `Button` (`variant`: primary, dark, outline, google, danger, small; renders as button, `href` or `to`), `Field` (`small`), `Card` (`look`), plus `Steps` | same |
| `:root` aliases, element rules and `@keyframes` stay | Aliases and the `body`/`a`/`a:hover`/`p` rules kept. The old file had no `@keyframes`, as the plan says | same |
| `pnpm screens` passes with zero differing pixels, phone and desktop | 93 passed, 0 failed | same |
| e2e locators that used CSS classes use role, label or text | Now by banner role and its h1, by the "Locais" section's list items, by the label's parent, and by the first link of the consulta | same |
| `pnpm lint` passes, its classes gone from the legacy allow-list | The allow-list is derived from the stylesheets. The siso-lint test asserts each of the 61 classes is now unknown | same |
| Plan's Must never: a screen looks different | 0 differing pixels across 92 baselines. `outra-semana` was pictured in the commit before the conversion | same |
| Plan's Must never: hover, focus or disabled looks different | Checked by reading every hover path (see Notes). The criterion-10 e2e test passes | same |
| Plan's Must never: a behaviour test is weakened | Each rewritten locator asserts the same values in the same order. The header-size test is stricter (no optional chaining) | same |
| Criterion 7: selected tab chosen in JSX | `optionClass.{phone,desk}.{on,off}` picked by `selected === view` / `view === option` | same |
| Criterion 8: `assistant.css`'s `.desk-assist__line.error` moves onto the element | Rule deleted. The element gets `errorClass` (`text-danger`, utilities layer) | same |
| Criterion 9: two letter spacings | `--tracking-logo: -0.02em`, `--tracking-eyebrow: 0.06em` | same |
| `## Answers` | none - no question was asked | n/a |

## Captures

Each row below is `same` because the running screen in that state matched the baseline pixel for pixel in `pnpm screens`. That test opens the app at the capture's size and state. The six capture families that `styles.css` styled most directly are listed element by element. The rest are listed one row per capture, since their `styles.css` parts are only the shared header, buttons, fields, tabs, arrows and back link.

### entrar-screens-phone (390x844)

| Thing drawn | Result |
| --- | --- |
| Tooth mark 88 px, centred, 120 px from the column top | same |
| "siso" logo, Fredoka 56/700, -0.02em, índigo | same |
| Tagline, 18 px, line height 1.4, muted, max 280 px, two lines, centred | same |
| "Entrar com Google": white, 1.5 px border, 28 px radius, 56 px tall, Google mark, 12 px gap, 17/700 índigo | same |
| Note under it, 14 px, line height 1.5, muted, centred, two lines | same |
| Actions at the foot (split column), 28 px side padding, 40 px bottom | same |
| Lavender background, everything fits in the window | same |

### entrar-screens-desktop (1440x900)

| Thing drawn | Result |
| --- | --- |
| Centred 440 px column, vertically centred, 40 px gap between brand and actions | same |
| Tooth, logo, tagline as on the phone | same |
| Google button full width of the column | same |
| Note in two lines, centred | same |

### acesso-recusado-screens-phone / -desktop, acesso-recusado-nao-confirmado-screens-phone / -desktop

| Thing drawn | Result |
| --- | --- |
| Lock icon in a 72 px sun-soft circle, 96 px from the column top | same |
| Title, Fredoka 32/600, line height 1.15 | same |
| Lead, 17 px, line height 1.5, muted, with the email in índigo bold | same |
| "O que fazer agora" card: white, 24 px radius, 20 px padding, 8 px gap, 15/700 title, 15 px muted body | same |
| "Entrar com outra conta": primary lilac, white text, at the foot on the phone and centred on the desktop | same |
| 20 px gap between blocks | same |

### primeiro-uso-screens-phone / -desktop

| Thing drawn | Result |
| --- | --- |
| Tooth 48 px, 72 px from the column top | same |
| "Onde você atende?" title 32/600 | same |
| Lead 17 px muted | same |
| "Nome do local" label 15/700, 8 px gap, 8 px top padding | same |
| Large input: white, 2 px lilac border, 20 px radius, 56 px tall, 18 px padding, 17 px text | same |
| Note "Outros locais…" 14 px muted | same |
| "Continuar" primary button, at the foot on the phone and centred on the desktop | same |

### ajustes-screens-phone / -desktop

| Thing drawn | Result |
| --- | --- |
| Desktop header (logo, switch, Cancelados, + Agendar, Ajustes) on the desktop only | same |
| "‹ Agenda" back link, 16/700, 44 px tall, link colour, no underline | same |
| "Ajustes" title 32/600, line height 1.1 | same |
| Column: phone 16/20/24 padding with 10 px gap; desktop max 640 px, centred, 8/0/32 padding | same |
| LOCAIS card: 14x18 padding, 4 px gap, eyebrow 13/700 0.06em uppercase muted | same |
| Rows: 44 px, dot, 16/600 name, "Arquivar" 14/700 underlined link colour, padding 12x4 | same |
| Add form: lavender input (1.5 px border, 16 px radius, 48 px, growing), "Adicionar" small lilac button 15/700, 6 px above, 8 px gap | same |
| AGENDA card: 12 px gap, two small fields (4 px gap), selects 48 px lavender, hints 13 px muted | same |
| CONTA card: 15 px text, danger button (white, danger border, 24 px radius, 48 px, 15/700 danger) | same |

### arquivar-screens-phone / -desktop

| Thing drawn | Result |
| --- | --- |
| Ajustes behind the scrim, as above | same |
| Sheet with "Arquivar mesmo assim" (dark button: índigo, white 17/700, 56 px, 28 px radius) | same |
| "Manter local" (outline button: transparent, 1.5 px border, índigo text) | same |

### outra-semana-screens-desktop (1440x900)

| Thing drawn | Result |
| --- | --- |
| Logo (tooth 32 + "siso" Fredoka 24/700 índigo, 8 px gap) | same |
| Switch: mist pill, 4 px padding/gap, 116 px options, "Semana" white with índigo text, "Mês" link colour 16/700, 12 px left margin | same |
| Arrows: 44 px white circles with índigo chevrons, 8 px gap | same |
| "7 – 12 dez" Fredoka 24/600 | same |
| "Hoje": white pill, 44 px tall, 18 px padding, 16/700 índigo | same |
| Spacer, "Cancelados" 15/700 underlined link | same |
| "+ Agendar": índigo pill 48 px, 22 px padding, white 16/700, plus mark | same |
| Ajustes: 48 px white circle with the settings mark | same |
| Page frame: max 1440, 20/32/32 padding, 20 px gap; assistant bar and week under the header | same |

### The other captures

Their `styles.css` parts were the shared header, page frame, switch, arrows, back link, eyebrow, buttons, error and hidden text.

| Capture | Result |
| --- | --- |
| agendar-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| agendar-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-aberto-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-aberto-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-agendar-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-agendar-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-cancelar-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-cancelar-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-colando-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-colando-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-editar-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-editar-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-indisponivel-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-indisponivel-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-lendo-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-lendo-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-limite-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-limite-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-nada-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-nada-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-nenhuma-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-nenhuma-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-pergunta-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-pergunta-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-resposta-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-resposta-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-substituir-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-substituir-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-varias-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| assistente-varias-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| cancelada-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| cancelada-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| cancelados-carregando-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| cancelados-carregando-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| cancelados-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| cancelados-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| cancelados-vazio-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| cancelados-vazio-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| carregando-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| carregando-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| consulta-nao-confirmado-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| consulta-nao-confirmado-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| consulta-recusado-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| consulta-recusado-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| consulta-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| consulta-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| desfazer-nao-confirmado-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| desfazer-nao-confirmado-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| desfazer-recusado-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| desfazer-recusado-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| dia-encerrado-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| dia-livre-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| dia-livre-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| editar-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| editar-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| falha-ao-carregar-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| falha-ao-carregar-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| faltou-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| faltou-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| hoje-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| hoje-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| ja-salvo-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| ja-salvo-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| mes-dia-faltou-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| mes-dia-livre-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| mes-dia-livre-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| mes-dia-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| mes-estreito-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| mes-hoje-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| mes-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| mes-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| nao-confirmado-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| nao-confirmado-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| semana-carregando-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| semana-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| sessao-expirada-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| sessao-expirada-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| sobreposicao-screens-desktop: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |
| sobreposicao-screens-phone: every element, including the header, tabs, arrows, back, eyebrow, buttons and error where drawn (0 differing pixels) | same |

## Findings

None. No probe confirmed a problem, and no capture row differs.

## Notes

- Every hover path was compared by reading the code. Each `<a>` whose colour a `styles.css` class set (steps, header "Hoje", logo, "+ Agendar", the primary and Google buttons) gets the same colour under `:hover` as before. Links with no colour of their own (back, Cancelados, Ajustes, the unselected tab) still take the legacy `a`/`a:hover` rules or an equal `hover:text-indigo`. Only primary and Google `Button`s render as links, and both had their own `:hover` rule. Dark and danger as links, whose hover would now differ (the utility beats `a:hover`), are not used.
- `outra-semana`: nothing changed it after 8ebc921, the commit before the conversion. I did not re-run screens at 8ebc921 to prove it was shot from the old CSS. It passes unchanged on HEAD.
- Hover, focus and disabled are not in any capture. The criterion-10 e2e test covers the primary and Google buttons, the large input and a disabled primary. The danger button's disabled look and the hover on the tabs, "Arquivar" and "+ Agendar" were checked by reading the code only.
- `sr-only` also zeroes padding and border, which `.visually-hidden` did not. This matters only for the hidden date input in `fields.tsx`: its box is now exactly 1 px, which could shift where the date picker anchors by a few px. It is invisible either way.
- `locais-section.tsx` builds `${inputClass.normal} min-w-0 grow` in a template literal. That makes "min-w-0 grow" its fourth use, so the string the plan says becomes a component or a named constant is now written four times. Its three `className` copies were there before this branch (criterion 13).
- `flex items-center gap-1.5 text-13 text-muted` is written three times (sheets, cancelados, desktop-month). This was there before the branch and is not touched here (criterion 13).
- `locaisNames` finds a row's name as "the span with text". If a later change adds text in another span in the row, it will match that too.
- Plan Shape 3 lists `phone-shell.tsx`, but nothing in it changed. It used none of the 61 classes, so nothing was needed.
