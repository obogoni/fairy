# Appointment screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 3
**HEAD**: fe6e55c

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/09-agendar.running.png` | `captures/09-agendar.png` | matches | 0 rows differ (round 3: `Início` reads `14:30` again) |
| `captures/10-sobreposicao.running.png` | `captures/10-sobreposicao.png` | matches | 0 rows differ |
| `captures/11-ja-salvo.running.png` | `captures/11-ja-salvo.png` | matches | 0 rows differ ("Corrigir esta consulta" absent by approval, AD-010) |
| `captures/12-nao-confirmado.running.png` | `captures/12-nao-confirmado.png` | matches | 0 rows differ |
| `captures/13-sessao-expirada.running.png` | `captures/13-sessao-expirada.png` | matches | 0 rows differ |
| `captures/27-desktop-agendar.running.png` | `captures/27-desktop-agendar.png` | matches | 0 rows differ (round 3: `Início` reads `14:30` again); day list behind the dialog and no "Cancelados" by approval, AD-009/AD-010 |
| `captures/29-desktop-sobreposicao.running.png` | `captures/29-desktop-sobreposicao.png` | matches | 0 rows differ (day list behind, AD-009/AD-010) |
| `captures/30-desktop-ja-salvo.running.png` | `captures/30-desktop-ja-salvo.png` | matches | 0 rows differ (day list behind; "Corrigir esta consulta" and "Cancelados" absent, AD-009/AD-010) |
| `captures/31-desktop-nao-confirmado.running.png` | `captures/31-desktop-nao-confirmado.png` | matches | 0 rows differ (day list behind, AD-009/AD-010) |
| `captures/32-desktop-sessao-expirada.running.png` | `captures/32-desktop-sessao-expirada.png` | matches | 0 rows differ (day list behind, AD-009/AD-010) |

Round 2 reopened the re-saved pictures at 541c9db for regressions only; no row differed in round 1.
Round 3, asked for by the user, reopened only 09 and 27, retaken at the same code with the browser in
pt-BR; HEAD fe6e55c adds only docs on top of 541c9db. The other eight stand as judged in round 2.
All pictures are at the capture's size (780x1688 phone, 2880x1800 desktop) and the labels both draw
read at the same size, so none is a resized wider window.

### `captures/09-agendar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: full-screen form on the light lilac page, no overlap, nothing cut off, at 780x1688 with text the capture's size | same | |
| header row: title `Nova consulta` (display font) on the left, round white close button `×` on the right | same | |
| label `Paciente` over a white rounded input with the 2 px violet focus border, value `Fernanda Dias` | same | sample name; the picture fills the field like the capture |
| label `Telefone` with ` (opcional)` in lighter regular weight | same | |
| phone input: white rounded, thin lilac border, placeholder `(11) 90000-0000` in grey | same | |
| label `Dia` | same | |
| day chips on one row: `Hoje` (filled dark, white text, selected), `Amanhã` and `Outro dia…` (white, lilac border) | same | note: chips a few px wider in the picture |
| two-column row: `Início` with a time input `14:30` and a clock icon on the right; `Duração` with a select `60 min` and a chevron | same | round 3: retaken with the browser in pt-BR, `Início` reads `14:30` again (round 2 drew `02:30 PM`) |
| label `Local` | same | |
| workplace chips wrapping onto two rows: `Clínica Bela Vista` (filled dark, selected, light violet dot), `Odonto Centro` (white, amber dot); second row `Consultório Jardins` (white, teal dot) | same | note: first-row chips a few px wider |
| empty space between the form and the footer | same | |
| summary line centred above the button: `Hoje, 14:30 – 15:30 · Clínica Bela Vista` in muted text | same | |
| full-width violet pill button `Salvar`, bold white text, at the bottom | same | |

### `captures/10-sobreposicao.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: phone, bottom sheet over the dimmed form, nothing cut off | same | |
| dimmed background: title `Nova consulta`, field `Fernanda Dias`, an empty field, field `Hoje · 14:30 · 60 min`, under a dark violet scrim | same | note: background fields a few px shorter |
| bottom sheet: white, large rounded top corners, anchored to the bottom edge, full width | same | |
| grab handle: short lilac bar centred at the top of the sheet | same | |
| icon: warning triangle in dark amber on a pale yellow circle, left-aligned | same | |
| heading `Esse horário já tem consulta` (display font) | same | |
| collision card (pale lilac, rounded): `14:00 – 15:00` bold on the left; `Marcos Pereira` bold over teal dot + `Consultório Jardins` muted | same | |
| sentence `Nada foi salvo ainda. Você pode manter as duas consultas ou ajustar o horário.` muted, wrapping onto two lines | same | |
| `Salvar mesmo assim`: full-width filled violet pill | same | |
| `Voltar e ajustar`: full-width white pill with lilac border, under the first | same | |

