# Appointment changes screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 2
**HEAD**: b0cf7d0

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/08-consulta.running.png` | `captures/08-consulta.png` | matches | |
| `captures/11-ja-salvo.running.png` | `captures/11-ja-salvo.png` | matches | |
| `captures/14-editar.running.png` | `captures/14-editar.png` | matches | |
| `captures/15-cancelada.running.png` | `captures/15-cancelada.png` | matches | |
| `captures/16-cancelados.running.png` | `captures/16-cancelados.png` | matches | |
| `captures/17-faltou.running.png` | `captures/17-faltou.png` | matches | |
| `captures/18-ajustes.running.png` | `captures/18-ajustes.png` | matches | |
| `captures/19-arquivar.running.png` | `captures/19-arquivar.png` | matches | |
| `captures/26-desktop-consulta.running.png` | `captures/26-desktop-consulta.png` | matches | round 2: week grid row now same |
| `captures/28-desktop-editar.running.png` | `captures/28-desktop-editar.png` | matches | round 2: week grid row now same |
| `captures/30-desktop-ja-salvo.running.png` | `captures/30-desktop-ja-salvo.png` | matches | round 2: week grid row now same |
| `captures/33-desktop-cancelada.running.png` | `captures/33-desktop-cancelada.png` | matches | round 2: week grid row now same |
| `captures/34-desktop-cancelados.running.png` | `captures/34-desktop-cancelados.png` | matches | round 2: week grid row now same |
| `captures/35-desktop-faltou.running.png` | `captures/35-desktop-faltou.png` | matches | round 2: week grid row now same |
| `captures/36-desktop-ajustes.running.png` | `captures/36-desktop-ajustes.png` | matches | |
| `captures/37-desktop-arquivar.running.png` | `captures/37-desktop-arquivar.png` | matches | |

Round 1 found one difference, the same on all six desktop agenda pictures: the week grid. The
pictures drew six wider columns, `Seg 30 · hoje` to `Sáb 5`, and no `Dom 6`. In round 2 the six
re-saved pictures draw seven equal columns, `Seg 30 · hoje` to `Dom 6`, fitting the window, as the
captures do. Each reopened row is now `same`. No row marked `same` in round 1 is visibly broken by
a re-saved picture.

### `captures/08-consulta.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| back link `‹ Hoje`, top left, purple | same | |
| place line: colour dot and `Odonto Centro` | same | |
| title `Juliana Rocha`, large display type | same | |
| line `Segunda, 30 nov · **11:30 – 12:30** · 60 min`, time range bold | same | |
| phone card, white and rounded: `(11) 90000-0002` | same | |
| phone card: `Ligar` (phone icon) and `WhatsApp` (chat icon) filled purple pills, side by side | same | |
| phone card: `Abre o telefone ou o WhatsApp, sem mensagem pronta.` under the buttons | same | |
| actions card, white and rounded, under the phone card, four rows split by thin lines | same | |
| row: calendar icon, `Mover para outro horário`, bold dark | same | |
| row: pencil icon, `Corrigir nome, telefone ou duração`, bold dark | same | |
| row: circled-x icon, `Cancelar consulta`, red | same | |
| row: person icon, `Faltou` greyed, with `Disponível depois do horário da consulta` under it | same | |
| empty page below the cards, lavender background | same | |

### `captures/11-ja-salvo.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| backdrop: `Nova consulta` form (name `Fernanda Dias`, empty field, `Hoje · 14:30 · 60 min`) under a dark scrim | same | |
| bottom sheet, white with rounded top corners and a grabber bar | same | |
| green circle with a check icon | same | |
| title `Essa consulta já estava salva` | same | Note: the title breaks onto two lines (`… estava` / `salva`). The capture fits it on one line with about 2 px to spare. Same words, nothing overlaps. |
| text `O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:` | same | |
| summary box: `Hoje, 14:30` on the left; `Fernanda Dias` and the dot with `Clínica Bela Vista` on the right | same | |
| `Ver na agenda`, filled purple pill, full width | same | |
| `Corrigir esta consulta`, outlined pill, full width, under `Ver na agenda` | same | |

### `captures/14-editar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: title `Editar consulta`; round white `×` button on the right | same | |
| `Paciente` label; field `Juliana Rocha` with a purple focus border | same | |
| `Telefone (opcional)` label (`(opcional)` light); field `(11) 90000-0002` | same | |
| `Dia` label; three day chips in one row, the chosen one filled dark | same | Note: the capture selects a third chip, `Ter, 1 dez`. The picture was taken on seg 30, so the new day, ter 1, is tomorrow. It selects `Amanhã`, and the third chip reads `Outro dia…`. The date follows the day the picture was taken. |
| `Início` and `Duração` side by side: time field `11:30` with a clock icon; select `60 min` with a chevron | same | |
| `Local` label; chips `Clínica Bela Vista` (dot), `Odonto Centro` (dot, selected, filled dark), wrapping to `Consultório Jardins` (dot) | same | |
| empty space between the form and the footer | same | |
| footer line `Era seg 30, 11:30 → agora ter 1, 11:30 · Odonto Centro`, centred, grey | same | |
| `Salvar alterações`, filled purple pill, full width, at the bottom | same | |

