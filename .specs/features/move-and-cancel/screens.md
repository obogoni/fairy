# Move and cancel screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 1

Pictures retaken by this sub-agent on 2026-12-15 against the built app (`pnpm build`, then
`E2E_DATABASE=fairy_e2e_wt_feat_fry_43_move_and_cancel node scripts/e2e-server.mjs 3102`), with
`node .specs/features/move-and-cancel/pictures.mjs 3102`: 390 × 844 and 1440 × 900 windows, scale 2,
clock fixed on Monday 30 Nov 2026 10:20 São Paulo, `POST /assistant/turns` answered by the script's
route stub as the Walked line says. Measurements are CSS px (picture px / 2).

Applied from `## Differences from the source`: today's phone block and today's "Faltou" row (13, 31),
no image control beside the reply box or in the desktop bar (10, 11, 28, 29, 30), three day chips
(12, 30), today's edit line with no bold (12, 30).

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/10-varias.running.png` | `captures/10-varias.png` | diverges | 3 rows differ |
| `captures/11-nenhuma.running.png` | `captures/11-nenhuma.png` | diverges | 1 row differs |
| `captures/12-editar.running.png` | `captures/12-editar.png` | diverges | 2 rows differ |
| `captures/13-cancelar.running.png` | `captures/13-cancelar.png` | diverges | 4 rows differ |
| `captures/28-desktop-varias.running.png` | `captures/28-desktop-varias.png` | diverges | 4 rows differ |
| `captures/29-desktop-nenhuma.running.png` | `captures/29-desktop-nenhuma.png` | diverges | 2 rows differ |
| `captures/30-desktop-editar.running.png` | `captures/30-desktop-editar.png` | diverges | 3 rows differ |
| `captures/31-desktop-cancelar.running.png` | `captures/31-desktop-cancelar.png` | diverges | 5 rows differ |

### `captures/10-varias.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| backdrop: Hoje page dimmed, logo `siso`, settings button, `Segunda, 30 de novembro`, `Hoje` cut by the sheet | same | |
| sheet: rounded top at y 112, grab handle centred, white-violet fill, full width | same | |
| sheet header: `Assistente` heavy display type left, round white close `×` right | same | |
| dentist bubble: dark navy, full width, white bold `Remarcar a Juliana de quinta para sexta, mesmo horário` on two lines | same | |
| assistant row: navy round avatar with yellow sparkle, `Qual consulta?` heavy display type beside it | same | |
| subtitle `Encontrei duas com esse nome.` grey, indented under the heading | same | |
| choice cards: two white cards, violet hairline border, rounded, indented to the heading, 10.5 px apart; each name bold, `Quinta, 3 dez · 11:30` / `· 16:00` regular, dot + workplace grey | differs | each card 94 px tall instead of 90 (2 px more padding above the name and below the workplace), and the first card starts 18 px under the subtitle instead of 16 |
| workplace dot on each card: Odonto Centro ochre, Clínica Bela Vista violet | differs | dot 10 px instead of 8, and the workplace name starts 4 px further right (text at x 97 instead of 93) |
| `Nenhuma destas`: violet semibold link, underlined, left aligned with the cards | differs | link sits 2 px lower, and its underline is drawn 3 px below the text (under the descenders) where the capture's runs against the baseline |
| reply row: pill box `Ou escreva a resposta` and violet round send button `→` at the bottom | same | without the image button the box starts at the left margin (AD-033) |
| no image button beside the reply box | same | AD-033 |

### `captures/11-nenhuma.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| backdrop: Hoje page dimmed, logo, settings, `Segunda, 30 de novembro`, `Hoje` cut by the sheet | same | |
| sheet: rounded top, grab handle, `Assistente` and close `×` | same | |
| `MENSAGEM COLADA` small caps label, grey, letter-spaced | same | |
| pasted message card: white, violet hairline, rounded, not full width (ends at x 349), `Oi, aqui é a Teresa. Vou precisar desmarcar a` / `de amanhã, desculpa` on two lines | same | |
| assistant row: avatar with sparkle and `Qual consulta?` heavy display type | same | |
| body `Não encontrei consulta marcada com esse` / `nome nas próximas 6 semanas. Escreva o` / `nome como está na agenda.` grey, three lines, indented | same | |
| `Procurar na agenda`: violet semibold link, underlined, indented with the body | differs | link sits 2 px lower, and its underline is drawn 3 px below the text (under the descenders) where the capture's runs against the baseline |
| reply row: pill box `Nome do paciente`, violet send button | same | without the image button the box starts at the left margin (AD-033) |
| no image button beside the reply box | same | AD-033 |

