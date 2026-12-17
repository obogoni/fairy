verified_sha: 2c6e34a74a944e93bd7f9ae380f42a449e0f7ade
fix_pass_sha: 47d0d55a889bb7b28a3bca3f5523a7e4ab5893c7

# Review: Screens (FRY-75)

## Verdict

**Mostly done. Three small `differs` findings, and nothing blocks.** Every state in `docs/design/README.md`'s index that the app on `main` can show has a picture and a masked aria snapshot at each width it exists on: 72 new PNGs and 72 new aria files, and Hoje's FRY-73 baselines are unchanged. Nothing under `src/` changed (`git diff c275d80 --stat -- src` is empty), and no `tests/e2e/*` helper changed. `pnpm build && pnpm screens --repeat-each=3` passed at this sha: 223 passed, 6 skipped (Semana and Mês: a day are `phoneOnly`), in 3.2 min. Gate 8 on the pull request could not be checked because no PR exists yet. All three findings are `differs` rows. Two are cheap test fixes and one is the screens projects' browser locale. None of them loses data or misstates money or stock. No probe was owed: no suspicion fell in that class, and no quoted reply looked broken.

How I checked:
- I read the request, FRY-75's Done when, the plan's criteria, its Must never rows, Out of scope and each `## Answers` reply against the diff.
- I ran the suite three times through the Docker browser. That is the running app at 390 × 844 and 1440 × 900, scale 2, brought to each state by the tests and compared at 0 px tolerance.
- I put each committed baseline beside its capture and inventoried it (pairs in `/tmp/fry75-review/pairs/`, outside the repo).

I changed no data. The tests used their own e2e database (`fairy_e2e_wt_gardening_fry_75_screens`) and stubbed in the browser what they stub.

### Request and answers, sentence by sentence

| Source | Clause | Built |
| --- | --- | --- |
| Ticket | one `tests/screens/<screen>.spec.ts` per screen | One per area (agenda, appointment, settings, assistant, month), as the plan's Shape 2 approves |
| Ticket | clock pinned, invented data seeded with the e2e helpers | Yes. `monday`, `pinClock`, `seed`, `assistantMonday`, `julianas` and `stubTurns`. Já salvo also does a direct `insert` through `asOwner` (still invented data) |
| Ticket | `pnpm screens:update`, committed in `__screens__/` | Yes, with the names the criteria give |
| Ticket DoD 1 | each index state, phone and desktop, or its one width | Yes (see the index check below) |
| Ticket DoD 2 | taken from the app as on `main`, no client change | `src/` is untouched. The time inputs are drawn in the en-US 12-hour form (Finding 1) |
| Ticket DoD 3 | `--repeat-each=3` passes; Gate 8 passes on the PR | The local run passes. Gate 8 is not verifiable: no PR yet |
| Q1 "Built states only" | Print and Compartilhado excluded | Yes. No Print button is pictured, and the bar has no image button |
| Q2 "Viewport, as Hoje" | viewport, not full page | Yes. `toHaveScreenshot` is called without `fullPage` |
| Q3 "One PR, slice commits" | S1-S5 commits | Five commits, one per slice. The single PR is not open yet |
| Q4 "List is right" | Must never rows 1-4 | Row 1: only invented names and phones (`119000000x`); the refused address is `dra.exemplo@gmail.com`. Row 2: 3 runs green. Row 3: `src/` diff empty. Row 4: every index state is a criterion or Out of scope |

### Index, row by row