### `captures/15-cancelada.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| top bar: tooth logo with `siso`; round settings button on the right | same | |
| date line `Segunda, 30 de novembro`; title `Hoje` | same | |
| link `Cancelados (2)`, underlined, on the right of the title | same | |
| segmented control `Hoje` (selected, white) / `Semana` | same | |
| purple card: `Agora` badge, `10:00 – 11:00`, `Carlos Lima`, `Clínica Bela Vista`, white `Ligar` and `WhatsApp` pills | same | |
| `DEPOIS` heading | same | |
| row `14:00` `Marcos Pereira`, dot `Consultório Jardins`, round phone and chat buttons | same | |
| row `15:30` `Beatriz Alves`, dot `Consultório Jardins · sem telefone`, no buttons | same | |
| outlined bar `Mais cedo: 08:30 Ana Souza` with `Ver` on the right | same | |
| dark toast above the FAB: `Consulta de Juliana Rocha cancelada. O horário ficou livre.` with a yellow `Desfazer` pill | same | |
| FAB `+ Agendar`, dark, bottom right | same | |

### `captures/16-cancelados.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| back link `‹ Hoje`, top left, purple | same | |
| date line `Segunda, 30 de novembro`; title `Cancelados` | same | The `‹` `›` round buttons beside the date line are an approved difference (AD-022). |
| text `Consultas canceladas liberam o horário e saem da agenda. Nada é apagado: você pode desfazer.` | same | |
| row: `11:30` struck through, `Juliana Rocha`, dot `Odonto Centro`, lavender `Desfazer` pill | same | |
| row: `16:30` struck through, `Rafael Gomes`, dot `Clínica Bela Vista`, lavender `Desfazer` pill | same | |
| outlined info box: info icon and `Se o horário já foi ocupado, desfazer mostra o aviso de sobreposição antes de devolver a consulta.` | same | |
| empty page below | same | |

### `captures/17-faltou.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| back link `‹ Hoje` | same | |
| place line: dot and `Clínica Bela Vista` | same | |
| title `Ana Souza` | same | |
| line `Segunda, 30 nov · **08:30 – 09:30** · 60 min` | same | |
| `Faltou` badge, pale red with dark red text, under the time line | same | |
| phone card: `(11) 90000-0004`, `Ligar` and `WhatsApp` purple pills, `Abre o telefone ou o WhatsApp, sem mensagem pronta.` | same | |
| yellow note: info icon, `**Isto é só um marcador na agenda.** Não substitui a anotação da falta no prontuário da paciente.` | same | Note: the line breaks fall in different places. Same text. |
| white card with one row: undo icon, `Desfazer falta` | same | |
| text `Para mover ou cancelar, desfaça a falta primeiro.` under the card | same | |
| no `Mover para outro horário`, `Corrigir nome, telefone ou duração`, `Cancelar consulta` or `Faltou` row | same | |

### `captures/18-ajustes.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| back link `‹ Agenda` | same | |
| title `Ajustes` | same | |
| LOCAIS card: heading `LOCAIS` | same | |
| LOCAIS rows: dot and name, underlined `Arquivar` link on the right, for `Clínica Bela Vista`, `Odonto Centro` and `Consultório Jardins` | same | Note: the rows sit a little closer together. |
| LOCAIS: field `Nome do novo local` and filled purple `Adicionar` button on one row | same | |
| AGENDA card: `Duração padrão` select `60 min`, `Vale para as próximas consultas.` | same | |
| AGENDA card: `Fuso horário` select `Brasília (GMT-3)`, `Só muda o que é "hoje" e "agora". Horários marcados não mudam.` | same | |
| CONTA card: `Você entra com sua conta Google.`; outlined red `Sair de todos os aparelhos` | same | |

### `captures/19-arquivar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| backdrop: Ajustes under a dark scrim | same | Note: the capture shows a sketch of Ajustes (title and blank cards). The picture shows the real Ajustes page behind the scrim. |
| bottom sheet, white with rounded top corners and a grabber bar | same | |
| pale yellow circle with an archive-box icon | same | |
| title `Arquivar Odonto Centro?` | same | |
| text `**Há 4 consultas futuras nesse local.** Elas continuam na agenda, com o nome do local.` | same | |
| text `Depois de arquivado, o local não aparece para novas consultas nem para mover consultas. Para voltar a usar, adicione de novo pelo nome.` | same | |
| `Arquivar mesmo assim`, filled dark pill, full width | same | |
| `Manter local`, outlined pill, full width, under it | same | |