### `captures/12-editar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| full-screen page, white-violet fill, no agenda behind it | same | |
| header: `Editar consulta` heavy display type left, round white close `×` right | same | |
| banner: lavender rounded box, full width, 64 px tall; navy round avatar with yellow sparkle, `Remarcação pedida na` / `mensagem. Confira e salve.` on two lines, `Ver conversa` violet underlined link on the right, vertically centred | differs | the box starts 2 px lower (22 px under the title instead of 20), and `Ver conversa` ends 16 px from the box's right edge instead of 12 |
| `Paciente` bold label, field `Juliana Rocha` (white, hairline, rounded, 52 px tall) | same | |
| `Telefone (opcional)` label (opcional grey), field `(11) 90000-0002` | same | |
| `Dia` label; chips `Hoje`, `Amanhã` (white outline), `Sex, 4 dez` (navy filled, white bold) | same | three chips (AD-040) |
| `Início` field `11:30` with clock icon, `Duração` select `60 min` with chevron, side by side, equal widths | same | |
| `Local` label; chips `● Clínica Bela Vista`, `● Odonto Centro` (navy filled, yellow dot), second row `● Consultório Jardins` (teal dot) | same | |
| vertical rhythm between form groups (banner → Paciente → Telefone → Dia → Início/Duração → Local) | differs | each gap 2 px larger: field bottom → next label 20.5 px instead of 18.5 (banner → `Paciente` 20 instead of 18), so `Dia` sits 8 px lower than in the capture. Today's edit form (`docs/design/agenda-screens/14-editar.png`) has the picture's 20.5 px |
| change line above the button, centred: `Era qui 3, 11:30 → agora sex 4, 11:30 · Odonto Centro` | same | today's edit line: one line, grey, smaller, no bold (AD-041), as `14-editar.png` draws it |
| `Salvar alterações` violet full-width pill at the bottom, white bold | same | |
| everything fits in the window, footer pinned to the bottom | same | |

### `captures/13-cancelar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| back link top left: violet chevron and `Hoje` | differs | reads `‹ Semana` |
| `● Odonto Centro` ochre dot and grey name | same | |
| `Juliana Rocha` heavy display title | same | |
| `Quinta, 3 dez · 11:30 – 12:30 · 60 min`, times bold | same | |
| cancel card: lavender rounded box, full width, 243.5 px tall | differs | 245.5 px tall; inside, the body text starts 4 px lower under the title (title → body 20.5 px instead of 16.5), the button 4 px lower under the body (19.5 instead of 15.5), `Não é esta` 4 px closer under the button (23.5 instead of 27.5), and 6 px less space under `Não é esta` (29 instead of 35) |
| card title row: navy avatar with sparkle, `Pedido para cancelar esta consulta.` bold | differs | title type lighter: same glyph height but 247 px wide instead of 259.5, and it starts 2 px further from the avatar |
| card body `Confira o dia e o horário. O horário fica livre, e dá` / `para desfazer.` grey, two lines | same | |
| `Cancelar consulta` red full-width pill with white ⊗ icon and white bold label, 52 px tall | same | |
| `Não é esta` violet underlined link, centred | differs | underline drawn 3 px below the text (under the descenders) where the capture's runs against the baseline (counted with the card's spacing above for position) |
| phone block | same | today's phone block in its own white card under the cancel card: number, `Ligar`, `WhatsApp`, `Abre o telefone ou o WhatsApp, sem mensagem pronta.` (AD-039) |
| action list: white rounded card, rows `Mover para outro horário` (calendar icon) and `Corrigir nome, telefone ou duração` (pencil icon), bold, hairline dividers, 57 px rows | same | |
| no `Cancelar consulta` row in the list | same | |
| `Faltou` row | same | today's row with `Disponível depois do horário da consulta` (AD-039) |
| gap between the cancel card and the next card, 16.5 px | same | |
| everything fits in the window | same | |

### `captures/28-desktop-varias.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| backdrop top bar dimmed: logo, `Hoje` / `Semana` toggle, `‹ 30 nov – 5 dez ›` | same | |
| backdrop assistant bar dimmed: sparkle and `Peça ao assistente. Ex.: marcar Pedro na quinta às 15h no Odonto Centro` | same | |
| backdrop Agora card `Carlos Lima`, Ligar, WhatsApp; `DEPOIS, HOJE` list | same | |
| backdrop week grid: Seg 30 · hoje column with five cards, Qua 2 `Livre`, Sex 4 cut by the panel | same | |
| backdrop week grid: Ter 1 column, `Paulo Mendes` on one line | differs | `Paulo` / `Mendes` wraps onto two lines, so the card is 16 px taller and `Renata Costa` sits lower |
| backdrop week grid: Qui 3 column, `Tiago Nunes` and `Lúcia Freitas` | same | it also holds `Juliana Rocha` 11:30 and `Juliana Moraes` 16:00, the two appointments the panel's own cards place on Qui 3 (walk data) |
| side panel: right, 380 px wide, white-violet, full height | same | |
| panel header `Assistente` and close `×` | same | |
| dentist bubble: navy, full width, `Remarcar a Juliana de quinta para sexta, mesmo` / `horário` | same | |
| `Qual consulta?` with avatar; `Encontrei duas com esse nome.` | same | |
| choice cards: two white cards, hairline, rounded, indented; name bold, date regular, dot + workplace | differs | each card 94 px tall instead of 90, and the first card starts 18 px under the subtitle instead of 16 |
| workplace dot on each card | differs | dot 10 px instead of 8, and the workplace name starts 4 px further right |
| `Nenhuma destas` violet underlined link | differs | link sits 2 px lower and its underline is drawn 3 px below the text where the capture's runs against the baseline |
| reply row: `Ou escreva a resposta` box and violet send button at the panel's foot | same | box starts at the panel's left margin (AD-033) |

