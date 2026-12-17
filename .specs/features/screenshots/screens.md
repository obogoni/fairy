# Screenshots screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 1

The pictures were taken by the verifier on 2026-12-17. The app was rebuilt at HEAD 1dbb691 with `pnpm build` and served by `scripts/e2e-server.mjs 3103`. `pictures.mjs 3103` captured them at 390 × 844 and 1440 × 900, scale 2, so their pixel sizes equal the captures'. Sizes below are CSS px (picture px ÷ 2). `## Differences from the source` lists none.

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/01-hoje.running.png` | `captures/01-hoje.png` | diverges | 3 rows differ |
| `captures/03-aberto.running.png` | `captures/03-aberto.png` | diverges | 1 row differs |
| `captures/04-colando.running.png` | `captures/04-colando.png` | diverges | 3 rows differ |
| `captures/07-resposta.running.png` | `captures/07-resposta.png` | diverges | 1 row differs |
| `captures/14-print.running.png` | `captures/14-print.png` | diverges | 5 rows differ |
| `captures/21-desktop-aberto.running.png` | `captures/21-desktop-aberto.png` | diverges | 3 rows differ |
| `captures/32-desktop-print.running.png` | `captures/32-desktop-print.png` | diverges | 8 rows differ |

### `captures/01-hoje.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: siso logo left, filter button (round, white) right | same | |
| date line "Segunda, 30 de novembro", title "Hoje", link "Cancelados (1)" right, underlined | same | |
| Hoje / Semana segmented control, Hoje selected (white pill) | same | |
| now card: purple, "Agora" yellow chip, "10:00 – 11:00", "Carlos Lima", "Clínica Bela Vista", white "Ligar" and "WhatsApp" pills | same | |
| "DEPOIS" label | same | |
| Depois rows: white rounded cards, time left in bold, name, coloured location dot and location, no buttons | differs | each row also has two round lavender buttons (call, WhatsApp) on the right |
| Depois list: two rows (11:30 Juliana Rocha, 14:00 Marcos Pereira), then empty space | differs | a third row "15:30 Beatriz Alves · Consultório Jardins · sem telefone" and an outlined line "Mais cedo: 08:30 Ana Souza" with "Ver" |
| bottom bar: white sheet with rounded top, pill "Peça ao assistente" / "Escreva ou cole do WhatsApp", navy sparkle circle on the left, navy round "+" on the right | same | |
| bar's image button: a landscape picture glyph, about 18 × 16, thin stroke, inside the pill on the right | differs | a square picture glyph, 20 × 20 with a heavier stroke, 4 px further left |

### `captures/03-aberto.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda behind, dimmed by a lavender scrim | same | |
| sheet: handle, "Assistente" title, white round "×" right | same | |
| question "O que você quer agendar, mudar ou cancelar?" bold | same | |
| text box: white, purple 2 px border, placeholder "Ex.: marcar Pedro na quinta às 15h no Odonto Centro" on two lines | same | |
| help "Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente." two lines | same | |
| "Colar mensagem" and "Anexar print": two lavender pills on one row, purple icon and label | same | |
| "Anexar print" icon: a landscape picture glyph, about 18 × 16 | differs | a square picture glyph, about 16.5 × 16.5 |
| "Enviar" full-width pill, disabled lavender | same | |
| footnote "O assistente preenche a consulta. Nada é salvo sem você." centred | same | |

### `captures/04-colando.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda behind, dimmed, "DEPOIS" visible above the sheet | same | |
| sheet header "Assistente", "×" | same | |
| question, "MENSAGEM COLADA" label | same | |
| text box holding the pasted message on three lines, purple border | same | |
| help "Dá para acrescentar algo antes de enviar, como “é para a filha dela”." two lines | same | |
| "Print" button: white pill with lavender border, 104 × 54, picture glyph and "Print" | differs | the pill is 52 tall (2 px shorter), so the sheet starts 2 px lower |
| "Print" icon: a landscape picture glyph, about 18 × 16 | differs | a square picture glyph, about 16.5 × 16.5 |
| "Enviar": purple pill filling the row, 8 px gap after "Print" | differs | the gap is about 13 px, so "Enviar" starts about 5 px further right |