### `captures/26-desktop-consulta.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda behind a dark scrim, side panel on the right, about 30% of the width | same | |
| backdrop top bar: `siso` logo, `Hoje`/`Semana` toggle (Semana selected), `‹ 30 nov – 5 dez ›` | same | |
| backdrop left column: `Agora` card for `Carlos Lima`, then `DEPOIS, HOJE` with three rows | same | |
| backdrop week grid: seven equal day columns `Seg 30 · hoje` … `Dom 6` (Sex 4 partly visible at the panel edge), today's column tinted | same | Round 2: the columns match the capture's width, and `Sex 4` is partly visible at the panel edge. Round 1 differed: Wider columns. Only `Seg 30 · hoje` to `Qui 3` reach the panel edge, and `Sex 4` is not in view. The same grid as picture 33, which shows six columns and no `Dom 6`. The appointment cards themselves are sample data. |
| panel: back link `‹ Hoje` | same | |
| panel: dot `Odonto Centro`; title `Juliana Rocha`; `Segunda, 30 nov · **11:30 – 12:30** · 60 min` | same | |
| panel phone card: `(11) 90000-0002`, `Ligar` and `WhatsApp` purple pills, `Abre o telefone ou o WhatsApp, sem mensagem pronta.` | same | |
| panel actions card: `Mover para outro horário`, `Corrigir nome, telefone ou duração`, `Cancelar consulta` (red), `Faltou` greyed with `Disponível depois do horário da consulta` | same | |

### `captures/28-desktop-editar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda behind a dark scrim, header with `Cancelados`, `+ Agendar` and settings | same | |
| backdrop week grid: seven equal day columns, `Sex 4`, `Sáb 5`, `Dom 6` visible right of the dialog | same | Round 2: `Sex 4`, `Sáb 5` and `Dom 6` are drawn right of the dialog. Round 1 differed: Wider columns. Right of the dialog only `Sex 4` and `Sáb 5` are drawn. There is no `Dom 6`. |
| centred dialog, white and rounded: title `Editar consulta`, round `×` on the right | same | |
| `Paciente` field `Juliana Rocha`, focused purple border | same | |
| `Telefone (opcional)` field `(11) 90000-0002` | same | |
| `Dia` chips, one row, the chosen one filled dark | same | Note: as in picture 14, `Amanhã` is selected and the third chip reads `Outro dia…`, because the picture was taken the day before ter 1. |
| `Início` `11:30` with a clock icon and `Duração` `60 min` select, side by side | same | |
| `Local` chips: `Clínica Bela Vista`, `Odonto Centro` (selected), wrapping to `Consultório Jardins` | same | |
| line `Era seg 30, 11:30 → agora ter 1, 11:30 · Odonto Centro`, centred | same | |
| `Salvar alterações`, filled purple, full dialog width | same | |

### `captures/30-desktop-ja-salvo.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda behind a dark scrim, header with `Cancelados`, `+ Agendar` and settings | same | Note: the backdrop's appointments are sample data (a `Próxima` card for Fernanda Dias, no `DEPOIS, HOJE` list). |
| backdrop week grid: seven equal day columns `Seg 30 · hoje` … `Dom 6` | same | Round 2: seven columns, `Seg 30 · hoje` to `Dom 6`. Round 1 differed: Six wider columns, `Seg 30 · hoje` to `Sáb 5`. There is no `Dom 6`. |
| centred dialog, white and rounded: green circle with a check | same | |
| title `Essa consulta já estava salva`, one line | same | |
| text `O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:` | same | |
| summary box: `Hoje, 14:30`, `Fernanda Dias`, dot `Clínica Bela Vista` | same | |
| `Ver na agenda`, filled purple | same | |
| `Corrigir esta consulta`, outlined, under `Ver na agenda` | same | |

