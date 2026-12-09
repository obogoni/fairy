# Message box checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`; `pnpm build`
Run unit: `pnpm vitest run --project unit --reporter=verbose`
Run int: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
Run e2e: `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test --reporter=list`
Plan: `.specs/features/message-box/plan.md`

44 checks in 3 slices · 2 one-way doors · 0 open, of which 0 block

Proofs run with Node 26 on `PATH` and Docker available. Every e2e test runs in the `phone` (Pixel 7) and `desktop` projects; a test that belongs to one width skips itself in the other, so its proof names that project only. The browser sits in `Asia/Tokyo`, the tenant in `America/Sao_Paulo`, and every dated e2e test pins the browser clock. In the e2e tests `POST /assistant/turns` is answered by a Playwright route that parses every request with `assistantTurnRequestSchema` and fails the test on a request the server would refuse; the endpoint itself is #41's, proven by its integration tests with the fake provider. Pictures are taken at 390 × 844 and 1440 × 900, scale 2, on the captures' Monday (30 November 2026, 10:20 in São Paulo, `tests/e2e/agenda-support.ts`), with the proposal "Pedro Martins, Qui 3 dez, 15:00, 60 min, Odonto Centro".

## Checks

### S1 - A written or pasted request becomes a filled booking screen

**C1** - On the phone Hoje and Semana show the bar "Peça ao assistente" / "Escreva ou cole do WhatsApp" with the assistant's mark and the round "+" beside it, as in `.specs/features/message-box/captures/01-hoje.png` and `.specs/features/message-box/captures/02-semana.png`, with no image button; "+" is named "Agendar" and opens Nova consulta as "Agendar" did (AC 1)
Proof: browser - at 390 × 844 on the captures' Monday, open Hoje, save `captures/01-hoje.running.png`
Proof: browser - at 390 × 844 on the captures' Monday, open Semana, save `captures/02-semana.running.png`
Proof: run e2e | ✓ [phone] › e2e/assistant-box.spec.ts › the phone bar and its plus on Hoje and Semana

**C2** - Tapping the bar on the phone opens the sheet of `.specs/features/message-box/captures/03-aberto.png`: "Assistente", "×", "O que você quer agendar, mudar ou cancelar?", the placeholder "Ex.: marcar Pedro na quinta às 15h no Odonto Centro", the help line, "Colar mensagem", "Enviar" and "O assistente preenche a consulta. Nada é salvo sem você.", with no "Anexar print" (AC 2)
Proof: browser - at 390 × 844 on the captures' Monday, tap the bar, save `captures/03-aberto.running.png`
Proof: run e2e | ✓ [phone] › e2e/assistant-box.spec.ts › the bar opens the empty box

**C3** - On the desktop the bar sits under the header with the placeholder "Peça ao assistente. Ex.: marcar Pedro na quinta às 15h no Odonto Centro" and "Enviar", no image button, as in `.specs/features/message-box/captures/20-desktop-semana.png`; with focus and no text in it (AD-037) the line "Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente." shows beneath it, and text in the bar hides it, as in `.specs/features/message-box/captures/21-desktop-aberto.png` (AC 3)
Proof: browser - at 1440 × 900 on the captures' week, open the agenda, save `captures/20-desktop-semana.running.png`
Proof: browser - at 1440 × 900 on the captures' week, focus the bar, save `captures/21-desktop-aberto.running.png`
Proof: run e2e | ✓ [desktop] › e2e/assistant-box.spec.ts › the desktop bar under the header shows its help line on focus

**C4** - "Enviar" is disabled while the text after trimming is empty or over 4,000 characters: "" disabled, "   " disabled, "obrigado" enabled, 4,000 characters enabled, 4,001 disabled with "Mensagem longa demais. Corte um pedaço antes de enviar." under the box (AC 4)
Proof: run unit | ✓ sendable takes 1 to 4,000 characters after trimming
Proof: run e2e | ✓ [phone] › e2e/assistant-box.spec.ts › Enviar is enabled for 1 to 4,000 characters
Proof: run e2e | ✓ [desktop] › e2e/assistant-box.spec.ts › Enviar is enabled for 1 to 4,000 characters