### `captures/07-resposta.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda behind, dimmed, sheet near the top | same | |
| "Assistente", "×" | same | |
| "MENSAGEM COLADA" and the pasted message in a white bubble, two lines | same | |
| assistant "Em qual local?" with navy sparkle avatar | same | |
| navy reply chip "Odonto Centro" right-aligned | same | |
| assistant "Qual o nome do paciente?" | same | |
| reply row: lavender round image button left, white input with purple border "Pedro Martins", purple round arrow button right | same | |
| image button glyph: landscape picture, about 18 × 16 | differs | a square picture glyph, 20 × 20 with a heavier stroke |

### `captures/14-print.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda behind, dimmed; the sheet starts just below the now card's Ligar/WhatsApp pills, which show cut off at the bottom | differs | the sheet is 12 px taller and starts 12 px higher, covering the pills' labels down to their top half |
| "Assistente", "×" | same | |
| "PRINT ANEXADO" label, then the card about 12 px below | differs | the gap is about 22 px |
| card: white, lavender border, rounded; thumbnail on the left (92 × 164, rounded, lavender border) | same | |
| file name "print-conversa.jpg" bold, about 15 px, 14 px right of the thumbnail | differs | about 16 px type, 18 px right of the thumbnail, and it starts lower in the card (about 25 px top padding rather than 17) |
| body "O nome no topo da conversa vira o / nome do paciente. Você confere / antes de salvar." about 14 px, muted | differs | about 15 px type, wrapping "… vira / o nome do paciente. Você confere / antes de salvar." |
| "Remover" in red | same | |
| "Quer acrescentar algo? (opcional)": bold label plus muted "(opcional)", about 15 px | differs | about 16 px type (line 7% wider) |
| note box: white, lavender border, placeholder "Ex.: é para a filha dela" | same | |
| "Ler print": full-width purple pill | same | |

### `captures/21-desktop-aberto.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| top bar: logo, Hoje / Semana segment (Semana selected), week arrows with "30 nov – 5 dez", "Cancelados" link, navy "+ Agendar", round filter button | same | |
| assistant bar: white rounded panel, navy sparkle circle, input with purple border and placeholder "Peça ao assistente. Ex.: marcar Pedro na quinta às 15h no Odonto Centro", lavender round image button, purple "Enviar" | same | |
| image button glyph: landscape picture, about 18 × 16 | differs | a square picture glyph, 20 × 20 with a heavier stroke |
| help line "Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente ou um print com Ctrl+V." under the input, about 34 px below the panel | differs | it sits 4 px closer to the panel, and everything below moves up 4 px |
| left column: purple now card (Carlos Lima, Ligar, WhatsApp), "DEPOIS, HOJE" card with three rows | same | |
| week grid: seven day columns, today's column tinted, event cards with a coloured left border, "Livre" dashed box on Qua 2 | same | |
| Ter 1 card "09:00 Paulo Mendes Odonto Centro": name on one line | differs | "Paulo / Mendes" wraps onto two lines, so the card is taller and "16:00 Renata Costa" moves down |

### `captures/32-desktop-print.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| top bar as in 21 | same | |
| assistant panel: white rounded, navy sparkle circle left | same | |
| panel height: chip 48 tall, panel bottom at about 139 | differs | the chip is about 52 tall and the panel about 3 px taller, so the agenda starts 3 px lower |
| chip: lavender fill, lavender border, rounded, 193 wide | differs | the chip is white-filled and about 207 wide |
| chip thumbnail: a portrait rounded tile, about 32 × 44 | differs | a square tile, about 36 × 36, showing the image |
| chip file name "print-conversa.jpg" bold, about 15 px | differs | about 16 px (6% wider) |
| chip "×": muted grey-purple, thin | differs | navy, heavier stroke |
| note: plain text "O nome no topo da conversa vira o nome do paciente." in the panel, about 14 px muted, no field outline, starting 11 px right of the chip | differs | a pill field with a lavender border and lavender fill, and placeholder text about 16 px that starts about 34 px further right (x ≈ 374 rather than 340) |
| image button: lavender round, landscape picture glyph about 18 × 16 | differs | a square picture glyph, 20 × 20 with a heavier stroke |
| "Ler print" purple pill on the right | same | |
| no help line under the panel | same | |
| left column and week grid as in 21 | same | |
| Ter 1 card "Paulo Mendes" on one line | differs | "Paulo / Mendes" wraps onto two lines |
