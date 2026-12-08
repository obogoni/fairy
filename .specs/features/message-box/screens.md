# Message box screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 2
**HEAD**: 15476ee

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/01-hoje.running.png` | `captures/01-hoje.png` | matches | |
| `captures/02-semana.running.png` | `captures/02-semana.png` | matches | |
| `captures/03-aberto.running.png` | `captures/03-aberto.png` | matches | |
| `captures/04-colando.running.png` | `captures/04-colando.png` | matches | |
| `captures/05-lendo.running.png` | `captures/05-lendo.png` | matches | |
| `captures/06-pergunta.running.png` | `captures/06-pergunta.png` | matches | round 2: the round-1 row now same |
| `captures/07-resposta.running.png` | `captures/07-resposta.png` | matches | |
| `captures/08-agendar.running.png` | `captures/08-agendar.png` | matches | |
| `captures/09-substituir.running.png` | `captures/09-substituir.png` | matches | |
| `captures/15-nada.running.png` | `captures/15-nada.png` | matches | |
| `captures/16-indisponivel.running.png` | `captures/16-indisponivel.png` | matches | round 2: the round-1 row now same |
| `captures/17-limite.running.png` | `captures/17-limite.png` | matches | round 2: the round-1 row now same |
| `captures/20-desktop-semana.running.png` | `captures/20-desktop-semana.png` | matches | |
| `captures/21-desktop-aberto.running.png` | `captures/21-desktop-aberto.png` | matches | |
| `captures/22-desktop-colando.running.png` | `captures/22-desktop-colando.png` | matches | round 2: the round-1 row now same |
| `captures/23-desktop-lendo.running.png` | `captures/23-desktop-lendo.png` | matches | |
| `captures/24-desktop-pergunta.running.png` | `captures/24-desktop-pergunta.png` | matches | round 2: the round-1 row now same |
| `captures/25-desktop-resposta.running.png` | `captures/25-desktop-resposta.png` | matches | |
| `captures/26-desktop-agendar.running.png` | `captures/26-desktop-agendar.png` | matches | |
| `captures/27-desktop-substituir.running.png` | `captures/27-desktop-substituir.png` | matches | round 2: the round-1 row now same |
| `captures/33-desktop-nada.running.png` | `captures/33-desktop-nada.png` | matches | |
| `captures/34-desktop-indisponivel.running.png` | `captures/34-desktop-indisponivel.png` | matches | round 2: the round-1 row now same |
| `captures/35-desktop-limite.running.png` | `captures/35-desktop-limite.png` | matches | round 2: the round-1 row now same |

Round 2 reopened only the eight rows marked `differs` in round 1, on the pictures re-saved at
`15476ee`; every one is now `same`. No row that passed in round 1 is visibly broken on the reopened
pictures. Rows 22 and 27 are judged against AD-037 and AD-038, added to `## Differences from the
source` after round 1.

Every picture is at the capture's size (780 × 1688 phone, 2880 × 1800 desktop) and its text reads at
the capture's size: no picture is resized. The pictures draw text in a slightly different face from
the captures (narrower letters, a few names such as "Paulo Mendes" wrapping in the week grid); that is
type, noted here once and not repeated on every row.

### `captures/01-hoje.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: siso logo left, settings button right | same | |
| date line "Segunda, 30 de novembro", title "Hoje", link "Cancelados (1)" on the right | same | |
| Hoje / Semana segmented control, Hoje selected | same | |
| "Agora" card: badge, 10:00 – 11:00, Carlos Lima, Clínica Bela Vista, "Ligar" and "WhatsApp" buttons | same | |
| "DEPOIS" label | same | |
| later rows: time, patient, colour dot and place (Juliana Rocha 11:30, Marcos Pereira 14:00) | same | note: sample data and the existing agenda, not criterion 1. The picture's rows carry round call / WhatsApp buttons (shown for patients with a phone; Beatriz Alves "sem telefone" has none), a third row Beatriz Alves 15:30, and the line "Mais cedo: 08:30 Ana Souza · Ver". Criterion 1 fixes the bar and "+" only |
| bottom bar: pill with the assistant's mark (dark circle, yellow sparkle), "Peça ao assistente" over "Escreva ou cole do WhatsApp" | same | |
| image button inside the bar | same | absent, as AD-033 requires |
| round dark "+" to the right of the bar | same | |
| bar region on a raised white sheet at the bottom with rounded top corners | same | |