### `captures/33-desktop-cancelada.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| top bar: `siso` logo, `Hoje`/`Semana` toggle (Semana selected), `‹ 30 nov – 5 dez ›` | same | |
| top bar right: underlined `Cancelados` before the dark `+ Agendar` pill, then the round settings button | same | |
| left column: `Agora` card `10:00 – 11:00` `Carlos Lima` `Clínica Bela Vista` with white `Ligar` and `WhatsApp` | same | |
| left column: `DEPOIS, HOJE` card with `14:00 Marcos Pereira` and `15:30 Beatriz Alves`, dot `Consultório Jardins` | same | |
| week grid: seven equal day columns `Seg 30 · hoje`, `Ter 1`, `Qua 2`, `Qui 3`, `Sex 4`, `Sáb 5`, `Dom 6`, fitting the window; today's column tinted; dashed `Livre` box on an empty day | same | Round 2: seven equal columns, `Seg 30 · hoje` to `Dom 6`, fitting the window, with `Livre` on `Qua 2`. Round 1 differed: Six wider columns, `Seg 30 · hoje` to `Sáb 5`, reaching the right edge. There is no `Dom 6` column. The other days are empty `Livre` boxes, which is sample data. |
| today's column: cards `08:30 Ana Souza`, `10:00 Carlos Lima`, `14:00 Marcos Pereira`, `15:30 Beatriz Alves`, with the place's colour on the left edge, and no 11:30 card | same | |
| dark toast, centred at the bottom: `Consulta de Juliana Rocha cancelada. O horário ficou livre.` with a yellow `Desfazer` pill | same | |
| no side panel open | same | |

### `captures/34-desktop-cancelados.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda behind a dark scrim, side panel on the right | same | |
| backdrop week grid: seven equal day columns (Sex 4 partly visible at the panel edge) | same | Round 2: the columns match the capture's width, and `Sex 4` is partly visible at the panel edge. Round 1 differed: Wider columns. Only `Seg 30 · hoje` to `Qui 3` are drawn before the panel. |
| panel: back link `‹ Hoje` | same | Note: the link is drawn dark navy, not purple (shade). |
| panel: date line `Segunda, 30 de novembro`; title `Cancelados` | same | The `‹` `›` round buttons beside them are an approved difference (AD-022). |
| panel: text `Consultas canceladas liberam o horário e saem da agenda. Nada é apagado: você pode desfazer.` | same | |
| panel rows: `11:30` struck through, `Juliana Rocha`, dot `Odonto Centro`, `Desfazer`; `16:30` struck through, `Rafael Gomes`, dot `Clínica Bela Vista`, `Desfazer` | same | |
| panel: outlined info box `Se o horário já foi ocupado, desfazer mostra o aviso de sobreposição antes de devolver a consulta.` | same | |

### `captures/35-desktop-faltou.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda behind a dark scrim, side panel on the right | same | |
| backdrop week grid: seven equal day columns (Sex 4 partly visible at the panel edge) | same | Round 2: the columns match the capture's width, and `Sex 4` is partly visible at the panel edge. Round 1 differed: Wider columns. Only `Seg 30 · hoje` to `Qui 3` are drawn before the panel. |
| backdrop: Ana Souza's 08:30 row in today's column | same | Its `Faltou` tag is an approved difference (AD-023). |
| panel: back link `‹ Hoje` | same | |
| panel: dot `Clínica Bela Vista`; title `Ana Souza`; `Segunda, 30 nov · **08:30 – 09:30** · 60 min` | same | |
| panel: `Faltou` badge, pale red | same | |
| panel phone card: `(11) 90000-0004`, `Ligar`, `WhatsApp`, `Abre o telefone ou o WhatsApp, sem mensagem pronta.` | same | |
| panel yellow note: `**Isto é só um marcador na agenda.** Não substitui a anotação da falta no prontuário da paciente.` | same | |
| panel card: undo icon, `Desfazer falta` | same | |
| panel text `Para mover ou cancelar, desfaça a falta primeiro.` | same | |
| none of `Mover para outro horário`, `Corrigir nome, telefone ou duração`, `Cancelar consulta`, `Faltou` | same | |

### `captures/36-desktop-ajustes.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| top bar: `siso` logo on the left; `Cancelados`, `+ Agendar` and settings on the right | same | |
| centred column: back link `‹ Agenda`, title `Ajustes` | same | |
| LOCAIS card: three rows with dot, name and underlined `Arquivar` on the far right | same | Note: the rows sit a little closer together. |
| LOCAIS: wide `Nome do novo local` field and purple `Adicionar` button | same | |
| AGENDA card: `Duração padrão` `60 min`, `Vale para as próximas consultas.`, `Fuso horário` `Brasília (GMT-3)`, `Só muda o que é "hoje" e "agora". Horários marcados não mudam.` | same | |
| CONTA card: `Você entra com sua conta Google.`, outlined red `Sair de todos os aparelhos` | same | |

### `captures/37-desktop-arquivar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| desktop Ajustes behind a dark scrim | same | |
| centred dialog, white and rounded: pale yellow circle with an archive-box icon | same | |
| title `Arquivar Odonto Centro?` | same | |
| text `**Há 4 consultas futuras nesse local.** Elas continuam na agenda, com o nome do local.` | same | |
| text `Depois de arquivado, o local não aparece para novas consultas nem para mover consultas. Para voltar a usar, adicione de novo pelo nome.` | same | |
| `Arquivar mesmo assim`, filled dark, full dialog width | same | |
| `Manter local`, outlined, under it | same | |