**C5** - "Colar mensagem" puts the clipboard's text in the box with "MENSAGEM COLADA" above it and "Dá para acrescentar algo antes de enviar, como “é para a filha dela”." below it, as in `.specs/features/message-box/captures/04-colando.png`, with no "Print" (AC 5)
Proof: browser - at 390 × 844 on the captures' Monday, copy the capture's message, tap the bar, "Colar mensagem", save `captures/04-colando.running.png`
Proof: run e2e | ✓ [phone] › e2e/assistant-box.spec.ts › Colar mensagem pastes the clipboard's text and marks it

**C6** - A keyboard paste into an empty box (phone) or an empty desktop bar marks the text pasted as "Colar mensagem" does (`.specs/features/message-box/captures/04-colando.png`, `.specs/features/message-box/captures/22-desktop-colando.png`); a paste into a box that holds text does not; emptying the box removes the mark (AC 6)
Proof: browser - at 1440 × 900 on the captures' week, paste the capture's message into the bar, save `captures/22-desktop-colando.running.png`
Proof: run e2e | ✓ [phone] › e2e/assistant-box.spec.ts › a keyboard paste into an empty box marks it, and emptying the box unmarks it
Proof: run e2e | ✓ [desktop] › e2e/assistant-box.spec.ts › a keyboard paste into an empty box marks it, and emptying the box unmarks it

**C7** - When the clipboard cannot be read (permission refused, or empty) "Colar mensagem" focuses the box and changes nothing else: no text, no mark (AC 7)
Proof: run e2e | ✓ [phone] › e2e/assistant-box.spec.ts › Colar mensagem with nothing to read only focuses the box

**C8** - "Enviar" sends `POST /assistant/turns` with `{ transcript: [], message: { text } }` and shows the request (written: on the right; pasted: on the left under "MENSAGEM COLADA") and "Lendo o pedido" with "Preencher sem o assistente", as in `.specs/features/message-box/captures/05-lendo.png`; on the desktop the bar empties and the conversation opens as the side panel of `.specs/features/message-box/captures/23-desktop-lendo.png` (AC 8)
Proof: browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h" with the answer held, save `captures/05-lendo.running.png`
Proof: browser - at 1440 × 900 on the captures' week, send "Marcar Pedro Martins quinta às 15h" from the bar with the answer held, save `captures/23-desktop-lendo.running.png`
Proof: run e2e | ✓ [phone] › e2e/assistant-box.spec.ts › Enviar sends the request and shows it while reading
Proof: run e2e | ✓ [desktop] › e2e/assistant-box.spec.ts › Enviar sends the request and shows it while reading

**C9** - While a turn reads, the reply box takes typing, its send button is disabled, and Enter in it starts no second turn: one request reaches `/assistant/turns` (AC 9)
Proof: run e2e | ✓ [phone] › e2e/assistant-box.spec.ts › while a turn reads the reply box types but sends nothing

**C10** - A `question` shows the question with the assistant's mark, its choices as taps and the reply box "Ou escreva a resposta", as in `.specs/features/message-box/captures/06-pergunta.png` and `.specs/features/message-box/captures/24-desktop-pergunta.png`; the wording per field is `workplaceId` "Em qual local?", `patientName` "Qual o nome do paciente?", `localDate` "Em qual dia?", `localStart` "Em qual horário?", `durationMinutes` "Quanto tempo de consulta?" (AC 10)
Proof: browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h", answered by the `workplaceId` question with the three places, save `captures/06-pergunta.running.png`
Proof: browser - at 1440 × 900 on the captures' week, the same from the bar, save `captures/24-desktop-pergunta.running.png`
Proof: run unit | ✓ questionText words each of the five fields
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › a question shows its choices and the reply box
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › a question shows its choices and the reply box

**C11** - A choice is labelled from the form's own values: a workplace id by its colour dot and name, a date as the booking form's day pill names it, a time as `HH:MM`, a length as "60 min"; a question with no choices shows the reply box only. `[id of Odonto Centro]` → "● Odonto Centro"; `["2026-12-07", "2026-12-14"]` with today 2026-12-07 → "Hoje", "Seg, 14 dez"; `["45"]` → "45 min" (AC 11)
Proof: run unit | ✓ choiceLabel names workplaces, dates, times and lengths as the form does
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › a question without choices shows the reply box only

