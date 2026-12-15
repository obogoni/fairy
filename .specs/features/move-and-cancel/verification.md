# Move and cancel verification

verified_sha: a9cecc4b41301456bcca4d1175a752181c6ff14a
fix_pass_sha: d9af63da8254179311f1e7f1007a575263587a2e
**Verdict**: FAIL
**Proofs**: `proofs.md` at 3e78d76
**Verifier**: independent sub-agent (author != verifier)

## Findings

| Finding | Probe | Fix | Closed |
| --- | --- | --- | --- |
| A move proposal keeps a place the dentist never named (MC-06, AD-032): `fromTheirWords` in `turn.ts` skips the place check for `kind: 'move'`, and `checkMove` takes any active `workplaceId` the model gives, so the server does not hold the "place the conversation names, else the appointment's own" rule that it holds for bookings | `runTurn` with places Odonto Centro and Clínica Bela Vista, one "Juliana Rocha" Thursday 11:30 at Odonto Centro, message "Remarcar a Juliana de quinta para sexta, mesmo horário", fake provider: `find {name: 'Juliana'}`, then move with `keepStart: true` and `workplaceId` = Bela Vista. Result: proposal `workplaceId` = Bela Vista, 2026-12-11 11:30 (expected Odonto Centro, the stored place, since no place was named) | apply the `namesPlace` check to moves too; for a move, a place neither named nor chosen becomes `null`, so `checkMove` keeps the stored place || 78d699a - the place check runs on moves too; test "MC-06 a move keeps its own place unless the conversation names another" |
| "Abrir consulta" after "Ver conversa" throws away the dentist's changes to the move (MC-29, MC-32 P2 story): `EditForm` treats a tab edit from the same move (`sameMove`) as not pending and refills the form with `fieldsOfMove(offered)`, which the draft effect then writes over the typed edit. Nova consulta opens the same case "as-left" | e2e at phone and desktop: move proposal opens Rocha's edit on Fri 11:30; set Início to 12:00 (draft stores 12:00); "Ver conversa" (draft still 12:00); "Abrir consulta". Result: Início shows 11:30 and the stored draft is 11:30 (expected 12:00 kept) | when the tab's edit draft is for this appointment and its `proposal` is the same move, open the draft's fields as left (as `startForm` does for bookings) and only take the handoff || a8f6640 - the tab's edit from the same move opens as left; test "MC-29 Abrir consulta after Ver conversa opens the move as the dentist left it" |

## Notes

- MC-41: `chosenAppointments` reads every `appointmentId` choice in the transcript, so an appointment the dentist chose and then rejected with "Não é esta" stays proposable on the next turn. This only matters if the model proposes it again. Not probed.
- MC-15: a chosen appointment is read again only when a proposal names it. A turn that answers a `localDate` or `localStart` question right after the choice does not check that the appointment is still scheduled. The next proposal turn does check it, so nothing wrong is ever proposed.
- When a move with one match asks for the day or the time (MC-07, MC-08), the next turn has no search result unless the model searches again: the prompt's "call find first" is all that makes it. A follow-up turn that does not search gets the no-match question from the MC-41 guard. The eval's multi-turn cases should cover this.
- MC-22 as written: undoing an assistant cancel adds nothing, so `fairy.appointment.changes{change=cancel}` still counts a cancel that was undone. The day-30 review should keep that in mind.
- An older tab edit of another appointment that has no `appointmentDay` (saved before this change) is overwritten by an arriving move without the sheet. The code comment accepts this. It is a one-time edge at deploy.
- MC-35's e2e shows "Desfazer" but does not tap it. The undo is today's `showCancelled` path, and the cancel card does not change it.
