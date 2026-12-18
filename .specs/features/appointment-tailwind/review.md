verified_sha: 3dbd3a6f3e841528519691e13b3887538ba4024e

# Review: appointment.css on Siso's Tailwind theme (FRY-83)

**Verdict: it does what the request and the plan ask.** No problem was confirmed. `appointment.css` is gone, as is its line in `legacy.css`. Every element it styled now uses theme utilities. Measured against the baselines from before the change, the running app differs only in the focused Paciente field's text, on the six captures that have a focused field with text, which AD-054 approves. No e2e locator finds an element by one of its classes, and `pnpm lint` passes. Two criteria are not met to the letter (12 and 15). Both are in Notes because neither changes what the dentist sees.

## How it was checked

- Work reviewed: every commit after d33c973 (ec626f5, a03c06d, 245efe7, 79ee6ed, 3dbd3a6). The tree had no uncommitted changes.
- `pnpm build`, then `pnpm screens`: 95 passed, 8 skipped (phone-only or desktop-only), 0 differing pixels. `pnpm e2e --project phone --project desktop`: 326 passed, 94 skipped. `pnpm lint`: passed.
- **The running app against the pictures from before the change.** The plan has no `captures/` directory. Its `## Sources` names the baselines in `tests/screens/__screens__/` as binding, so those were used as the captures. I took every baseline at d33c973, plus `recusado` from a03c06d, which was pictured from the old CSS before the conversion. I put them in a scratch directory (`/tmp/fry83-review/old-screens`). Then I ran the whole screenshot suite on the running e2e server through a scratch config (`/tmp/fry83-review/old.config.ts`, `updateSnapshots: 'none'`, output in `/tmp/fry83-review/out`). That brought the app to each captured state at 390×844 and 1440×900, scale 2, and compared it with those old pictures. Result: 89 passed, and 6 failed: `editar`, `assistente-agendar` and `assistente-editar`, phone and desktop. The 6 failing diffs each lie in one horizontal band 12.5 CSS px tall, inside the focused Paciente field, starting at the text's left edge. In CSS px:
  - `editar` phone: x 38–141, y 120.5–133. Desktop: x 518–620.5, y 237.5–250.
  - `assistente-agendar` phone: x 38.5–144.5, y 200.5–213. Desktop: x 518.5–624, y 264.5–277.
  - `assistente-editar` phone: x 38–141, y 200.5–213. Desktop: x 518–620.5, y 264.5–277.

  `agendar` does not differ: its focused Paciente is empty, so there is no text to move. Comparing the committed new baselines with the old ones pixel by pixel gives the same bands (criterion 14).
- No stubbed responses or throwaway database were needed beyond what the suite already does: `recusado` stubs `POST /appointments` with a 409 `workplace_archived`, `nao-confirmado` aborts it, and the assistant captures stub the assistant's turns. The e2e server uses its own database, and the dev app's data was not touched.
- No probe was run. Nothing in the change touches money, stock, stored data or what is accepted or refused: the diff in `booking-page.tsx` and `edit-page.tsx` moves the existing `Ver conversa` callbacks into `AssistedLine` unchanged, and every other change is to class strings.

## Inventory

The "running" column is from the comparison above: `same` means 0 differing pixels against the old picture at that size, and the old and running aria snapshots match. The one `differs` row in each focused-field table is the change AD-054 approves. It is noted, not counted.

### agendar, phone 390×844