### `captures/11-ja-salvo.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: phone, bottom sheet over the dimmed form, nothing cut off | same | |
| dimmed background: `Nova consulta`, `Fernanda Dias`, empty field, `Hoje · 14:30 · 60 min`, under the scrim | same | |
| bottom sheet: white, rounded top corners, anchored to the bottom, grab handle centred | same | sheet starts lower because it holds one button less (follows from AD-010) |
| icon: green check in a circle on a pale green circle | same | |
| heading `Essa consulta já estava salva` | same | |
| sentence `O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:` muted, two lines | same | |
| appointment card (pale lilac): `Hoje, 14:30` bold on the left; `Fernanda Dias` bold over violet dot + `Clínica Bela Vista` muted | same | |
| `Ver na agenda`: full-width filled violet pill | same | |
| `Corrigir esta consulta`: outlined pill under it | same | absent, approved in Differences from the source (AD-010) |

### `captures/12-nao-confirmado.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: phone, bottom sheet over the dimmed form, nothing cut off | same | |
| dimmed background: `Nova consulta`, `Fernanda Dias`, empty field, `Hoje · 14:30 · 60 min`, under the scrim | same | |
| bottom sheet: white, rounded top corners, anchored to the bottom, grab handle centred | same | |
| icon: crossed-out wifi in red on a pale red circle | same | |
| heading `Não conseguimos confirmar o salvamento`, wrapping after `confirmar` onto two lines | same | |
| paragraph `A conexão caiu antes da resposta. Ainda não conte com essa consulta na agenda.` muted | same | |
| paragraph `O que você digitou continua aqui. Tentar de novo é seguro: nunca cria a consulta duas vezes.` muted, three lines | same | |
| `Tentar de novo`: full-width filled dark (navy-violet) pill | same | |
| `Voltar ao formulário`: full-width outlined pill under it | same | |

### `captures/13-sessao-expirada.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: phone, bottom sheet over the dimmed form, nothing cut off | same | |
| dimmed background: `Nova consulta`, `Fernanda Dias`, empty field, `Hoje · 14:30 · 60 min`, under the scrim | same | |
| bottom sheet: white, rounded top corners, anchored to the bottom, grab handle centred | same | |
| icon: violet padlock on a pale violet circle | same | |
| heading `Sua sessão terminou` | same | |
| paragraph `Por segurança, entre de novo para salvar. Nada foi salvo ainda.` muted | same | |
| paragraph `Depois de entrar com a mesma conta, o formulário volta com o que você digitou.` muted | same | |
| `Entrar com Google`: full-width filled violet pill, the only button | same | |

### `captures/27-desktop-agendar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: 2880x1800, dialog fully in view, text at the capture's size | same | |
| header left: siso tooth logo and wordmark | same | |
| header: `Hoje` / `Semana` toggle and week navigation `‹ 30 nov – 5 dez ›` | same | absent; the day list replaces the week (approved, AD-009) |
| header right: `Cancelados` link | same | absent (approved, AD-010) |
| header right: dark pill `+ Agendar`, then round Ajustes (sliders) button | same | |
| background under the scrim: the week (Agora card, Depois hoje list, seven day columns) | same | day list instead: `‹`, date line, title `Hoje`, `›`, a list card - approved (AD-009) |
| dark violet scrim over the whole page | same | |
| dialog: centred, light lilac, large rounded corners, soft shadow, same width and vertical position | same | |
| dialog header: `Nova consulta` left, round white close `×` right | same | |
| `Paciente` label and focused input (violet border) with `Fernanda Dias` | same | |
| `Telefone (opcional)` label and input with placeholder `(11) 90000-0000` | same | |
| `Dia` label and chips `Hoje` (selected, dark), `Amanhã`, `Outro dia…` | same | note: chips a few px wider |
| `Início` time input `14:30` with clock icon, `Duração` select `60 min` with chevron, side by side | same | round 3: retaken with the browser in pt-BR, `Início` reads `14:30` again (round 2 drew `02:30 PM`) |
| `Local` label and chips `Clínica Bela Vista` (selected, light violet dot), `Odonto Centro` (amber dot) on row one, `Consultório Jardins` (teal dot) on row two | same | |
| summary line `Hoje, 14:30 – 15:30 · Clínica Bela Vista`, centred | same | |
| full-width violet pill `Salvar` at the bottom of the dialog | same | |