### `captures/29-desktop-nenhuma.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| backdrop top bar, assistant bar, Agora card, `DEPOIS, HOJE` list (dimmed) | same | |
| backdrop week grid: Seg 30, Qua 2 `Livre`, Sex 4 cut by the panel | same | |
| backdrop week grid: Ter 1 column, `Paulo Mendes` on one line | differs | `Paulo` / `Mendes` wraps onto two lines; the card is 16 px taller and `Renata Costa` sits lower |
| backdrop week grid: Qui 3 column | same | also holds the walk's `Juliana Rocha` and `Juliana Moraes` |
| side panel, `Assistente`, close `×` | same | |
| `MENSAGEM COLADA` label and pasted card `Oi, aqui é a Teresa. Vou precisar desmarcar a` / `de amanhã, desculpa`, card not full width | same | |
| `Qual consulta?` with avatar; body on three lines `Não encontrei consulta marcada com esse nome` / `nas próximas 6 semanas. Escreva o nome como` / `está na agenda.` | same | |
| `Procurar na agenda` violet underlined link | differs | link sits 2 px lower and its underline is drawn 3 px below the text where the capture's runs against the baseline |
| reply row `Nome do paciente` and send button | same | box starts at the panel's left margin (AD-033) |

### `captures/30-desktop-editar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| backdrop top bar dimmed: logo, toggle, `‹ 30 nov – 5 dez ›`, `Cancelados`, `+ Agendar`, settings | same | |
| backdrop assistant bar dimmed: sparkle, input, `Enviar` | same | no image button (AD-033); the input reaches `Enviar` |
| backdrop: Agora card, `DEPOIS, HOJE`, Seg 30 column, Sex 4, Sáb 5, Dom 6 columns beside the dialog | same | |
| dialog: centred white-violet rounded box, 400 px wide, over the dimmed page | differs | 772 px tall instead of 760, top at y 64 instead of y 70 (follows the larger gaps below) |
| dialog header `Editar consulta` and round close `×` | same | |
| banner: lavender rounded box, avatar with sparkle, `Remarcação pedida na mensagem. Confira` / `e salve.`, `Ver conversa` right | differs | text breaks as `Remarcação pedida na mensagem.` / `Confira e salve.`, and `Ver conversa` ends 16 px from the box's right edge instead of 12 |
| `Paciente` field `Juliana Rocha`; `Telefone (opcional)` field `(11) 90000-0002` | same | |
| `Dia` chips `Hoje`, `Amanhã`, `Sex, 4 dez` (navy) on one row | same | three chips (AD-040) |
| `Início` `11:30` with clock, `Duração` `60 min` select, side by side | same | |
| `Local` chips: `Clínica Bela Vista`, `Odonto Centro` (navy) on the first row, `Consultório Jardins` on the second | same | |
| vertical rhythm between form groups | differs | each gap 2 px larger (field bottom → next label 20.5 px instead of 18.5; banner → `Paciente` 36 instead of 34), as today's edit form spaces them |
| change line `Era qui 3, 11:30 → agora sex 4, 11:30 · Odonto Centro`, centred above the button | same | today's edit line, grey, no bold (AD-041) |
| `Salvar alterações` violet full-width pill | same | |

### `captures/31-desktop-cancelar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| backdrop top bar, assistant bar, Agora card, `DEPOIS, HOJE`, Seg 30, Qua 2 `Livre`, Sex 4 cut by the panel | same | |
| backdrop week grid: Ter 1 column, `Paulo Mendes` on one line | differs | `Paulo` / `Mendes` wraps onto two lines; the card is 16 px taller and `Renata Costa` sits lower |
| backdrop week grid: Qui 3 column | same | also holds the walk's `Juliana Rocha` and `Juliana Moraes` |
| side panel on the right, white-violet, full height | same | |
| back link `‹ Hoje` | differs | reads `‹ Semana` |
| `● Odonto Centro`, `Juliana Rocha` display title, `Quinta, 3 dez · 11:30 – 12:30 · 60 min` | same | |
| cancel card: lavender rounded box, 243.5 px tall | differs | 245.5 px tall; body 4 px lower under the title, button 4 px lower under the body, `Não é esta` 4 px closer under the button, 6 px less space under it |
| card title `Pedido para cancelar esta consulta.` bold beside the avatar | differs | lighter type: 247 px wide instead of 259.5 at the same glyph height, starting 2 px further from the avatar |
| card body `Confira o dia e o horário. O horário fica livre, e dá para` / `desfazer.` | same | |
| `Cancelar consulta` red full-width pill with ⊗ icon | same | |
| `Não é esta` violet underlined link, centred | differs | underline drawn 3 px below the text where the capture's runs against the baseline |
| phone block | same | today's phone block in its own card (AD-039) |
| action list `Mover para outro horário`, `Corrigir nome, telefone ou duração`, no `Cancelar consulta` row | same | |
| `Faltou` row | same | today's row (AD-039) |
| everything fits in the panel | same | |