| Drawn | Mark | Running shows |
| --- | --- | --- |
| "Nova consulta", Fredoka 26 semibold, top left | same | |
| Close button, white 44 px circle with an índigo ×, top right | same | |
| "Paciente" label, 14 bold | same | |
| Paciente field focused: 2 px lilac border, white, 18 px radius, 52 px tall, empty | same | |
| "Telefone" with a muted "(opcional)" in regular weight | same | |
| Telefone field, 1.5 px border colour, placeholder "(11) 90000-0000" | same | |
| "Dia" legend and the chips Hoje (pressed: índigo, white text), Amanhã, "Outro dia…", 44 px tall, 22 px radius, 8 px apart | same | |
| "Início" and "Duração" side by side, 12 px apart: time field "--:--" with a clock, select "60 min" with a chevron at 12 px padding | same | |
| "Local" legend, chips wrapped onto two rows: Clínica Bela Vista (pressed), Odonto Centro, Consultório Jardins, each with an 8 px dot | same | |
| Lavender page, fields 16 px apart, form padded 16/20/24 | same | |
| "Salvar" pill at the bottom, the form filling the window | same | |

### agendar, desktop 1440×900

| Drawn | Mark | Running shows |
| --- | --- | --- |
| The week behind, dimmed by the índigo 45 % scrim | same | |
| A 480 px dialog, centred, 32 px radius, sheet shadow | same | |
| Title, close button, fields, chips, Início and Duração, Local, as on the phone | same | |
| Paciente focused with a lilac border, empty | same | |
| "Salvar" at the dialog's foot, 24 px gap above | same | |
| The whole dialog fits in the window, with no scroll | same | |

### editar, phone 390×844

| Drawn | Mark | Running shows |
| --- | --- | --- |
| "Editar consulta" and the close button | same | |
| Paciente focused, "Juliana Rocha" | differs (approved, AD-054) | The text sits 0.5 px further right. The border, size and colours are the same |
| Telefone "(11) 90000-0002" | same | |
| Dia chips, Hoje pressed | same | |
| Início "11:30", Duração "60 min" | same | |
| Local: Odonto Centro pressed (yellow dot on índigo), the other two plain | same | |
| "Salvar alterações" pill at the bottom, no summary line | same | |

### editar, desktop 1440×900

| Drawn | Mark | Running shows |
| --- | --- | --- |
| The agenda behind the scrim, with the dialog centred at 480 px | same | |
| Paciente focused, "Juliana Rocha" | differs (approved, AD-054) | The text sits 0.5 px further right |
| The other fields, chips and "Salvar alterações" | same | |

### recusado, phone and desktop

| Drawn | Mark | Running shows |
| --- | --- | --- |
| The form filled: "Fernanda Dias", 17:00 | same | |
| The centred danger line above Salvar: "Não foi possível salvar. Confira os campos." | same | |
| The footer gap (8 px) between the line and Salvar | same | |
| The desktop dialog and scrim | same | |

### sobreposicao, ja-salvo, nao-confirmado, sessao-expirada: phone 390×844

| Drawn | Mark | Running shows |
| --- | --- | --- |
| "Nova consulta" summed up at the top, in a 44 px row | same | |
| Three white 52 px boxes: "Fernanda Dias", an empty phone box, then "Hoje · 14:30 · 60 min" or "Hoje · 17:00 · 60 min" | same | |
| Boxes 14 px apart, padded 16/20 | same | |
| A fixed scrim over the summary | same | |
| The sheet from the bottom, with its title, text and buttons. This is `sheets.tsx`, not appointment.css | same | |

### sobreposicao, ja-salvo, nao-confirmado, sessao-expirada: desktop 1440×900

| Drawn | Mark | Running shows |
| --- | --- | --- |
| The agenda behind the layer's scrim | same | |
| No summed-up form and no second scrim | same | |
| The sheet centred | same | |

### assistente-agendar, phone 390×844

| Drawn | Mark | Running shows |
| --- | --- | --- |
| The assistant line: mist, 20 px radius, padded 10/12/10/10 | same | |
| The assistant mark in the line, then "Preenchido pelo assistente. Confira e salve." (14 semibold, 1.4 line height) | same | |
| "Ver conversa", link colour, underlined, 14 bold, at the right | same | |
| Paciente focused, "Pedro Martins" | differs (approved, AD-054) | The text sits 0.5 px further right |
| Telefone "(11) 98765-4321", the chip "Qui, 3 dez" pressed, 15:00, 60 min, Odonto Centro pressed | same | |
| Summary "**Quinta, 3 dez** · 15:00 – 16:00 · Odonto Centro": the day in índigo, the rest muted, centred, 14 | same | |
| "Salvar" | same | |