| Index row | Pictured |
| --- | --- |
| Entrar, Acesso recusado, Primeiro uso | entrar, acesso-recusado, acesso-recusado-nao-confirmado, primeiro-uso. Phone and desktop |
| Hoje, Semana, desktop today and week | hoje (FRY-73, unchanged). semana on the phone. The desktop week is hoje-screens-desktop |
| Dia livre, Falha ao carregar, Carregando | dia-livre, falha-ao-carregar, carregando. Phone and desktop |
| Appointment 08-17 | consulta, agendar, sobreposicao, ja-salvo, nao-confirmado, sessao-expirada, editar, cancelada, cancelados, faltou. Phone and desktop |
| Ajustes, Arquivar | ajustes, arquivar. Phone and desktop |
| Assistant 03-17 | aberto, colando, lendo, pergunta, resposta, agendar, substituir, varias, nenhuma, editar, cancelar, nada, indisponivel, limite. Phone and desktop. Print (14/32) and Compartilhado (18/19) are Out of scope |
| Mês 01-05 | mes on phone and desktop (the desktop with Fri 18 chosen), mes-dia on the phone, mes-dia-livre on phone and desktop |
| Installed app | Out of scope (not a page) |

## Capture inventories

Each table puts the capture (left) against the committed baseline. The baseline is the running app at that size, re-taken and matched at 0 px in each of the three runs. A row covers one element or one group of like elements, and names each text it holds. The spec approves:
- data and copy that the app on `main` draws differently. The plan's "Differences from the source": captures bind only which state;
- the assistant bar and "Mês" tab that replace the floating "Agendar" in pre-assistant agenda captures (index note);
- the missing Print / Anexar print (Out of scope);
- the empty Agendar form (criterion 13).

Each of these is marked `same (approved)` and is not counted.

### agenda-screens 01 / 21 - Entrar (entrar)

| Thing | Phone | Desktop |
| --- | --- | --- |
| Tooth logo with star, "siso" wordmark | same | same |
| "Sua agenda de todos os consultórios, num lugar só." | same | same |
| "Entrar com Google" pill, G icon, border | same | same |
| "O Siso é só para convidados. Entre com o e-mail que recebeu o convite." | same | same |
| Lavender background, centred column; phone button at foot | same | same |

### 02 / 22 - Acesso recusado (acesso-recusado; nao-confirmado has no capture)

| Thing | Phone | Desktop |
| --- | --- | --- |
| Lock in yellow circle | same | same |
| "Este e-mail não tem convite" heading | same | same |
| "Você entrou como **dra.exemplo@gmail.com**. O Siso funciona só com convite, então nada foi criado." | same | same |
| White card "O que fazer agora" + text | same | same |
| "Entrar com outra conta" purple pill | same | same |
| nao-confirmado: heading "Não conseguimos confirmar este e-mail", Gmail advice, same button | drawn, no capture (criterion 6) | drawn |

### 03 / 23 - Primeiro uso

| Thing | Phone | Desktop |
| --- | --- | --- |
| Tooth, "Onde você atende?", lead text | same | same |
| "Nome do local" field, purple focus border | same | same |
| Field value "Clínica Bela Vista" | same (approved): empty in the app | same (approved): empty |
| "Outros locais você adiciona depois, em Ajustes." | same | same |
| "Continuar" pill | same | same |

### assistant-screens 02 - Semana (phone)

| Thing | Phone |
| --- | --- |
| Header siso + settings icon; "30 nov – 5 dez", "Semana", ‹ › | same |
| Tabs Hoje / Semana (active) | same (approved): app adds "Mês" |
| Seg 30 · hoje card: 08:30 Ana Souza (dimmed), 10:00 Carlos Lima "agora", 11:30 Juliana, 14:00 Marcos, 15:30 Beatriz, dots and places | same |
| Ter 1: Paulo Mendes 09:00, Renata Costa 16:00 | same (approved): only Paulo Mendes is seeded |
| Qua 2 "Livre" dashed row | same |
| Qui 3 card | same (approved): Clara Ribeiro 16:00 |
| Bottom bar "Peça ao assistente / Escreva ou cole do WhatsApp", image button, round "+" | same (approved): no image button (AD-033) |

### 06 / 24 - Dia livre