### `captures/02-semana.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: logo, settings button | same | |
| "30 nov – 5 dez" over "Semana", previous / next buttons on the right | same | |
| Hoje / Semana segmented control, Semana selected | same | |
| day card "Seg 30 · hoje" with five rows (time, colour dot, name, place), "agora" badge on 10:00 | same | |
| day card "Ter 1" with two rows | same | |
| dashed card "Qua 2" / "Livre" | same | |
| "Qui 3" card fading under the bar | same | |
| bottom bar with mark, "Peça ao assistente" / "Escreva ou cole do WhatsApp" | same | |
| image button inside the bar | same | absent, as AD-033 requires |
| round "+" beside the bar | same | |

### `captures/03-aberto.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| Hoje dimmed behind the sheet | same | |
| bottom sheet with grab handle, title "Assistente", round "×" right | same | |
| question "O que você quer agendar, mudar ou cancelar?" | same | |
| text box with violet border and placeholder "Ex.: marcar Pedro na quinta às 15h no Odonto Centro" | same | |
| line "Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente." | same | |
| "Colar mensagem" pill with clipboard icon | same | spans the full width, since "Anexar print" is gone |
| "Anexar print" pill | same | absent, as AD-033 requires |
| "Enviar" full-width, disabled (pale) | same | |
| footer "O assistente preenche a consulta. Nada é salvo sem você." | same | |

### `captures/04-colando.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| Hoje dimmed behind, "DEPOIS" visible above the sheet | same | |
| sheet: handle, "Assistente", "×" | same | |
| question "O que você quer agendar, mudar ou cancelar?" | same | |
| label "MENSAGEM COLADA" above the box | same | |
| box with violet border holding the pasted message | same | |
| line "Dá para acrescentar algo antes de enviar, como “é para a filha dela”." | same | |
| "Print" outlined button | same | absent, as AD-033 requires |
| "Enviar" filled violet, enabled | same | full width, since "Print" is gone |

### `captures/05-lendo.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| Hoje dimmed behind, first later row visible | same | note: row carries call / WhatsApp buttons (sample data, existing agenda) |
| sheet: handle, "Assistente", "×" | same | |
| written request on the right in a dark índigo bubble "Marcar Pedro Martins quinta às 15h" | same | |
| assistant's mark with "Lendo o pedido" and three dots | same | |
| link "Preencher sem o assistente", centred, underlined | same | |
| image button left of the reply box | same | absent, as AD-033 requires |
| reply box "Ou escreva a resposta" | same | |
| round send arrow, disabled (pale) | same | |

### `captures/06-pergunta.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| sheet raised high, Hoje dimmed above it | same | |
| sheet: handle, "Assistente", "×" | same | |
| request bubble on the right "Marcar Pedro Martins quinta às 15h" | same | |
| assistant's mark with question "Em qual local?" | same | |
| three choice pills, indented under the question: ● Clínica Bela Vista, ● Odonto Centro, ● Consultório Jardins, each with its colour dot | same | |
| image button left of the reply box | same | absent, as AD-033 requires |
| reply box "Ou escreva a resposta" | same | |
| round send arrow drawn active (filled violet) beside the empty reply box | same | round 2: arrow drawn active (filled violet). Round 1: drawn disabled (pale lilac) |

### `captures/07-resposta.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| sheet: handle, "Assistente", "×" | same | |
| "MENSAGEM COLADA" label with the pasted message on the left in a white bubble | same | |
| mark with "Em qual local?" | same | |
| tapped choice "Odonto Centro" on the right in índigo | same | |
| mark with "Qual o nome do paciente?" | same | |
| image button left of the reply box | same | absent, as AD-033 requires |
| reply box holding "Pedro Martins", violet border | same | |
| send arrow active (filled violet) | same | |

### `captures/08-agendar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| title "Nova consulta", round "×" right | same | |
| banner: mark, "Preenchido pelo assistente. Confira e salve.", "Ver conversa" link right | same | |
| "Paciente" field with "Pedro Martins" | same | |
| "Telefone (opcional)" field, placeholder "(11) 90000-0000" | same | |
| "Dia" chips: Hoje, Amanhã, "Qui, 3 dez" selected (dark) | same | |
| fourth chip "Outro dia…" | same | absent: three chips, the third reads the chosen day, as AD-036 approves |
| "Início" 15:00 with clock icon, "Duração" 60 min select, side by side | same | |
| "Local" chips: Clínica Bela Vista, Odonto Centro selected (dark), Consultório Jardins on a second line | same | |
| summary "Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro", day in bold | same | note: summary text a little smaller |
| "Salvar" full width, violet | same | |

