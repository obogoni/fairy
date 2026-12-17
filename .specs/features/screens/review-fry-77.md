verified_sha: cbc035d2c7e49dd192f9ae9e390c93757fce9854

# Review: FRY-77, time fields in pt-BR in the screenshot browser

The work reviewed is commit cbc035d, the only commit after 982779e. Nothing was uncommitted.

## Verdict

**It does what the ticket asks.** The Docker browser now starts with `LANG=pt_BR.UTF-8` and `LANGUAGE=pt_BR:pt`. Every time field in the screenshots now shows 24-hour time: "--:--", "14:30", "11:30" and "15:00". The drawings show the same. ADR 0024 records the change. `pnpm screens --repeat-each=3` passes locally. No probe confirmed a problem.

One part of "Done when" could not be checked yet: Gate 8 on the pull request. The branch has not been pushed, and no PR exists.

## How it was checked

- I read the ticket sentence by sentence against the diff (see the table below). The user gave no answers, because no product decision was asked.
- `pnpm build` passed, then `pnpm screens --repeat-each=3` gave 223 passed and 6 skipped, with exit code 0. It ran in the existing `fairy-screens-1.65.1` container. I checked that container first with `docker inspect`. Its environment already held both pt-BR entries, so the run neither replaced nor changed it.
- `vitest run tests/repo/screens.test.ts` gave 11 passed. `pnpm lint` came back clean.
- I compared the pixels of each of the 9 changed baselines with its old version at 982779e. The script is `/tmp/fry77-review/bbox.py`. In every picture, the changed pixels sit only inside the "Início" time field:

  | baseline | changed box (x0, y0, x1, y1) |
  |---|---|
  | agendar phone | 153,797 – 179,800 (the "--:-- --" suffix removed) |
  | agendar desktop | 1114,1031 – 1139,1034 |
  | editar phone / desktop | 176,783 – 227,809 / 1137,1017 – 1187,1043 |
  | assistente-agendar phone / desktop | 77,943 – 225,969 / 1037,1071 – 1185,1097 |
  | assistente-editar phone / desktop | 176,943 – 227,969 / 1137,1071 – 1187,1097 |
  | assistente-substituir phone | 77,783 – 225,809 |

- The screenshot projects bring the running app to each captured state, in the Docker browser, at 390 × 844 and 1440 × 900. They match the new baselines with `maxDiffPixels: 0`, so the baselines show what the running screens draw. I compared each baseline with its drawing in `docs/design`.
- `assistente-substituir` on the desktop did not change, and this is correct. On the desktop the dialog opens over the week view, and no form is behind it, so no time field is drawn. The same holds for the desktop `sobreposicao`, `ja-salvo`, `nao-confirmado` and `sessao-expirada` captures.

## The ticket, sentence by sentence

| Clause | Built | Result |
|---|---|---|
| The Docker browser draws `<input type="time">` in 12-hour form; the drawings and pt-BR show 24-hour time | The container's environment now sets LANG and LANGUAGE to pt_BR | same |
| Affected: `agendar`, `editar`, `assistente-agendar`, `assistente-editar` and the form behind `assistente-substituir`, on the phone and the desktop | All 8 of those baselines changed, plus `assistente-substituir` on the phone. `assistente-substituir` on the desktop has no form behind it (see above) | same |
| Context locale, `--lang` and launch-option env did not help | The ADR repeats this, and the comment in `browser.ts` says so | same |
| Goes before FRY-71 | The branch stacks on FRY-75 (982779e). The diff contains no restyle | same |
| Option: set the locale where the container starts, "with the locale generated in the image" | `-e LANG=… -e LANGUAGE=…` on `docker run`. No locale is generated, and the pictures show none is needed: Chromium formats time with ICU, not with glibc locales | same (not needed) |
| Done when: the form baselines show 24-hour time, as the drawings do | Yes, all 9 (tables below) | same |
| Done when: recorded in ADR 0024 | Yes, a new "In pt-BR" bullet | same |
| Done when: `pnpm screens --repeat-each=3` passes locally | 223 passed, 6 skipped | same |
| Done when: Gate 8 passes on the PR | No PR yet. CI starts from a fresh runner where the container is absent, so the setup starts it with the new environment | not verifiable yet |