### assistente-agendar, desktop 1440×900

| Drawn | Mark | Running shows |
| --- | --- | --- |
| The dialog over the agenda, with the assistant line on top | same | |
| Paciente focused, "Pedro Martins" | differs (approved, AD-054) | The text sits 0.5 px further right |
| The summary and Salvar | same | |

### assistente-editar, phone and desktop

| Drawn | Mark | Running shows |
| --- | --- | --- |
| The line "Remarcação pedida na mensagem. Confira e salve." with "Ver conversa" | same | |
| Paciente focused, "Juliana Rocha" | differs (approved, AD-054) | The text sits 0.5 px further right |
| The fields, the summary "Era qui 3, 11:30 → agora sex 4, 11:30 · Odonto Centro", and "Salvar alterações" | same | |

### assistente-substituir, phone 390×844

| Drawn | Mark | Running shows |
| --- | --- | --- |
| The form behind, under the 45 % scrim, filled with "Fernanda Dias" and "14:30", nothing focused | same | |
| The unsaved sheet from the bottom: lavender, 28 px top radius, padded 24/20/28, 14 px gaps | same | |
| "Você tem uma consulta sem salvar", Fredoka 22 semibold | same | |
| "Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?" (16, 1.45) | same | |
| "Trocar pela do pedido": lilac, white text, 52 px, 26 px radius | same | |
| "Continuar com Fernanda Dias": white, 1.5 px border, índigo text | same | |
| The note "Se trocar, a de Fernanda Dias é descartada…", 13 muted, 1.5 | same | |
| The sheet stacked above the form (z-index 20) | same | The e2e test also checks the layer's z-index is 20 |

### assistente-substituir, desktop 1440×900

| Drawn | Mark | Running shows |
| --- | --- | --- |
| The agenda behind the scrim, with the form hidden | same | |
| The sheet centred at 480 px: 32 px radius, sheet shadow, padded 28, 16 px gaps | same | |
| The title, text, two buttons and note, as on the phone | same | |

## Findings

None. No probe confirmed a problem, and every `differs` row is the focused-field change AD-054 approves.

## Notes

- Criterion 12 is not met to the letter. The change writes `flex flex-col gap-2` a second and third time (`form-shell.tsx:243`, `unsaved-sheet.tsx:42`; it was already at `desktop-month.tsx:43`). It writes `flex flex-col gap-4` a third time (`form-shell.tsx:225`, beside `reads.tsx:35` and `entrar-page.tsx:24`). The repo already had layout strings written three times (`min-w-0 grow`), so this may be within the convention's intent.
- Criterion 15 says the summary is found by its text. The tests find it by `data-testid="form-summary"` (`form-shell.tsx:245`), which AD-050 keeps for elements with no role, label or text.
- `assistant-turns.spec.ts` "Preencher sem o assistente" now checks that no element in the dialog has text ending ". Confira e salve.". The old check was that no `.assisted` element existed. An assistant line with other text would now pass, which is slightly weaker than the "Must never" row about rewritten locators.
- The plan's captures directory `.specs/features/appointment-tailwind/captures/` does not exist. The binding baselines were used instead.
- Two states are not pictured: a focused Duração select, and the form at desktop widths from 768 to 1099 px. The e2e test added in 79ee6ed (focused border 2 px lilac, no outline, padding 16 px on a field and 12 px on the select) covers the select's focus, and it passed.
- The unsaved sheet's two buttons keep their own class strings instead of `Button`, which the plan allows.
- `recusado` was pictured in a03c06d, before the conversion, and has not changed since. It passes against the converted CSS (criterion 1).
- The plan header's `**Fix pass:**` is still the placeholder, as expected before a fix pass.