### `captures/09-substituir.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| Nova consulta dimmed behind: title, "×" | same | |
| dimmed form: Paciente "Fernanda Dias", Telefone placeholder, Dia chips Hoje (selected) / Amanhã / Outro dia…, Início 14:30, Duração 60 min, Local Clínica Bela Vista (selected) / Odonto Centro | same | note: the capture draws a violet focus ring on Paciente under the dim; the picture does not (focus sits in the sheet) |
| sheet title "Você tem uma consulta sem salvar" | same | |
| draft sentence | same | "Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?", the summary format AD-034 approves |
| "Trocar pela do pedido" filled violet | same | |
| "Continuar com Fernanda Dias" outlined white | same | |
| line "Se trocar, a de Fernanda Dias é descartada. Se continuar, o pedido fica no assistente." | same | |

### `captures/15-nada.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| Hoje dimmed behind | same | |
| sheet: handle, "Assistente", "×" | same | |
| "MENSAGEM COLADA" with "Obrigado, doutora! Até quinta" in a white bubble on the left | same | |
| mark with bold "Não encontrei um pedido de consulta nesta mensagem." (two lines) | same | |
| line "Ela não pede para marcar, mudar ou cancelar." | same | |
| "Fazer outro pedido" filled violet | same | |
| "Agendar pelo formulário" outlined white | same | |

### `captures/16-indisponivel.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| Hoje dimmed behind | same | |
| sheet: handle, "Assistente", "×" | same | |
| request bubble on the right "Marcar Pedro Martins quinta às 15h" | same | |
| pink alert box: small red alert icon beside the red title "O assistente não está disponível agora." on one line | same | round 2: small icon, title on one line. Round 1: icon about twice the size, title wrapped |
| alert body "Seu pedido continua aqui. Tente de novo em alguns minutos ou agende pelo formulário." | same | |
| "Agendar pelo formulário" filled dark índigo | same | |
| "Tentar de novo" outlined white | same | |

### `captures/17-limite.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| Hoje dimmed behind | same | |
| sheet: handle, "Assistente", "×" | same | |
| "MENSAGEM COLADA" with the pasted message on the left | same | |
| pink alert box: small red alert icon beside the red title "O assistente já leu muitos pedidos hoje." | same | round 2: small icon. Note: the title now fits on one line where the capture wraps "hoje." (type width). Round 1: icon about twice the size |
| alert body "Ele volta amanhã. Seu pedido continua aqui, e o formulário funciona como sempre.", no number | same | |
| "Agendar pelo formulário" filled dark índigo, only button | same | |

### `captures/20-desktop-semana.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: logo, Hoje / Semana (Semana selected), ‹ "30 nov – 5 dez" ›, "Cancelados" link, "+ Agendar" dark button, settings button | same | |
| bar under the header, full width on a white strip: mark left, input with placeholder "Peça ao assistente. Ex.: marcar Pedro na quinta às 15h no Odonto Centro", "Enviar" violet right | same | |
| image button between input and "Enviar" | same | absent, as AD-033 requires; the input runs up to "Enviar" |
| left column: "Agora" card (Carlos Lima, Ligar, WhatsApp) and "DEPOIS, HOJE" list of three | same | |
| week grid of seven day columns, today's highlighted, appointment cards with coloured left edge, "Livre" dashed card on Qua 2 | same | |

### `captures/21-desktop-aberto.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header as in 20 | same | |
| bar with violet focus border, placeholder, "Enviar" | same | |
| image button | same | absent, as AD-033 requires |
| help line under the bar, aligned with the input | same | "Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente." without "ou um print com Ctrl+V", as AD-033 approves |
| left column and week grid pushed down below the help line | same | |

### `captures/22-desktop-colando.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header as in 20 | same | |
| bar with violet focus border holding the pasted message "Oi doutora! Consegue me encaixar na quinta à tarde? Umas 15h. É a revisão do aparelho", "Enviar" | same | |
| image button | same | absent, as AD-033 requires |
| nothing between the bar and the agenda: left column and grid start right under the bar | same | round 2: no help line under the focused bar holding the message, as AD-037 now binds. Round 1: the help line showed and pushed the agenda down |
| left column and week grid | same | |

