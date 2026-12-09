# Message box verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at a87c674
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `assistant-box.spec.ts` `the phone bar and its plus on Hoje and Semana` | yes |
| C2 | `assistant-box.spec.ts` `the bar opens the empty box` | yes |
| C3 | `assistant-box.spec.ts` `the desktop bar under the header shows its help line on focus` | yes - asserts what AC 3 says; AC 3 itself departs from capture 22 (finding 3) |
| C4 | `assistant-rules.test.ts` `sendable takes 1 to 4,000 characters after trimming`; `assistant-box.spec.ts` `Enviar is enabled for 1 to 4,000 characters` | yes |
| C5 | `assistant-box.spec.ts` `Colar mensagem pastes the clipboard's text and marks it` | yes |
| C6 | `assistant-box.spec.ts` `a keyboard paste into an empty box marks it, and emptying the box unmarks it` | yes |
| C7 | `assistant-box.spec.ts` `Colar mensagem with nothing to read only focuses the box` | yes |
| C8 | `assistant-box.spec.ts` `Enviar sends the request and shows it while reading` | yes |
| C9 | `assistant-box.spec.ts` `while a turn reads the reply box types but sends nothing` | yes |
| C10 | `assistant-rules.test.ts` `questionText words each of the five fields`; `assistant-turns.spec.ts` `a question shows its choices and the reply box` | yes |
| C11 | `assistant-rules.test.ts` `choiceLabel names workplaces, dates, times and lengths as the form does`; `assistant-turns.spec.ts` `a question without choices shows the reply box only` | yes |
| C12 | `assistant-turns.spec.ts` `a choice and a typed answer are sent with the last transcript` | yes |
| C13 | `proposal.test.ts` `proposalDraft fills the form from a proposal with a new submission id`; `assistant-proposal.spec.ts` `a proposal opens Nova consulta filled, with the banner` | yes |
| C14 | `assistant-proposal.spec.ts` `Ver conversa shows the conversation and keeps the draft` | yes |
| C15 | `assistant-proposal.spec.ts` `after the hand-off the conversation offers Abrir consulta` | yes |
| C16 | `proposal.test.ts` `edited compares each field as the booking request normalises it`; `assistant-proposal.spec.ts` `a saved proposal sends origin with edited and ends the conversation` | yes |
| C17 | `proposal.test.ts` `originOf sends origin only for a draft from a proposal`; `assistant-proposal.spec.ts` `a booking from the form sends no origin` | yes |
| C18 | `assistant-proposal.spec.ts` `a saved proposal sends origin with edited and ends the conversation`; `a proposal saved twice ends the conversation at the repeat` | yes |
| C19 | `assistant-proposal.spec.ts` `a reload keeps the proposal's form, banner and origin` | yes |
| C20 | `origin.int.test.ts` `POST /appointments takes origin only as kind assistant with a boolean edited` | yes |
| C21 | `origin.int.test.ts` `origin is never stored, echoed or logged` | yes |
| C22 | `origin.int.test.ts` `fairy.appointment.bookings counts each 201 by origin and edited`; `a repeat, a refusal, an overlap or no session counts nothing` | yes |
| C23 | `format.test.ts` `the booking form names other days by weekday, date and month`; `appointment.spec.ts` `Outro dia picks any date and the chip shows it` | yes |
| C24 | `assistant-turns.spec.ts` `nothing of the conversation is kept in storage or the address` | yes |
| C25 | `origin.int.test.ts` `origin does not change how another tenant's workplace is refused` | yes |
| C26 | `proposal.test.ts` `unsavedLine describes the draft in the summary format`, `startForm opens the proposal, the draft as left, or asks first`; `assistant-proposal.spec.ts` `a typed draft in the tab asks before the proposal replaces it` | yes |
| C27 | `assistant-proposal.spec.ts` `Trocar pela do pedido replaces the draft with the proposal` | yes |
| C28 | `assistant-proposal.spec.ts` `Continuar keeps the draft and the proposal stays in the conversation` | yes |
| C29 | `proposal.test.ts` `startForm opens the proposal, the draft as left, or asks first`; `assistant-proposal.spec.ts` `Ver conversa shows the conversation and keeps the draft` | yes |
| C30 | `assistant-turns.spec.ts` `nothing found offers another request and the form` | yes |
| C31 | `assistant-turns.spec.ts` `nothing found offers another request and the form` | yes |
| C32 | `assistant-rules.test.ts` `turnResult maps every answer to what the conversation shows`; `assistant-turns.spec.ts` `an unavailable assistant keeps the request and tries again`, `a turn with no answer in 35 seconds is unavailable` | yes |
| C33 | `assistant-turns.spec.ts` `an unavailable assistant keeps the request and tries again` | no - every retry it makes is of the opening turn (`transcript: []`); a "Tentar de novo" that resent the conversation's first request instead of the failed turn would pass |
| C34 | `assistant-turns.spec.ts` `the daily cap keeps the request and offers the form only` | yes |
| C35 | `assistant-turns.spec.ts` `a turn answered 401 signs out` | yes |
| C36 | `assistant-turns.spec.ts` `Agendar pelo formulário opens the form and keeps the conversation` | yes |
| C37 | `assistant-turns.spec.ts` `Preencher sem o assistente abandons the turn` | yes |
| C38 | `assistant-turns.spec.ts` `the close button and Escape end the conversation` | yes |
| C39 | `assistant-proposal.spec.ts` `the form's close button returns to the conversation` | yes |
| C40 | `assistant-turns.spec.ts` `a new request from the desktop bar starts a new conversation` | yes |
| C41 | `assistant-turns.spec.ts` `the conversation is announced and works with the keyboard` | no - each announcement it checks differs from the one before; a second failure after "Tentar de novo" (or the same question asked twice) leaves the live region untouched and is not announced, and the test still passes |
| C42 | `proposal.test.ts` `a stored draft without a proposal mark reads as a form draft` | yes |
| C43 | `assistant-box.spec.ts` `the bar shows on Hoje and Semana only` | yes |
| C44 | `assistant-proposal.spec.ts` `saving an earlier proposal's draft keeps the other conversation` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| A repeated failure or question is not announced to screen readers (AC 41), and C41's test passes | `src/client/common/assistant.tsx` `run` calls `setAnnouncement` with the same string, so React leaves the region unchanged; a throwaway e2e at a87c674 (503, "Tentar de novo", 503) saw 0 mutations on `[data-testid="announcer"]` after the second failure | empty the announcement when a turn starts (or make each one distinct) so every arrival changes the region; in C41's test answer 503, "Tentar de novo", 503 and assert the region announces the failure again | `15476ee` - the live region is cleared at each turn; C41's test now answers 503, "Tentar de novo", 503 and asserts the failure is announced again (fails with the clear removed) |
| C33's test only retries the opening turn, where the transcript is `[]` | `assistant-turns.spec.ts` `an unavailable assistant keeps the request and tries again` - every case sends from the empty box; `expect(turns.requests.slice(before))` holds two `{ transcript: [] }` requests. The code is right: a throwaway e2e (choice, 503, retry) saw the failed turn resent with its two-entry transcript | add a retry after a choice: assert the retried request equals the failed one, transcript included | `15476ee` - C33's test retries a failed answer to a question and asserts the resent request equals the failed one, transcript included |
| AC 3 / C3 show the desktop help line whenever the bar has focus; capture 22 shows the focused bar holding pasted text with no help line, and `## Differences from the source` does not list it | `captures/22-desktop-colando.png` (focus border, text, no line) against `22-desktop-colando.running.png` (line shown); `DesktopAssistantBar` renders `HELP` on `focused` alone | show the line only while the focused bar is empty, and assert it in C3's or C6's test; or add a Differences row and have the user confirm it | `15476ee` - user chose "Only while empty" (AD-037): the line shows while the focused bar is empty; C3 narrowed and its test asserts text hides the line |
| AC 8 / C8 empty the desktop bar on "Enviar" (as capture 23 draws), but capture 27 draws the sent message still in the bar behind the unsaved-booking dialog; the captures disagree and `## Differences from the source` does not say which one wins | `captures/23-desktop-lendo.png` (bar empty) against `captures/27-desktop-substituir.png` (bar holds "Oi doutora! Consegue me encaixar..."); the build follows 23 | add a Differences row (capture 27's bar text dropped, 23 wins) for the user to confirm; no code change | `15476ee` - user chose "Bar empties" (AD-038): plan `## Differences from the source` row added, capture 23 wins; no code change |

Probed with throwaway tests at a87c674, now deleted: `edited` (AC 16) on examples nobody named - NFD accents, a zero-width space, a tab in the name, a phone with spaces or dots → `false`, "Jose Antonio" for "José Antônio" → `true`, all as the request normalises; `origin` (AC 20) as `null`, `edited: 1`, `edited: null`, `edited: 'true'`, `kind: 'Assistant'`, `[]` and a string → `400` with no row and no count, `edited: true` → `201` counted once; `unsavedLine` (AC 26) for tomorrow with no start, another day with 45 min, and a name of spaces → the summary format and "Consulta sem nome"; `sendable` (AC 4) for whitespace with line breaks and 4,000 characters wrapped in line breaks → as the rule says (emoji count as two, the same as #41's server schema). All held.