| Thing | Phone | Desktop |
| --- | --- | --- |
| Date "Quarta, 2 de dezembro" | same (approved): "Segunda, 30 de novembro" | n/a |
| "Hoje" title, tabs, settings | same (approved): "Cancelados" link and "Mês" tab | same (approved): Semana/Mês tabs, bar |
| Free-day card: tooth in yellow circle, "Dia livre", "Nenhuma consulta hoje, em nenhum local.", "+ Agendar consulta" | same | same |
| "Próxima: amanhã, 08:00 · Tiago Nunes" chip | same | same |
| "Agenda atualizada às 07:42" | same | same |
| Week columns (desktop) full of other patients | n/a | same (approved): only Ter 1 Tiago Nunes; Monday is today |
| Assistant bar / FAB | same (approved) | same (approved) |

### 07 / 25 - Falha ao carregar

| Thing | Phone | Desktop |
| --- | --- | --- |
| Pink-bordered card, crossed wifi in pink circle | same | same |
| "Não foi possível carregar sua agenda" | same | same |
| "Isso não quer dizer que o dia está livre. Confira a conexão e tente de novo." | same | same |
| "Tentar de novo" dark pill with refresh icon | same | same |
| Footnote "Para não te mandar ao lugar errado…" | same | same |
| Date line | same (approved): Segunda, 30 | n/a |

### 38 / 39 - Carregando

| Thing | Phone | Desktop |
| --- | --- | --- |
| Header, date "Segunda, 30 de novembro", "Hoje" | same | same |
| Floating tooth, stars, shadow | same (two stars, animation frozen) | same |
| "Carregando sua agenda..." | same | same |
| Bar / tabs | same (approved) | same (approved) |

### 08 / 26 - Consulta

| Thing | Phone | Desktop |
| --- | --- | --- |
| "‹ Hoje" back link | same | same |
| Odonto Centro dot, "Juliana Rocha", "Segunda, 30 nov · 11:30 – 12:30 · 60 min" | same | same |
| Phone "(11) 90000-0002", Ligar / WhatsApp pills, hint | same | same |
| Actions: Mover, Corrigir, Cancelar consulta (red), Faltou with "Disponível depois do horário da consulta" | same | same |
| Desktop backdrop: today card Carlos Lima, week | n/a | same (approved): week otherwise empty |

### 09 / 27 - Agendar

| Thing | Phone | Desktop |
| --- | --- | --- |
| "Nova consulta", close × | same | same |
| Paciente "Fernanda Dias" | same (approved): empty (criterion 13) | same (approved) |
| Telefone placeholder "(11) 90000-0000" | same | same |
| Dia chips Hoje (on) / Amanhã / Outro dia… | same | same |
| Início "14:30" | **differs**: empty field drawn as "--:-- --" (12-hour, en-US) | **differs**: "--:-- --" |
| Duração "60 min", Local chips (Clínica Bela Vista on) | same | same |
| Summary "Hoje, 14:30 – 15:30 · Clínica Bela Vista" | same (approved): absent while empty | same (approved) |
| "Salvar" pill | same | same |

### 10 / 29 - Sobreposição

| Thing | Phone | Desktop |
| --- | --- | --- |
| Dimmed form: Fernanda Dias / blank / "Hoje · 14:30 · 60 min" | same | same |
| Warning triangle in yellow circle | same | same |
| "Esse horário já tem consulta" | same | same |
| Clash row "14:00 – 15:00 Marcos Pereira · Consultório Jardins" | same | same |
| "Nada foi salvo ainda…" | same | same |
| "Salvar mesmo assim" / "Voltar e ajustar" | same | same |

### 11 / 30 - Já salvo

| Thing | Phone | Desktop |
| --- | --- | --- |
| Dimmed form "Hoje · 14:30 · 60 min" | same (approved): 17:00 | n/a (backdrop agenda) |
| Green check, "Essa consulta já estava salva" | same | same |
| "O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:" | same | same |
| Saved card "Hoje, 14:30 · Fernanda Dias · Clínica Bela Vista" | **differs**: "Amanhã, 09:00 · Fernanda Dias · Odonto Centro", not what the form behind it sent (Finding 2) | **differs**: same |
| "Ver na agenda" / "Corrigir esta consulta" | same | same |