**C12** - Tapping a choice sends `{ transcript, message: { choice } }` with the transcript the last turn returned and shows the choice's label on the right; a typed answer is sent as `{ text }` the same way, as in `.specs/features/message-box/captures/07-resposta.png` and `.specs/features/message-box/captures/25-desktop-resposta.png` (AC 12)
Proof: browser - at 390 × 844 on the captures' Monday, paste the capture's message, send, tap "Odonto Centro", answered by the `patientName` question, type "Pedro Martins", save `captures/07-resposta.running.png`
Proof: browser - at 1440 × 900 on the captures' week, the same from the bar, save `captures/25-desktop-resposta.running.png`
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › a choice and a typed answer are sent with the last transcript
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › a choice and a typed answer are sent with the last transcript

**C13** - A `proposal` opens Nova consulta filled with the proposal's patient, phone (`11987654321` → "(11) 98765-4321", `null` → empty), day, start, length and place, a new submission id, and the banner "Preenchido pelo assistente. Confira e salve." with "Ver conversa", as in `.specs/features/message-box/captures/08-agendar.png` and `.specs/features/message-box/captures/26-desktop-agendar.png` (AC 13)
Proof: browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h no Odonto Centro", answered by the proposal, save `captures/08-agendar.running.png`
Proof: browser - at 1440 × 900 on the captures' week, the same from the bar, save `captures/26-desktop-agendar.running.png`
Proof: run unit | ✓ proposalDraft fills the form from a proposal with a new submission id
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › a proposal opens Nova consulta filled, with the banner
Proof: run e2e | ✓ [desktop] › e2e/assistant-proposal.spec.ts › a proposal opens Nova consulta filled, with the banner

**C14** - "Ver conversa" shows the agenda with the conversation open, and the booking draft in the tab is as it was left (AC 14)
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › Ver conversa shows the conversation and keeps the draft
Proof: run e2e | ✓ [desktop] › e2e/assistant-proposal.spec.ts › Ver conversa shows the conversation and keeps the draft

**C15** - After the hand-off the conversation ends, below its last exchange, with the assistant's mark, "Consulta pronta para conferir.", "Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro" and "Abrir consulta"; "Abrir consulta" opens Nova consulta with that proposal and sends no turn (AC 15)
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › after the hand-off the conversation offers Abrir consulta

**C16** - Saving a booking that came from a proposal sends `origin: { kind: 'assistant', edited }`, `edited` comparing patient, phone, place, day, start and length as the booking request normalises them: nothing changed → `false`; length 60 → 45 → `true`; 45 and back to 60 → `false`; " Pedro  Martins " for "Pedro Martins" → `false`; "(11) 98765-4321" for `11987654321` → `false`; "pedro martins" → `true` (AC 16)
Proof: run unit | ✓ edited compares each field as the booking request normalises it
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › a saved proposal sends origin with edited and ends the conversation
Proof: run e2e | ✓ [desktop] › e2e/assistant-proposal.spec.ts › a saved proposal sends origin with edited and ends the conversation

**C17** - Saving a booking without a proposal mark sends no `origin` key (AC 17)
Proof: run unit | ✓ originOf sends origin only for a draft from a proposal
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › a booking from the form sends no origin

**C18** - A booking from a proposal saved with `201` lands the agenda where the booking is (AD-016) and the conversation is gone (the bar opens the empty box); saved with `200` ("Essa consulta já estava salva") the conversation is gone too (AC 18)
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › a saved proposal sends origin with edited and ends the conversation
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › a proposal saved twice ends the conversation at the repeat

**C19** - Reloading Nova consulta filled by a proposal keeps the form, the banner and the proposal mark, hides "Ver conversa", and "Salvar" still sends `origin` (AC 19)
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › a reload keeps the proposal's form, banner and origin