### `captures/23-desktop-lendo.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda dimmed behind, bar empty with placeholder | same | |
| side panel on the right, full height: "Assistente", round "×" | same | |
| request bubble on the right "Marcar Pedro Martins quinta às 15h" | same | |
| mark with "Lendo o pedido" and three dots | same | |
| "Preencher sem o assistente" link, centred near the bottom | same | |
| image button left of the reply box | same | absent, as AD-033 requires |
| reply box "Ou escreva a resposta" and pale (disabled) send arrow at the bottom | same | |

### `captures/24-desktop-pergunta.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda dimmed behind | same | |
| side panel: "Assistente", "×" | same | |
| request bubble on the right | same | |
| mark with "Em qual local?" | same | |
| three full-width choice pills indented under the question, each with colour dot | same | |
| image button | same | absent, as AD-033 requires |
| reply box "Ou escreva a resposta" | same | |
| round send arrow drawn active (filled violet) beside the empty reply box | same | round 2: arrow drawn active (filled violet). Round 1: drawn disabled (pale lilac) |

### `captures/25-desktop-resposta.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda dimmed behind | same | |
| side panel: "Assistente", "×" | same | |
| "MENSAGEM COLADA" with the pasted message on the left | same | |
| mark with "Em qual local?" | same | |
| "Odonto Centro" on the right in índigo | same | |
| mark with "Qual o nome do paciente?" | same | |
| image button | same | absent, as AD-033 requires |
| reply box holding "Pedro Martins" with violet border, active send arrow | same | |

### `captures/26-desktop-agendar.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda dimmed behind, bar with placeholder and "Enviar" | same | image button absent, as AD-033 requires |
| centred dialog: "Nova consulta", round "×" | same | |
| banner: mark, "Preenchido pelo assistente. Confira e salve.", "Ver conversa" right | same | note: the sentence wraps to two lines ("Confira e / salve.") where the capture keeps it on one |
| Paciente "Pedro Martins" | same | |
| Telefone (opcional), placeholder | same | |
| Dia chips Hoje, Amanhã, "Qui, 3 dez" selected | same | |
| fourth chip "Outro dia…" | same | absent, as AD-036 approves |
| Início 15:00 and Duração 60 min side by side | same | |
| Local chips, Odonto Centro selected, Consultório Jardins on a second line | same | |
| summary "Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro" | same | |
| "Salvar" full width | same | |

### `captures/27-desktop-substituir.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header dimmed | same | |
| bar behind the dim, with violet focus border, holding the pasted message "Oi doutora! Consegue me encaixar na quinta à tarde? Umas 15h. É a revisão do aparelho" | same | round 2: bar empty with the placeholder, no focus border, the departure AD-038 approves |
| image button in the bar | same | absent, as AD-033 requires |
| agenda dimmed behind | same | |
| centred dialog "Você tem uma consulta sem salvar" | same | |
| draft sentence | same | "Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?", as AD-034 approves |
| "Trocar pela do pedido" filled violet | same | |
| "Continuar com Fernanda Dias" outlined | same | |
| line "Se trocar, a de Fernanda Dias é descartada. Se continuar, o pedido fica no assistente." | same | |

### `captures/33-desktop-nada.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda dimmed behind, bar empty | same | |
| side panel: "Assistente", "×" | same | |
| "MENSAGEM COLADA" with "Obrigado, doutora! Até quinta" | same | |
| mark with bold "Não encontrei um pedido de consulta nesta mensagem." | same | |
| "Ela não pede para marcar, mudar ou cancelar." | same | |
| "Fazer outro pedido" filled violet and "Agendar pelo formulário" outlined, at the bottom | same | |

### `captures/34-desktop-indisponivel.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda dimmed behind | same | |
| side panel: "Assistente", "×" | same | |
| request bubble on the right | same | |
| pink alert box: small red alert icon beside red title "O assistente não está disponível agora." | same | round 2: small icon. Round 1: about 1.7 times the size |
| alert body "Seu pedido continua aqui. Tente de novo em alguns minutos ou agende pelo formulário." | same | |
| "Agendar pelo formulário" filled índigo and "Tentar de novo" outlined, at the bottom | same | |

### `captures/35-desktop-limite.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| agenda dimmed behind | same | |
| side panel: "Assistente", "×" | same | |
| "MENSAGEM COLADA" with the pasted message | same | |
| pink alert box: small red alert icon beside red title "O assistente já leu muitos pedidos hoje." | same | round 2: small icon. Round 1: about 1.7 times the size |
| alert body "Ele volta amanhã. Seu pedido continua aqui, e o formulário funciona como sempre.", no number | same | |
| "Agendar pelo formulário" only, at the bottom | same | |