### 12 / 31 - Não confirmado

| Thing | Phone | Desktop |
| --- | --- | --- |
| Dimmed form | same (approved): 17:00 | same |
| Crossed wifi, "Não conseguimos confirmar o salvamento" | same | same |
| Two paragraphs ("A conexão caiu…", "O que você digitou continua aqui…") | same | same |
| "Tentar de novo" dark / "Voltar ao formulário" | same | same |

### 13 / 32 - Sessão expirada

| Thing | Phone | Desktop |
| --- | --- | --- |
| Lock in lilac circle, "Sua sessão terminou" | same | same |
| "Por segurança, entre de novo para salvar. Nada foi salvo ainda." + "Depois de entrar…" | same | same |
| "Entrar com Google" pill | same | same |

### 14 / 28 - Editar

| Thing | Phone | Desktop |
| --- | --- | --- |
| "Editar consulta", × | same | same |
| Paciente "Juliana Rocha", Telefone "(11) 90000-0002" | same | same |
| Dia chip "Ter, 1 dez" on | same (approved): unchanged appointment, "Hoje" on and "Outro dia…" | same (approved) |
| Início "11:30" | **differs**: "11:30 AM" | **differs**: "11:30 AM" |
| Duração 60 min; Odonto Centro on | same | same |
| "Era seg 30, 11:30 → agora ter 1…" | same (approved): absent, nothing changed | same (approved) |
| "Salvar alterações" | same | same |

### 15 / 33 - Cancelada

| Thing | Phone | Desktop |
| --- | --- | --- |
| "Cancelados (2)" link | same (approved): "Cancelados (1)" | same ("Cancelados") |
| Now card Carlos Lima, Ligar / WhatsApp | same | same |
| Depois list without Juliana: Marcos 14:00, Beatriz 15:30 "sem telefone" | same | same |
| "Mais cedo: 08:30 Ana Souza · Ver" | same | n/a |
| Toast "Consulta de Juliana Rocha cancelada. O horário ficou livre." + yellow "Desfazer" | same | same |
| Floating "+ Agendar" | same (approved): assistant bar + round "+" | n/a |

### 16 / 34 - Cancelados

| Thing | Phone | Desktop |
| --- | --- | --- |
| "‹ Hoje", "Segunda, 30 de novembro", "Cancelados" | same | same |
| Day arrows ‹ › | same (approved): app shows them | same |
| Lead "Consultas canceladas liberam o horário…" | same | same |
| Rows: struck 11:30 Juliana Rocha / Odonto Centro, "Desfazer" | same | same |
| Second row 16:30 Rafael Gomes / Clínica Bela Vista | same (approved): 15:30 Beatriz Alves / Consultório Jardins | same (approved) |
| Info note "Se o horário já foi ocupado…" | same | same |

### 17 / 35 - Faltou

| Thing | Phone | Desktop |
| --- | --- | --- |
| Patient | same (approved): Carlos Lima 10:00-11:00, already started at 10:20, so "Faltou" is reachable (`isPast`) | same (approved) |
| Red "Faltou" badge | same | same |
| Phone card, Ligar / WhatsApp | same | same |
| Yellow note "Isto é só um marcador na agenda…" | same | same |
| "Desfazer falta" row, "Para mover ou cancelar, desfaça a falta primeiro." | same | same |

### 18 / 36 - Ajustes

| Thing | Phone | Desktop |
| --- | --- | --- |
| "‹ Agenda", "Ajustes" | same | same |
| LOCAIS: three places with dots, "Arquivar" links; "Nome do novo local" + "Adicionar" | same (row spacing slightly tighter in the app) | same |
| AGENDA: Duração padrão 60 min + hint; Fuso horário "Brasília (GMT-3)" + hint | same | same |
| CONTA: "Você entra com sua conta Google.", red-outlined "Sair de todos os aparelhos" | same | same |

### 19 / 37 - Arquivar