**C20** - `POST /appointments` with an `origin` that is not `{ kind: 'assistant', edited: <boolean> }` answers `400 validation_error` and saves nothing: absent → `201`; `{ kind: 'assistant', edited: false }` → `201`; `{ kind: 'form' }`, `{ kind: 'assistant' }`, `{ kind: 'assistant', edited: 'no' }`, `{ kind: 'assistant', edited: true, x: 1 }` → `400` with no row (AC 20, door 1)
Proof: run int | ✓ POST /appointments takes origin only as kind assistant with a boolean edited

**C21** - No part of `origin` is stored, echoed or logged: the `appointments` rows after a booking with `origin` equal those after the same booking without it (but for ids), the response is the same `{ appointment }`, and no log line holds `origin`, `assistant` or `edited` (AC 21)
Proof: run int | ✓ origin is never stored, echoed or logged

**C22** - Each `201` adds 1 to `fairy.appointment.bookings` with `{ origin: 'form' }` for no `origin`, else `{ origin: 'assistant', edited: 'true' | 'false' }`; the same submission sent twice counts once; a `400`, a `409 overlap` and a `401` add nothing (AC 22, door 2)
Proof: run int | ✓ fairy.appointment.bookings counts each 201 by origin and edited
Proof: run int | ✓ a repeat, a refusal, an overlap or no session counts nothing

**C23** - The booking form names a day that is neither today nor tomorrow "Qui, 3 dez" in its day pill and "Quinta, 3 dez" in the summary, for every booking: 2026-12-03 → "Qui, 3 dez" / "Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro"; today → "Hoje" / "Hoje, 15:00 – 16:00 · Odonto Centro"; tomorrow → "Amanhã"; 2027-01-01 → "Sex, 1 jan" / "Sexta, 1 jan" (AC 23)
Proof: run unit | ✓ the booking form names other days by weekday, date and month
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Outro dia picks any date and the chip shows it

**C24** - The conversation lives in the tab's memory: after a question, a typed answer and a proposal, no message text, question or choice is in `sessionStorage`, `localStorage` or the address; `fairy.booking-draft` holds the form's fields and the proposal mark only (AC 24)
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › nothing of the conversation is kept in storage or the address

**C25** - A booking sent with `origin` naming another tenant's workplace is refused exactly as the same booking without `origin` (`400 validation_error`, `workplaceId` `not_found`), nothing is saved, and `fairy.appointment.bookings` gains nothing (AC 25)
Proof: run int | ✓ origin does not change how another tenant's workplace is refused

### S2 - An unsaved booking is never lost to a proposal

**C26** - With a typed draft in the tab that did not come from this proposal, a proposal shows that draft in Nova consulta under the sheet "Você tem uma consulta sem salvar", the draft described in the summary format plus "O que fazer com ela?", "Trocar pela do pedido", "Continuar com <patient>" and "Se trocar, a de <patient> é descartada. Se continuar, o pedido fica no assistente.", as in `.specs/features/message-box/captures/09-substituir.png` and `.specs/features/message-box/captures/27-desktop-substituir.png`: "Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?"; no start → "Fernanda Dias · Hoje · Clínica Bela Vista. O que fazer com ela?"; only a phone → "Consulta sem nome · Hoje · Clínica Bela Vista. O que fazer com ela?", "Continuar com ela", "Se trocar, ela é descartada. Se continuar, o pedido fica no assistente." (AC 26)
Proof: browser - at 390 × 844 on the captures' Monday, type Fernanda Dias, today, 14:30, 60 min, Clínica Bela Vista in Nova consulta, close nothing, go back to Hoje, send a request answered by the proposal, save `captures/09-substituir.running.png`
Proof: browser - at 1440 × 900 on the captures' week, the same, save `captures/27-desktop-substituir.running.png`
Proof: run unit | ✓ unsavedLine describes the draft in the summary format
Proof: run unit | ✓ startForm opens the proposal, the draft as left, or asks first
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › a typed draft in the tab asks before the proposal replaces it
Proof: run e2e | ✓ [desktop] › e2e/assistant-proposal.spec.ts › a typed draft in the tab asks before the proposal replaces it