### `captures/29-desktop-sobreposicao.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: 2880x1800, dialog fully in view, text at the capture's size | same | |
| header: logo left; `+ Agendar` and Ajustes right | same | |
| header: `Hoje`/`Semana` toggle, week navigation, `Cancelados` | same | absent (approved, AD-009/AD-010) |
| background: the week under the scrim | same | day list (`Terça, 1 de dezembro`, `Hoje`, `‹ ›`, row `14:00 – 15:00 Marcos Pereira`) - approved (AD-009) |
| scrim over the page | same | |
| dialog: centred white card, large rounded corners, shadow, same width and position | same | |
| icon: amber warning triangle on pale yellow circle | same | |
| heading `Esse horário já tem consulta` | same | |
| collision card: `14:00 – 15:00` bold; `Marcos Pereira` over teal dot + `Consultório Jardins` | same | |
| sentence `Nada foi salvo ainda. Você pode manter as duas consultas ou ajustar o horário.`, wrapping after `consultas` | same | |
| `Salvar mesmo assim` filled violet pill; `Voltar e ajustar` outlined pill under it | same | |

### `captures/30-desktop-ja-salvo.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: 2880x1800, dialog fully in view, text at the capture's size | same | |
| header: logo left; `+ Agendar` and Ajustes right | same | |
| header: `Hoje`/`Semana` toggle, week navigation, `Cancelados` | same | absent (approved, AD-009/AD-010) |
| background: the week under the scrim | same | day list with row `14:30 – 15:30 Fernanda Dias · Clínica Bela Vista` - approved (AD-009) |
| scrim over the page | same | |
| dialog: centred white card, rounded, shadow | same | shorter and centred a little lower, since it holds one button less |
| icon: green check on pale green circle | same | |
| heading `Essa consulta já estava salva` | same | |
| sentence `O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:`, wrapping after `Ela está` | same | |
| appointment card: `Hoje, 14:30` bold; `Fernanda Dias` over violet dot + `Clínica Bela Vista` | same | |
| `Ver na agenda` filled violet pill | same | |
| `Corrigir esta consulta` outlined pill | same | absent, approved (AD-010) |

### `captures/31-desktop-nao-confirmado.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: 2880x1800, dialog fully in view, text at the capture's size | same | |
| header: logo left; `+ Agendar` and Ajustes right | same | |
| header: `Hoje`/`Semana` toggle, week navigation, `Cancelados` | same | absent (approved, AD-009/AD-010) |
| background: the week under the scrim | same | day list showing `Nenhuma consulta neste dia.` - approved (AD-009) |
| scrim over the page | same | |
| dialog: centred white card, rounded, shadow, same size and position | same | |
| icon: red crossed-out wifi on pale red circle | same | |
| heading `Não conseguimos confirmar o salvamento`, wrapping after `confirmar o` | same | |
| paragraph `A conexão caiu antes da resposta. Ainda não conte com essa consulta na agenda.` | same | |
| paragraph `O que você digitou continua aqui. Tentar de novo é seguro: nunca cria a consulta duas vezes.` | same | |
| `Tentar de novo` filled dark pill; `Voltar ao formulário` outlined pill under it | same | |

### `captures/32-desktop-sessao-expirada.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| render: 2880x1800, dialog fully in view, text at the capture's size | same | |
| header: logo left; `+ Agendar` and Ajustes right | same | |
| header: `Hoje`/`Semana` toggle, week navigation, `Cancelados` | same | absent (approved, AD-009/AD-010) |
| background: the week under the scrim | same | day list showing `Nenhuma consulta neste dia.` and its `+ Agendar` - approved (AD-009) |
| scrim over the page | same | |
| dialog: centred white card, rounded, shadow, same size and position | same | |
| icon: violet padlock on pale violet circle | same | |
| heading `Sua sessão terminou` | same | |
| paragraph `Por segurança, entre de novo para salvar. Nada foi salvo ainda.` | same | |
| paragraph `Depois de entrar com a mesma conta, o formulário volta com o que você digitou.` | same | |
| `Entrar com Google` filled violet pill, the only button | same | |