| Thing | Phone | Desktop |
| --- | --- | --- |
| Archive icon in yellow circle, "Arquivar Odonto Centro?" | same | same |
| "**Há 4 consultas futuras nesse local.** Elas continuam…" | same (approved): "Há 3" | same (approved) |
| "Depois de arquivado…" | same | same |
| "Arquivar mesmo assim" dark / "Manter local" | same | same |
| Backdrop: blank skeleton cards | same (approved): the real Ajustes page | same |

### assistant-screens 03 / 21 - Aberto

| Thing | Phone | Desktop |
| --- | --- | --- |
| Sheet "Assistente", ×, "O que você quer agendar, mudar ou cancelar?" | same | n/a (bar) |
| Textarea placeholder "Ex.: marcar Pedro na quinta às 15h no Odonto Centro", focus border | same | same |
| Hint "Dá para marcar, remarcar ou cancelar…" | same | same (approved): no "ou um print com Ctrl+V" |
| "Colar mensagem" + "Anexar print" | same (approved): only "Colar mensagem" | n/a; the image button is approved absent |
| Disabled "Enviar", "O assistente preenche a consulta. Nada é salvo sem você." | same | same |
| "Cancelados (1)" behind | same (approved): "Cancelados" | same |

### 04 / 22 - Colando

| Thing | Phone | Desktop |
| --- | --- | --- |
| "MENSAGEM COLADA" label, pasted text "Oi doutora! Consegue me encaixar…" | same | same (in the bar) |
| Hint "Dá para acrescentar algo antes de enviar…" | same | n/a |
| "Print" + "Enviar" | same (approved): "Enviar" only | same (approved): no image button |

### 05 / 23 - Lendo

| Thing | Phone | Desktop |
| --- | --- | --- |
| Request bubble "Marcar Pedro Martins quinta às 15h" | same (approved): "… no Odonto Centro" | same (approved) |
| Star + "Lendo o pedido" + dots | same | same |
| "Preencher sem o assistente" | same | same |
| Reply field "Ou escreva a resposta", disabled → | same (approved): no image button | same (approved) |

### 06 / 24 - Pergunta

| Thing | Phone | Desktop |
| --- | --- | --- |
| Request bubble | same | same |
| "Em qual local?" + three place chips with dots | same | same |
| Reply field + purple → | same (approved): no image button | same (approved) |

### 07 / 25 - Resposta

| Thing | Phone | Desktop |
| --- | --- | --- |
| "MENSAGEM COLADA" quote | same | same |
| "Em qual local?" → "Odonto Centro" bubble; "Qual o nome do paciente?" | same | same |
| "Pedro Martins" typed in the reply field, not yet sent | same (approved): sent as a bubble, followed by "Lendo o pedido" (criterion 27: "after a tapped and a typed answer") | same (approved) |
| Sheet height | same (approved): the app's sheet is shorter | n/a |

### 08 / 26 - Assistente: Agendar

| Thing | Phone | Desktop |
| --- | --- | --- |
| Banner: star, "Preenchido pelo assistente. Confira e salve.", "Ver conversa" | same | same |
| Paciente "Pedro Martins" | same | same |
| Telefone placeholder | same (approved): "(11) 98765-4321" | same (approved) |
| Dia "Qui, 3 dez" on; "Outro dia…" | same (approved): no "Outro dia…" chip | same (approved) |
| Início "15:00" | **differs**: "03:00 PM" | **differs**: "03:00 PM" |
| Odonto Centro on; summary "Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro"; Salvar | same | same |

### 09 / 27 - Substituir

| Thing | Phone | Desktop |
| --- | --- | --- |
| "Você tem uma consulta sem salvar" | same | same |
| "Fernanda Dias, hoje às 14:30, na Clínica Bela Vista. O que fazer com ela?" | same (approved): "Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista." | same (approved) |
| "Trocar pela do pedido" / "Continuar com Fernanda Dias", footnote | same | same |
| Backdrop form, Início "14:30" | **differs**: "02:30 PM" | n/a (Hoje behind) |
| Desktop bar holds the pasted message | n/a | same (approved): placeholder |