**C27** - "Trocar pela do pedido" leaves the form holding the proposal with the banner and a submission id other than the draft's; the earlier draft is gone from the tab (AC 27)
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › Trocar pela do pedido replaces the draft with the proposal

**C28** - "Continuar com <patient>" keeps the earlier draft and its submission id without the banner, and the conversation still offers the proposal with "Abrir consulta" (AC 28)
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › Continuar keeps the draft and the proposal stays in the conversation

**C29** - When the tab's draft came from this same proposal (back through "Ver conversa"), "Abrir consulta" opens it as it was left, with no sheet (AC 29)
Proof: run unit | ✓ startForm opens the proposal, the draft as left, or asks first
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › Ver conversa shows the conversation and keeps the draft

### S3 - When the assistant cannot help, the request stays and the form is one tap away

**C30** - A `nothing` shows "Não encontrei um pedido de consulta nesta mensagem." and "Ela não pede para marcar, mudar ou cancelar.", with "Fazer outro pedido" and "Agendar pelo formulário", as in `.specs/features/message-box/captures/15-nada.png` and `.specs/features/message-box/captures/33-desktop-nada.png` (AC 30)
Proof: browser - at 390 × 844 on the captures' Monday, paste "Obrigado, doutora! Até quinta", send, answered by nothing, save `captures/15-nada.running.png`
Proof: browser - at 1440 × 900 on the captures' week, the same from the bar, save `captures/33-desktop-nada.running.png`
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › nothing found offers another request and the form
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › nothing found offers another request and the form

**C31** - "Fazer outro pedido" ends the conversation and opens the empty box (phone) or gives the empty desktop bar focus (AC 31)
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › nothing found offers another request and the form
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › nothing found offers another request and the form

**C32** - A turn answered `503`, `500`, `400`, a failed connection, or no answer in 35 s shows "O assistente não está disponível agora." and "Seu pedido continua aqui. Tente de novo em alguns minutos ou agende pelo formulário.", with "Agendar pelo formulário" and "Tentar de novo", as in `.specs/features/message-box/captures/16-indisponivel.png` and `.specs/features/message-box/captures/34-desktop-indisponivel.png`; at 34.9 s it is still reading (AC 32)
Proof: browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h", answered `503`, save `captures/16-indisponivel.running.png`
Proof: browser - at 1440 × 900 on the captures' week, the same from the bar, save `captures/34-desktop-indisponivel.running.png`
Proof: run unit | ✓ turnResult maps every answer to what the conversation shows
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › an unavailable assistant keeps the request and tries again
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › an unavailable assistant keeps the request and tries again
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › a turn with no answer in 35 seconds is unavailable

**C33** - "Tentar de novo" sends the same transcript and message again and shows "Lendo o pedido" (AC 33)
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › an unavailable assistant keeps the request and tries again
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › an unavailable assistant keeps the request and tries again

**C34** - A turn answered `429` shows "O assistente já leu muitos pedidos hoje." and "Ele volta amanhã. Seu pedido continua aqui, e o formulário funciona como sempre.", with "Agendar pelo formulário" only and no number, as in `.specs/features/message-box/captures/17-limite.png` and `.specs/features/message-box/captures/35-desktop-limite.png` (AC 34)
Proof: browser - at 390 × 844 on the captures' Monday, send "Marcar Pedro Martins quinta às 15h", answered `429`, save `captures/17-limite.running.png`
Proof: browser - at 1440 × 900 on the captures' week, the same from the bar, save `captures/35-desktop-limite.running.png`
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › the daily cap keeps the request and offers the form only
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › the daily cap keeps the request and offers the form only

**C35** - A turn answered `401` shows Entrar, as any read answered `401` does (AC 35)
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › a turn answered 401 signs out

