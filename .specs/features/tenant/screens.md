# Tenant screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 2
**HEAD**: b92f0ea

Round 1 was judged at 9ed36b6 with no `differs` rows. Round 2 re-checked every `same` row on the pictures re-saved at b92f0ea, looking only for regressions, and found none.

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/01-entrar.running.png` | `captures/01-entrar.png` | matches | 0 rows differ |
| `captures/21-desktop-entrar.running.png` | `captures/21-desktop-entrar.png` | matches | 0 rows differ |
| `captures/02-recusado.running.png` | `captures/02-recusado.png` | matches | 0 rows differ |
| `captures/22-desktop-recusado.running.png` | `captures/22-desktop-recusado.png` | matches | 0 rows differ |
| `captures/18-ajustes.running.png` | `captures/18-ajustes.png` | matches | 0 rows differ; "‹ Agenda", LOCAIS and AGENDA absent per AD-002 |
| `captures/36-desktop-ajustes.running.png` | `captures/36-desktop-ajustes.png` | matches | 0 rows differ; header and body trimmed per AD-002 and AD-005 |

### `captures/01-entrar.running.png`

Round 1: the capture's 390×844 frame (top 1688 px of the 780×2408 export; white below is canvas) is compared with the 390×844 picture at scale 2. Round 2: the picture is now 390×1204 at scale 2 (780×2408), the capture's full canvas size. The lavender fills the whole taller window, the brand block keeps its place, and the sign-in block stays pinned to the window's bottom edge. That is the same arrangement in a taller window, so it is not a regression.

| Element | Result | Picture draws |
| --- | --- | --- |
| page: lavender background filling the window | same | |
| arrangement: brand block in the upper half, centered; sign-in block pinned to the bottom | same | |
| tooth logo, purple, with yellow sparkle at its top right | same | |
| wordmark `siso`, large, dark, bold rounded face | same | |
| tagline `Sua agenda de todos os consultórios, num lugar só.`, centered, two lines, muted | same | |
| `Entrar com Google` button: full width, pill, white fill, light lavender border, bold dark label | same | |
| Google "G" mark left of the button label | same | |
| note `O Siso é só para convidados. Entre com o e-mail que recebeu o convite.`, centered, two lines, under the button | same | |
| render: same text size as the capture at 390 px, nothing cut off or overlapping | same | |

### `captures/21-desktop-entrar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| page: lavender background filling the 1440×900 window | same | |
| arrangement: one centered column (~440 px) holding brand block then sign-in block, vertically centered | same | |
| tooth logo with yellow sparkle | same | |
| wordmark `siso` | same | |
| tagline `Sua agenda de todos os consultórios, num lugar só.`, centered, two lines | same | |
| `Entrar com Google` button: column width, pill, white, lavender border, Google "G" | same | |
| note `O Siso é só para convidados. Entre com o e-mail que recebeu o convite.`, centered, wrapping `o convite.` to a second line | same | |
| render: nothing cut off or overlapping, same text size | same | |

### `captures/02-recusado.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| page: lavender background filling the window | same | |
| arrangement: left-aligned content block in the upper part; primary button pinned to the bottom | same | |
| lock mark: brown outline padlock in a pale yellow circle | same | |
| title `Este e-mail não tem convite`, large, bold rounded face, two lines | same | |
| body `Você entrou como dra.exemplo@gmail.com. O Siso funciona só com convite, então nada foi criado.`, address in bold dark | same | |
| card: white, rounded, holding heading `O que fazer agora` (bold) and `Entre com o e-mail em que recebeu o convite. Se não recebeu, peça um a quem te apresentou o Siso.` | same | |
| `Entrar com outra conta` button: full width, pill, purple fill, white bold label | same | |
| render: nothing cut off or overlapping, same text size | same | |

### `captures/22-desktop-recusado.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| page: lavender background filling the window | same | |
| arrangement: one centered column (~440 px), vertically centered, content left-aligned inside it, button under the card | same | |
| lock mark: padlock in a pale yellow circle | same | |
| title `Este e-mail não tem convite`, two lines | same | |
| body `Você entrou como dra.exemplo@gmail.com. O Siso funciona só com convite, então nada foi criado.`, address bold, three lines | same | |
| card: white, rounded, `O que fazer agora` + `Entre com o e-mail em que recebeu o convite. Se não recebeu, peça um a quem te apresentou o Siso.` | same | |
| `Entrar com outra conta` button: column width, pill, purple, white label | same | |
| render: nothing cut off or overlapping, same text size | same | |

### `captures/18-ajustes.running.png`

AD-002 applies: the product shows only the title and CONTA; "‹ Agenda", LOCAIS and AGENDA are approved absences.

| Element | Result | Picture draws |
| --- | --- | --- |
| page: lavender background | same | |
| back link `‹ Agenda` at the top | same | absent, per AD-002 |
| title `Ajustes`, large, bold rounded face, left-aligned | same | sits at the top where the back link was |
| LOCAIS card (three places with colored dots and `Arquivar`, new-place field and `Adicionar`) | same | absent, per AD-002 |
| AGENDA card (`Duração padrão` select, `Fuso horário` select, hints) | same | absent, per AD-002 |
| arrangement: section cards stacked under the title, side margins ~20 px | same | CONTA card directly under the title |
| CONTA card: white, rounded 24 px | same | |
| CONTA heading `CONTA`, small, uppercase, letter-spaced, muted | same | |
| `Você entra com sua conta Google.` | same | |
| `Sair de todos os aparelhos` button: full card width, pill, white with pale red border, red bold label | same | |
| render: nothing cut off or overlapping, same text size | same | |

### `captures/36-desktop-ajustes.running.png`

AD-002 (title and CONTA only) and AD-005 (header with the siso logo and the Ajustes button only) apply.

| Element | Result | Picture draws |
| --- | --- | --- |
| page: lavender background | same | |
| header: tooth logo + `siso` wordmark at the left | same | |
| header: `Cancelados` link and `+ Agendar` dark pill button | same | absent, per AD-005 |
| header: round white Ajustes button with sliders icon at the far right | same | |
| arrangement: centered content column (~640 px) under the header | same | |
| back link `‹ Agenda` above the title | same | absent, per AD-002 |
| title `Ajustes`, left of the column | same | |
| LOCAIS card | same | absent, per AD-002 |
| AGENDA card | same | absent, per AD-002 |
| CONTA card: white, rounded, column width | same | directly under the title |
| CONTA heading `CONTA`, uppercase, muted | same | |
| `Você entra com sua conta Google.` | same | |
| `Sair de todos os aparelhos` button: card width, pill, pale red border, red label | same | |
| render: nothing cut off or overlapping, same text size | same | |