### 10 / 28 - Várias

| Thing | Phone | Desktop |
| --- | --- | --- |
| Bubble "Remarcar a Juliana de quinta para sexta, mesmo horário" | same | same |
| "Qual consulta?", "Encontrei duas com esse nome." | same | same |
| Cards Juliana Rocha Qui 3 dez 11:30 Odonto; Juliana Moraes 16:00 Clínica | same | same |
| "Nenhuma destas" | same | same |

### 11 / 29 - Nenhuma

| Thing | Phone | Desktop |
| --- | --- | --- |
| Teresa's message as a "MENSAGEM COLADA" quote card | **differs**: dark typed bubble; the test types the patient's message instead of pasting it (Finding 3) | **differs**: same |
| "Qual consulta?" + "Não encontrei consulta marcada com esse nome nas próximas 6 semanas…" | same | same |
| "Procurar na agenda" | same | same |
| Reply field "Nome do paciente" | same (approved): no image button | same (approved) |

### 12 / 30 - Assistente: Editar

| Thing | Phone | Desktop |
| --- | --- | --- |
| Banner "Remarcação pedida na mensagem. Confira e salve.", "Ver conversa" | same | same |
| Juliana Rocha, (11) 90000-0002, "Sex, 4 dez" on | same (approved): no "Outro dia…" | same (approved) |
| Início "11:30" | **differs**: "11:30 AM" | **differs**: "11:30 AM" |
| Summary "Era qui 3, 11:30 → agora **sexta, 4 dez**, 11:30 · Odonto Centro" | same (approved): "agora sex 4, 11:30", not bold | same (approved) |
| "Salvar alterações" | same | same |

### 13 / 31 - Assistente: Cancelar

| Thing | Phone | Desktop |
| --- | --- | --- |
| Back link "‹ Hoje" | same (approved): "‹ Semana" (a Thursday appointment) | same (approved) |
| Juliana Rocha, "Quinta, 3 dez · 11:30 – 12:30 · 60 min" | same | same |
| Lilac card: "Pedido para cancelar esta consulta.", hint, red "Cancelar consulta", "Não é esta" | same | same |
| Actions card with phone line "Ligar ou WhatsApp" | same (approved): full phone card with pills, plus Faltou row | same (approved) |

### 15 / 33 - Nada

| Thing | Phone | Desktop |
| --- | --- | --- |
| "MENSAGEM COLADA" "Obrigado, doutora! Até quinta" | same | same |
| "Não encontrei um pedido de consulta nesta mensagem." + "Ela não pede…" | same | same |
| "Fazer outro pedido" / "Agendar pelo formulário" | same | same |

### 16 / 34 - Indisponível

| Thing | Phone | Desktop |
| --- | --- | --- |
| Request bubble | same (approved): "… no Odonto Centro" | same (approved) |
| Pink alert "O assistente não está disponível agora." + text | same | same |
| "Agendar pelo formulário" dark / "Tentar de novo" | same | same |

### 17 / 35 - Limite

| Thing | Phone | Desktop |
| --- | --- | --- |
| Pasted quote | same | same |
| Pink alert "O assistente já leu muitos pedidos hoje." + "Ele volta amanhã…" | same | same |
| "Agendar pelo formulário" | same | same |

### month-screens 01 / 04 - Mês

| Thing | Phone | Desktop |
| --- | --- | --- |
| "2026 / Dezembro" (phone), "Dezembro 2026" (desktop), ‹ › | same | same |
| Tabs, Mês active | same (approved): no "Hoje" tab on desktop | same (approved) |
| Grid Seg–Dom, today 14 with yellow ring, chosen 18 with dark ring (desktop) | same | same |
| Day tints and counts across 1–2 / 3–4 / 5+ | same (approved): fewer busy days, every level present | same (approved) |
| Legend Livre / 1–2 / 3–4 / 5 ou mais + hint | same | same |
| Desktop side panel "Dia escolhido · Sexta, 18 de dezembro · 7 CONSULTAS" and 7 rows | n/a | same (approved): other names and times |