**C36** - "Agendar pelo formulário" opens Nova consulta as "+" does (with the tab's draft, if any) and keeps the conversation: closing the form shows it again (AC 36)
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › Agendar pelo formulário opens the form and keeps the conversation
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › Agendar pelo formulário opens the form and keeps the conversation

**C37** - "Preencher sem o assistente" while reading ends the conversation and opens an empty Nova consulta; the turn's answer, a proposal arriving afterwards, changes nothing on the form and opens no conversation (AC 37)
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › Preencher sem o assistente abandons the turn

**C38** - "×" on the conversation, or Escape, ends it, a turn still reading is abandoned, and the next tap on the bar opens the empty box (AC 38)
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › the close button and Escape end the conversation
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › the close button and Escape end the conversation

**C39** - Nova consulta's "×", reached from the conversation, shows the agenda with the conversation open; the draft from the proposal is gone from the tab, and the conversation still offers "Abrir consulta" (AC 39)
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › the form's close button returns to the conversation
Proof: run e2e | ✓ [desktop] › e2e/assistant-proposal.spec.ts › the form's close button returns to the conversation

**C40** - A new request sent from the desktop bar while a conversation exists ends it and starts a new one, sent with an empty transcript (AC 40)
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › a new request from the desktop bar starts a new conversation

**C41** - The question, the proposal hand-off and a failure are announced through a polite live region; "×", the choices, "Enviar" and the reply box work with the keyboard alone (AC 41)
Proof: run e2e | ✓ [phone] › e2e/assistant-turns.spec.ts › the conversation is announced and works with the keyboard
Proof: run e2e | ✓ [desktop] › e2e/assistant-turns.spec.ts › the conversation is announced and works with the keyboard

**C42** - A `fairy.booking-draft` written before this ships (no proposal mark) reads as a form draft: no banner, and its save sends no `origin`; a proposal mark that is malformed drops the whole draft as any malformed draft is dropped
Proof: run unit | ✓ a stored draft without a proposal mark reads as a form draft

**C43** - The nav still opens Hoje, Semana, Cancelados, Ajustes and an appointment with the bar where the plan puts it: on Hoje and Semana only (`Out of scope`)
Proof: run e2e | ✓ [phone] › e2e/assistant-box.spec.ts › the bar shows on Hoje and Semana only
Proof: run e2e | ✓ [desktop] › e2e/assistant-box.spec.ts › the bar shows on Hoje and Semana only

**C44** - Saving a draft that came from an earlier proposal, kept with "Continuar com <patient>" while another proposal waits, sends `origin` for the earlier proposal and keeps the conversation that proposed the other one, with "Abrir consulta" (AC 28, found by the PR #60 review)
Proof: run e2e | ✓ [phone] › e2e/assistant-proposal.spec.ts › saving an earlier proposal's draft keeps the other conversation

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `POST /appointments` statuses (5) | 201 C20 · 200 C22 · 400 C20 · 401 C22 · 409 C22 | - |
| doors in `Landing` (2) | `origin` shape C20 · `fairy.appointment.bookings` C22 | - |
| `origin` examples, AC 20 (6) | absent C20 · edited false C20 · `{ kind: 'form' }` C20 · no edited C20 · edited 'no' C20 · extra key C20 | - |
| counter examples, AC 22 (6) | no origin C22 · edited false C22 · same submission twice C22 · 400 C22 · 409 C22 · 401 C22 | - |
| `edited` examples, AC 16 (6) | unchanged C16 · 60 → 45 C16 · 45 back to 60 C16 · spaces C16 · formatted phone C16 · lower case C16 | - |
| `edited` fields (6) | patient C16 · phone C16 · place C16 · day C16 · start C16 · length C16 | - |
| question fields, AC 10 (5) | `workplaceId` C10 · `patientName` C10 · `localDate` C10 · `localStart` C10 · `durationMinutes` C10 | - |
| choice kinds, AC 11 (5) | workplace C11 · date C11 · time C11 · length C11 · no choices C11 | - |
| turn answers (9) | `question` C10 · `proposal` C13 · `nothing` C30 · `429` C34 · `401` C35 · `503` C32 · other status (`500`, `400`) C32 · failed connection C32 · 35 s C32 | - |
| `Enviar` text limits, AC 4 (5) | "" C4 · spaces C4 · "obrigado" C4 · 4,000 C4 · 4,001 C4 | - |
| clipboard failures, AC 7 (3) | refused C7 · empty C7 · not text C7 (an empty text read, as the browser reports an image-only clipboard) | - |
| day format examples, AC 23 (4) | 2026-12-03 C23 · today C23 · tomorrow C23 · 2027-01-01 C23 | - |
| unsaved-sheet descriptions, AC 26 (3) | full C26 · no start C26 · phone only C26 | - |
| form opening, AC 26-29 (4) | no proposal C26 · proposal over no typed draft C13 · typed draft C26 · same proposal C29 | - |
| state diagram transitions (17) | Empty→Reading C8 · Reading→Asking C10 · Asking→Reading C12 · Reading→Proposed C13 · Reading→Nothing C30 · Reading→Unavailable C32 · Reading→Capped C34 · Unavailable→Reading C33 · Proposed→Proposed C14 · Proposed→end-on-save C18 · Nothing→Empty C31 · Empty→end C38 · Asking→end C38 · Proposed→end C38 · Nothing→end C38 · Unavailable→end C38 · Capped→end C38 | - |
| ways a conversation ends (6) | × C38 · its booking saved C18 · Fazer outro pedido C31 · new desktop request C40 · reload C24 · sign-out C35 | - |
| source controls: 01 Hoje, 02 Semana (2) | bar C2 · "+" C1 | - |
| source controls: 03 Aberto, "Anexar print" removed (4) | × C38 · box C4 · Colar mensagem C5 · Enviar C8 | - |
| source controls: 04 Colando, "Print" removed (2) | box C6 · Enviar C8 | - |
| source controls: 05 Lendo, image button removed (4) | × C38 · Preencher sem o assistente C37 · reply box C9 · send arrow C9 | - |
| source controls: 06, 07 Pergunta, Resposta, image button removed (3) | choices C12 · reply box C12 · send arrow C12 | - |
| source controls: 08 Agendar, beyond the form's own (3) | Ver conversa C14 · × C39 · Salvar C16 | - |
| source controls: 09 Substituir (2) | Trocar pela do pedido C27 · Continuar com C28 | - |
| source controls: 15 Nada (2) | Fazer outro pedido C31 · Agendar pelo formulário C36 | - |
| source controls: 16 Indisponível (2) | Agendar pelo formulário C36 · Tentar de novo C33 | - |
| source controls: 17 Limite (1) | Agendar pelo formulário C34 | - |
| source controls: 20-22 desktop bar, image button removed (3) | bar C3 · Enviar C8 · "+ Agendar" (existing, unchanged) C43 | - |
| source controls: 23-25, 33-35 desktop panel (7) | × C38 · choices C12 · reply box C12 · send C12 · Tentar de novo C33 · Agendar pelo formulário C36 · Fazer outro pedido C31 | - |
| source controls: 26, 27 desktop dialogs (4) | Ver conversa C14 · × C39 · Trocar C26 · Continuar C26 | - |
| startup config: `AppointmentMetrics` (1 shared assembly) | `AppModule.register`, used by `main.ts` and the test harness: C22 | - |

## Swept

- validation: C4, C20; the server's own 4,000-character limit on `text` is existing - #41's `assistantTurnRequestSchema` (`src/shared/assistant.ts`), proven in `assistant.int.test.ts`
- failure modes: C32, C33, C37
- idempotency: C22 (a repeat counts once), C18 (a `200` ends the conversation as a `201` does)
- authorization: C25, C35; who may call `POST /appointments` and `/assistant/turns` is existing - the session guard (`session.guard.ts`) and the per-tenant turn cap (#41)
- concurrency: C9 (one turn at a time), C37 and C38 (a late answer to an abandoned turn changes nothing), C40
- data lifecycle: C19, C24, C42; sign-out forgetting the draft and its mark is existing - `forgetTab` removes every `fairy.` key
- dependency failure: C32, C34
- state transitions: C8, C10, C12, C13, C18, C30, C31, C32, C33, C34, C38 (the state diagram row in Coverage)
- observability: C21 (nothing of `origin` logged), C22 (the counter, bounded attributes only)

## Handoff

- **Settled mid-build:** 2026-12-08, asked whether Nova consulta shows captures 08/26's four day chips; user chose "Keep 3 chips (Recommended)" (AD-036, plan `## Differences from the source`); 2026-12-08, after round 1, asked which of capture 22 and AC 3 wins for the desktop help line, user chose "Only while empty (Recommended)" (AD-037, AC 3 and C3 narrowed); asked which of captures 23 and 27 wins for the desktop bar after sending, user chose "Bar empties (Recommended)" (AD-038); 2026-12-08, after the-judge's review of PR #60, user said "Ok fix all comments" (F1 to F5)
- **Dispatched:** round 1 at `a87c674` - Verifier (fresh sub-agent) returned, screens sub-agent (fresh sub-agent) returned; round 2 at `15476ee` - screens sub-agent (resumed) returned; C44 at `ca7a336` - Verifier for C44 only (fresh sub-agent) returned
- **After screens round 2:** `b00ed4d` changed only `tests/e2e/assistant-turns.spec.ts` (CI read the booking draft before Nova consulta wrote it), after round 2 judged `15476ee`. No third round, so it goes to the user; all 23 pictures retaken at `b00ed4d` with the same script are byte-identical to the judged ones. Then `ca7a336` fixed the PR #60 review (F1 to F5, C44 appended for F1), changing client code; all 23 pictures retaken there are byte-identical to the judged ones too.
- **Boundary:** C1-C43 closed at `15476ee` (code); pictures retaken there and judged in round 2
- **Abandoned:** answering the e2e turns with #41's `FakeProvider` inside the built server: it needs a test-only provider switch in production code; a Playwright route that parses each request with `assistantTurnRequestSchema` proves the same contract from the client's side (plan `## Shape` amended)
- **Walked:** built app on :3111 (`scripts/e2e-server.mjs`) driven by `.specs/features/message-box/pictures.mjs`: Chromium with `--lang=pt-BR`, locale `pt-BR`, zone `Asia/Tokyo` with the tenant in São Paulo, at 390 × 844 (touch) and 1440 × 900, scale 2, the browser clock fixed at 30 November 2026 10:20 in São Paulo. One dentist per width with Clínica Bela Vista, Odonto Centro and Consultório Jardins, the captures' week booked through the API (Ana Souza 08:30, Carlos Lima 10:00, Juliana Rocha 11:30, Marcos Pereira 14:00, Beatriz Alves 15:30 on Monday; Paulo Mendes, Renata Costa on 1 Dec; Tiago Nunes, Lúcia Freitas on 3; Rafael Gomes, Sônia Prado, Igor Matos on 4; Clara Ribeiro on 5; Helena Duarte on 6) and Rafael Gomes 16:30 today cancelled ("Cancelados (1)"). `POST /assistant/turns` answered by a route with the state's outcome. How the dentist reaches each state: Hoje → `01-hoje`, `20-desktop-semana`; Semana tab → `02-semana`; tap the bar → `03-aberto`; focus the desktop bar → `21-desktop-aberto`; copy the patient's message, "Colar mensagem" → `04-colando`, or Ctrl+V into the desktop bar → `22-desktop-colando`; "Enviar" with the answer pending → `05-lendo`, `23-desktop-lendo`; answered by the place question → `06-pergunta`, `24-desktop-pergunta`; the pasted message, "Odonto Centro", "Pedro Martins" typed → `07-resposta`, `25-desktop-resposta`; answered by the proposal → `08-agendar`, `26-desktop-agendar`; Fernanda Dias at 14:30 typed in Nova consulta and left with Back, then a proposal → `09-substituir`, `27-desktop-substituir`; "Obrigado, doutora! Até quinta" pasted → `15-nada`, `33-desktop-nada`; answered `503` → `16-indisponivel`, `34-desktop-indisponivel`; answered `429` → `17-limite`, `35-desktop-limite`. Also walked: the plain form from "+" and from the desktop header still saves; Ver conversa, Abrir consulta, Fechar back to the conversation, Salvar landing on the week of 3 December. Sample-data differences, not product: the phone's Hoje lists Beatriz Alves under "Depois" and "Mais cedo: 08:30 Ana Souza" (capture 01 draws neither, capture 02 draws Beatriz on Monday); capture 27 draws the pasted message still in the desktop bar, where AC 8 empties the bar on "Enviar".
