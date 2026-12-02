# Workplace screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 2
**HEAD**: 1266c2c

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/03-primeiro-uso.running.png` | `captures/03-primeiro-uso.png` | matches | 0 rows differ |
| `captures/23-desktop-primeiro-uso.running.png` | `captures/23-desktop-primeiro-uso.png` | matches | 0 rows differ |
| `captures/18-ajustes.running.png` | `captures/18-ajustes.png` | matches | 0 rows differ |
| `captures/36-desktop-ajustes.running.png` | `captures/36-desktop-ajustes.png` | matches | 0 rows differ |

Round 2: every row re-checked against the pictures re-saved at `1266c2c`; no `same` row is broken,
no regression.

Applied from `## Differences from the source`: no `Arquivar` on LOCAIS rows (AD-007); desktop Ajustes
header with the logo and the Ajustes button only, no `Cancelados` or `+ Agendar` (AD-005).

### `captures/03-primeiro-uso.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| page: single column, left-aligned content block in the upper half, primary button pinned to the bottom | same | |
| tooth logo, purple with yellow sparkle, above the title | same | |
| title `Onde você atende?`, large display type | same | |
| sentence `Dê um nome ao seu primeiro local. Só isso e sua semana já abre.` under the title, muted | same | note: wraps after `Só isso e` instead of `Só isso`; body font metrics slightly narrower |
| label `Nome do local`, bold, above the input | same | |
| text input, full width, rounded, white, purple 2px focus border, value `Clínica Bela Vista` | same | |
| helper `Outros locais você adiciona depois, em Ajustes.` under the input, small, muted | same | |
| `Continuar` button, filled purple pill, full width, white bold label, at the bottom | same | |
| render: nothing cut off, overlapping or resized; text at capture size | same | |

### `captures/23-desktop-primeiro-uso.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| page: no header, one narrow column centred horizontally and vertically on the lavender background | same | |
| tooth logo, purple with yellow sparkle, top of the column | same | |
| title `Onde você atende?` | same | |
| sentence `Dê um nome ao seu primeiro local. Só isso e sua semana já abre.`, two lines, muted | same | |
| label `Nome do local`, bold | same | |
| text input, column width, rounded, white, purple focus border, value `Clínica Bela Vista` | same | |
| helper `Outros locais você adiciona depois, em Ajustes.` | same | |
| `Continuar` button, filled purple pill, column width, directly under the helper (not pinned to the bottom) | same | |
| render: nothing cut off, overlapping or resized | same | |

### `captures/18-ajustes.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| back link: chevron `<` and `Agenda`, purple, top left | same | |
| title `Ajustes`, large display type | same | |
| arrangement: three white rounded cards stacked, LOCAIS, AGENDA, CONTA, in that order | same | |
| LOCAIS card: heading `LOCAIS`, small caps, muted, letter-spaced | same | |
| LOCAIS rows: colour dot then name, one per row (purple `Clínica Bela Vista`, amber `Odonto Centro`, teal `Consultório Jardins`) | same | |
| LOCAIS rows: `Arquivar` link on the right | same | absent, as approved by AD-007 |
| LOCAIS add row: input with placeholder `Nome do novo local`, lavender fill, rounded; `Adicionar` filled purple button to its right on the same line | same | |
| AGENDA card: heading `AGENDA` | same | |
| label `Duração padrão`, bold; select showing `60 min` with chevron, lavender fill, rounded | same | |
| helper `Vale para as próximas consultas.` | same | |
| label `Fuso horário`, bold; select showing `Brasília (GMT-3)` with chevron | same | |
| helper `Só muda o que é "hoje" e "agora". Horários marcados não mudam.`, two lines | same | |
| CONTA card: heading `CONTA` | same | |
| sentence `Você entra com sua conta Google.` | same | |
| `Sair de todos os aparelhos` button: full width, outlined with a pale red border, red bold label | same | |
| render: nothing cut off, overlapping or resized; whole page in view | same | |

### `captures/36-desktop-ajustes.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: tooth logo and `siso` wordmark top left | same | |
| header: `Cancelados` link and `+ Agendar` dark pill button | same | absent, as approved by AD-005 |
| header: round white Ajustes button with sliders icon, top right | same | |
| content: one centred column under the header | same | |
| back link: chevron `<` and `Agenda`, purple | same | |
| title `Ajustes` | same | |
| arrangement: three white rounded cards stacked, LOCAIS, AGENDA, CONTA | same | |
| LOCAIS heading; rows with colour dot and name (purple `Clínica Bela Vista`, amber `Odonto Centro`, teal `Consultório Jardins`) | same | |
| LOCAIS rows: `Arquivar` link on the right | same | absent, as approved by AD-007 |
| LOCAIS add row: wide input `Nome do novo local` and `Adicionar` filled purple button on one line | same | |
| AGENDA heading; `Duração padrão` label and full-width select `60 min`; helper `Vale para as próximas consultas.` | same | |
| `Fuso horário` label and full-width select `Brasília (GMT-3)`; helper `Só muda o que é "hoje" e "agora". Horários marcados não mudam.` on one line | same | |
| CONTA heading; `Você entra com sua conta Google.`; full-width outlined red `Sair de todos os aparelhos` button | same | |
| render: nothing cut off, overlapping or resized; whole page in view | same | |