## Captures against the drawings

Every capture was taken by the screenshot projects in the Docker browser, on seeded data and a pinned clock (no stubs beyond the specs' own `stubTurns`). The changed baselines differ from their old versions only inside the time field (see above). So I compared every row first for the time field, which is what this ticket changes. Every other `differs` row is the same in the pre-change baseline at 982779e: this change neither caused nor moved it. Those differences belong to the restyle (FRY-71) or to state that the drawings stage differently.

### agendar, phone (drawing agenda-screens 09)

| Item | Drawing | Running | |
|---|---|---|---|
| Title "Nova consulta", × button | present | present | same |
| Paciente field, focused border | "Fernanda Dias" typed | empty (the spec does not type) | differs (state the test stages, unchanged) |
| Telefone (opcional), placeholder (11) 90000-0000 | present | present | same |
| Dia chips Hoje / Amanhã / Outro dia… | Hoje selected | Hoje selected | same |
| **Início time field** | "14:30", 24-hour, clock icon | "--:--", 24-hour, clock icon (empty), no AM/PM | same (in form) |
| Duração select "60 min" | present | present | same |
| Local chips with colour dots | Clínica Bela Vista selected | same | same |
| Summary line above Salvar | "Hoje, 14:30 – 15:30 · Clínica Bela Vista" | absent (no time yet) | differs (follows the empty field, unchanged) |
| Salvar button | present | present | same |

### agendar, desktop (agenda-screens 27)

| Item | Drawing | Running | |
|---|---|---|---|
| **Início time field** | "14:30", 24-hour | "--:--", 24-hour | same (in form) |
| Top bar | tabs Hoje / Semana, no assistant bar | tabs Semana / Mês, plus the assistant bar | differs (unchanged since before; later screens replaced it, see design README) |
| Week columns behind the dialog | Sex/Sáb/Dom appointments | Livre placeholders, no Dom | differs (seeded data, unchanged) |
| Paciente, summary line | "Fernanda Dias", summary shown | empty, no summary | differs (state, unchanged) |
| Dialog layout, chips, Duração, Local, Salvar | as drawn | as drawn | same |

### editar, phone (agenda-screens 14)

| Item | Drawing | Running | |
|---|---|---|---|
| Title "Editar consulta", × | present | present | same |
| Paciente "Juliana Rocha", Telefone "(11) 90000-0002" | present | present | same |
| Dia chips | Hoje / Amanhã / "Ter, 1 dez" selected | Hoje selected / Amanhã / Outro dia… | differs (state, unchanged) |
| **Início time field** | "11:30", 24-hour | "11:30", 24-hour | same |
| Duração "60 min", Local with Odonto Centro selected | present | present | same |
| Change summary "Era seg 30, 11:30 → agora ter 1…" | present | absent (nothing changed) | differs (state, unchanged) |
| Salvar alterações | present | present | same |

### editar, desktop (agenda-screens 28)

| Item | Drawing | Running | |
|---|---|---|---|
| **Início time field** | "11:30" | "11:30" | same |
| Dia chip "Ter, 1 dez" and change summary | present | Hoje / Outro dia…, no summary | differs (state, unchanged) |
| Top bar and week behind | Hoje/Semana, Sex–Dom appointments | Semana/Mês plus the assistant bar, Livre | differs (unchanged) |
| Dialog fields, Local, Salvar alterações | as drawn | as drawn | same |

### assistente-agendar, phone (assistant-screens 08)

| Item | Drawing | Running | |
|---|---|---|---|
| Banner "Preenchido pelo assistente. Confira e salve." plus "Ver conversa" | present | present | same |
| Paciente "Pedro Martins" | unfocused border | focused (violet) border | differs (unchanged) |
| Telefone | placeholder | "(11) 98765-4321" (the spec stubs a phone) | differs (state, unchanged) |
| Dia chips | Hoje / Amanhã / Qui, 3 dez selected / Outro dia… on a second row | "Outro dia…" missing | differs (unchanged) |
| **Início time field** | "15:00", 24-hour | "15:00", 24-hour | same |
| Duração, Local Odonto Centro selected | present | present | same |
| Summary "Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro", Salvar | present | present | same |

### assistente-agendar, desktop (assistant-screens 26)

| Item | Drawing | Running | |
|---|---|---|---|
| **Início time field** | "15:00" | "15:00" | same |
| Banner on one line | one line | two lines | differs (unchanged) |
| "Outro dia…" chip, image button in the assistant bar, Hoje/Semana tabs | present | absent; the tabs are Semana/Mês | differs (unchanged; the design README notes the missing image button) |
| Paciente focus, Telefone value | unfocused, placeholder | focused, "(11) 98765-4321" | differs (unchanged) |
| Summary line, Salvar | present | present | same |

### assistente-editar, phone (no phone drawing in the inventory; checked against assistant-screens 12 and 30)

| Item | Drawing | Running | |
|---|---|---|---|
| **Início time field** | "11:30" | "11:30" | same |
| The rest of the form | as on the desktop below | | |

### assistente-editar, desktop (assistant-screens 30)

| Item | Drawing | Running | |
|---|---|---|---|
| Banner "Remarcação pedida na mensagem. Confira e salve." plus Ver conversa | one line | two lines | differs (unchanged) |
| Dia "Sex, 4 dez" selected | with Outro dia… | without Outro dia… | differs (unchanged) |
| **Início time field** | "11:30" | "11:30" | same |
| Summary "Era qui 3, 11:30 → agora …" | "sexta, 4 dez" in bold | "sex 4" plain | differs (unchanged) |
| Top bar, week behind | Hoje/Semana, Sex–Dom | Semana/Mês, Livre / Juliana entries | differs (unchanged) |

### assistente-substituir, phone (assistant-screens 09)

| Item | Drawing | Running | |
|---|---|---|---|
| Form behind the scrim: Paciente "Fernanda Dias" | focused border | unfocused | differs (unchanged) |
| **Início time field behind the scrim** | "14:30" | "14:30" | same |
| Sheet title "Você tem uma consulta sem salvar" | present | present | same |
| Sheet body | "Fernanda Dias, hoje às 14:30, na Clínica Bela Vista. O que fazer com ela?" | "Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?" | differs (unchanged) |
| Trocar pela do pedido / Continuar com Fernanda Dias / footnote | present | present | same |

## Findings

No probe confirmed a problem. The time field is `same` in every capture. Each `differs` row above was already in the baseline at 982779e, and this change does not touch it:

- agendar (phone, desktop): Paciente is empty and has no summary line, where the drawing shows "Fernanda Dias" filled in; desktop top bar is Semana/Mês plus the assistant bar; the week behind shows Livre.
- editar (phone, desktop): the drawing shows the "Ter, 1 dez" chip and "Era … → agora …" summary; the running screen shows Hoje / Outro dia… and no summary; desktop top bar and week behind as above.
- assistente-agendar (phone, desktop): Paciente focused; Telefone filled; no "Outro dia…" chip; desktop banner on two lines; no image button.
- assistente-editar (desktop): banner on two lines; no "Outro dia…"; summary reads "sex 4", not "**sexta, 4 dez**"; top bar and week behind.
- assistente-substituir (phone): Paciente not focused; the sheet body is worded "· Hoje, 14:30 – 15:30 ·", not "hoje às 14:30, na".

## Notes

- Shared container: `fairy-screens-1.65.1` is now running with the pt-BR environment. The fry-75 worktree is at 982779e, without this change, and reuses any running container of that name without checking its environment. Its own `pnpm screens` will now draw 24-hour fields and fail against its 12-hour baselines until it takes this change. I read this from the code and did not probe it: running there would mean leaving this repository.
- Shared container, the other way: if a branch without this change starts the container first, the next run on this branch will `docker rm -f` it as `stale`. If that container is in use by another worktree's run at that moment, that run loses its browser partway through.
- `state()` parses stdout and stderr together. If Docker writes a warning to stderr, `JSON.parse` throws, and the setup fails with a parse error instead of a clear message. I have not seen this happen.
- The image sets `LC_ALL=C.UTF-8`, and that outranks `LANG`. So `LANGUAGE=pt_BR:pt` is what does the work. The ADR and the code comments credit both variables together, not that one.
- The new unit test checks only the literal `env` array. Nothing checks that `docker run` passes it on; the screenshots are what cover that.
- Gate 8 on the PR is still to be seen, because the branch is not pushed.
