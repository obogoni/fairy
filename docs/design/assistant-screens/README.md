# Assistant screens

The assistant's screens, drawn for [#39](https://github.com/obogoni/fairy/issues/39) from the [design document](../../../.design/ai-assistant.md#open). Every screen is drawn for the phone at 390 × 844, and all but the two Android share screens also for a desktop browser at 1440 × 900. UI text is PT-BR. They follow the [agenda screens](../agenda-screens/README.md): same colours, type and workplace dots.

**Live canvas:** [Claude Design canvas, page "Assistente"](https://claude.ai/artifact/3tPLBYNWH1CV7PPsgTk3qF#page-assistente). It is a clickable prototype: Play on any screen follows the links between screens. The canvas is private to obogoni until shared. The PNGs below are exports of it, and `source/` holds each screen's canvas file.

## What the dentist sees

- **Writing comes first.** The bar on Hoje and the week reads "Peça ao assistente", with "Escreva ou cole do WhatsApp" beneath. The dentist writes a request in their own words ("marcar Pedro quinta às 15h"), or pastes a patient's message, or attaches a screenshot. The assistant reads all three the same way.
- **Fixed help, not suggestions.** The open box shows one placeholder example and the line "Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente." Both are fixed text in the client: nothing is generated, no agenda data is read, and no turn is spent before the dentist sends something.
- **The assistant's mark** is the logo's yellow star `#FFC94A` on índigo `#2A1E5C`. It marks the bar, each question, and the banner on a screen it filled in. It has no name or character.
- **The conversation** is titled "Assistente". What the dentist wrote or answered sits on the right in índigo. A pasted message sits on the left, labelled "Mensagem colada" ("Mensagem compartilhada" when it came from Android's share menu). Questions are about one field, with choices as taps where there are choices, and the box below always takes a typed answer.
- **Nothing is saved from the conversation.** A proposal opens the booking, edit or appointment screen the dentist already knows, with a banner saying the assistant filled it in and a "Ver conversa" link back. Saving goes through that screen's button. A proposed date always shows its weekday, in the day pill and in the summary above Salvar.
- **The plain form is never more than one tap away**: the round "+" next to the bar on the phone, "Agendar" in the desktop header, "Preencher sem o assistente" while reading, and "Agendar pelo formulário" when nothing is found or the assistant is unavailable.

## Screens by state

Every state listed in #39 and in the design document's "Needs design" items, mapped to the screens that answer it.

| # | Phone | Desktop | State it answers | Slice |
|---|---|---|---|---|
| 01 | [Hoje](01-hoje.png) | [desktop](20-desktop-semana.png) | the bar on Hoje, empty: "Peça ao assistente", screenshot button, "+" for the plain form | Message box |
| 02 | [Semana](02-semana.png) | [desktop](20-desktop-semana.png) | the same bar on the week | Message box |
| 03 | [Aberto](03-aberto.png) | [desktop](21-desktop-aberto.png) | the box open and empty: one example in the placeholder, the fixed help line, "Colar mensagem" and "Anexar print" | Message box |
| 04 | [Colando](04-colando.png) | [desktop](22-desktop-colando.png) | a patient's message pasted, before sending | Message box |
| 05 | [Lendo](05-lendo.png) | [desktop](23-desktop-lendo.png) | reading a request the dentist wrote; "Preencher sem o assistente" | Message box |
| 06 | [Pergunta](06-pergunta.png) | [desktop](24-desktop-pergunta.png) | a question about one field, with choices as taps ("Em qual local?") | Message box |
| 07 | [Resposta](07-resposta.png) | [desktop](25-desktop-resposta.png) | a pasted message with no name: the place answered by a tap, the name answered by typing | Message box |
| 08 | [Agendar](08-agendar.png) | [desktop](26-desktop-agendar.png) | the proposal handed to the booking screen, filled in, weekday beside the date | Message box |
| 09 | [Substituir](09-substituir.png) | [desktop](27-desktop-substituir.png) | an unsaved booking already in the tab: switch to the proposal or keep it, nothing lost silently | Message box |
| 10 | [Várias](10-varias.png) | [desktop](28-desktop-varias.png) | several matching appointments, each with name, day, time and place; "Nenhuma destas" | Move and cancel |
| 11 | [Nenhuma](11-nenhuma.png) | [desktop](29-desktop-nenhuma.png) | no matching appointment: asks which, with "Procurar na agenda" | Move and cancel |
| 12 | [Editar](12-editar.png) | [desktop](30-desktop-editar.png) | the move handed to the edit screen, before and after with weekdays | Move and cancel |
| 13 | [Cancelar](13-cancelar.png) | [desktop](31-desktop-cancelar.png) | the cancel handed to the appointment screen, with "Cancelar consulta" at hand and its undo as today | Move and cancel |
| 14 | [Print](14-print.png) | [desktop](32-desktop-print.png) | a screenshot attached, with an optional note; the chat header's name becomes the patient name. On desktop, Ctrl+V or drag onto the bar | Screenshots |
| 15 | [Nada](15-nada.png) | [desktop](33-desktop-nada.png) | nothing to do ("obrigado!"): "Fazer outro pedido" or the plain form | Message box |
| 16 | [Indisponível](16-indisponivel.png) | [desktop](34-desktop-indisponivel.png) | assistant unavailable (monthly limit, provider refusal or timeout): the request stays, with the plain form and "Tentar de novo" | Message box |
| 17 | [Limite](17-limite.png) | [desktop](35-desktop-limite.png) | the tenant's daily cap: back tomorrow, the request stays, with the plain form. The cap's number is not shown | Message box |
| 18 | [Compartilhado](18-compartilhado.png) | — | Siso opened from Android's share menu: the message arrives, tagged, and the first turn starts | Share target |
| 19 | [Compartilhar sem sessão](19-compartilhar-sem-sessao.png) | — | shared while signed out: sign in first; the content is gone, so the screen asks to share again | Share target |

## Desktop layout

- **The bar** sits under the header, across the page, above today and the week. "Agendar" stays in the header. With the bar focused, the help line appears beneath it.
- **The conversation** opens as a side panel on the right, like an appointment, so the week stays in view.
- **The booking and edit proposals** open as the same centred dialog as the plain form. The cancel proposal opens the appointment's side panel.

## Sample data

All names, phones and messages on the screens are invented. No real patient message was used.