### 02 - Mês: Dia (phone)

| Thing | Phone |
| --- | --- |
| "‹ Dezembro", "Sexta, 18", ‹ ›, tabs | same |
| "7 CONSULTAS" + seven rows with time, name, dot, place | same (approved): different names and times |
| Bar | same |

### 03 / 05 - Mês: Dia livre

| Thing | Phone | Desktop |
| --- | --- | --- |
| "Quarta, 23" / panel "Quarta, 23 de dezembro · SEM CONSULTAS" | same | same |
| Free-day card "Nenhuma consulta nesta quarta, em nenhum local.", "+ Agendar consulta" | same | same |
| "Próxima: seg 28, 08:30 · Ana Souza" | same (approved): "ter 29, 08:00 · Ana Souza" | n/a |
| Day 23 with dark ring in the grid | n/a | same |

## Findings

No probe was run. No suspicion fell in the probe classes (money, stock or data lost or misstated, a wrong refusal, a broken quoted reply). These are the `differs` rows.

1. **Time inputs are pictured in the 12-hour en-US form, not as a pt-BR browser draws them.** Agendar shows "--:-- --". Editar and Assistente: Editar show "11:30 AM". Assistente: Agendar shows "03:00 PM". Substituir's form shows "02:30 PM". The captures, and a Brazilian dentist's browser, show "14:30", "11:30" and "15:00". The cause is likely the `screens-phone` and `screens-desktop` projects in `playwright.config.ts`: they set no `locale`, so the Docker browser renders native time controls in its default en-US. The config is FRY-73's, but these are the first baselines with a time input. If FRY-71 or a later change adds `locale: 'pt-BR'`, all five pictures will diff for a reason that has nothing to do with the restyle. Rows: agendar, editar, assistente-agendar, assistente-editar, assistente-substituir (phone and desktop where drawn).
2. **Já salvo pictures a stored booking that is not the one sent.** The form behind the sheet sent "Hoje · 17:00 · Clínica Bela Vista". The sheet says "Amanhã, 09:00 · Odonto Centro", because the test inserts the earlier row with a different date, time and workplace (`appointment.spec.ts`, Já salvo). The app can reach that state (send, change the draft, resend). Criterion 15, though, is "the same booking is sent again", and capture 11/30 draws the card equal to the form.
3. **Nenhuma pictures Teresa's message typed, not pasted.** Capture 11/29 draws it as a "MENSAGEM COLADA" quote. The test sends it with `write()`, so it becomes a dark request bubble. `paste()` already exists in the same file.

## Notes

- Gate 8 on the pull request (criterion 2, DoD 3) is unchecked: the branch has no PR yet.
- The plan's "Review" line in the working tree (`sent at 2c6e34a`) is the only uncommitted change.
- `dra.exemplo@gmail.com` is a plausible real Gmail address committed in two pictures. It is a dentist's address, not a patient's, so Must never row 1 holds, but an `example.com` address would carry no risk.
- Arquivar's "Há 3 consultas futuras" depends on the e2e server's real clock: seeds are in 2099 and `monday`'s Nov 30 week is already past. That is stable from now on.
- Faltou marks Carlos Lima (10:00, already started at 10:20), not the capture's Ana Souza. It is reachable, and it turns the desktop today card into "Próxima: Juliana Rocha".
- Resposta pictures the answer sent and the third turn held ("Lendo o pedido"), not the capture's typed-but-unsent answer. The criterion's wording allows both.
- The modal states' aria snapshots hold only the dialog, because the page behind is inert. The pictures still cover the backdrop.
- Hoje's baselines are unchanged and `hoje.spec.ts` now uses `shoot` with the same names, as the plan allows.
- The month uses "today" Mon 14 Dec, not the captures' Monday. The plan's Assumptions approve "Mês in December 2026".
- About 72 new PNGs, close to the plan's estimate of 66.
