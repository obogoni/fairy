# Month screens

The month view of the agenda and the day it opens, drawn for [FRY-64](https://linear.app/obogoni/issue/FRY-64) from the pilot dentist's idea "ajustar a grade para semanal e mensal" ([FRY-55](https://linear.app/obogoni/issue/FRY-55)). Built in [FRY-63](https://linear.app/obogoni/issue/FRY-63). Every screen is drawn for the phone at 390 × 844 and for a desktop browser at 1440 × 900. UI text is PT-BR. They follow the [assistant screens](../assistant-screens/README.md) for Hoje and Semana: same header, the assistant bar, colours, type and workplace dots.

**Live canvas:** [Claude Design canvas](https://claude.ai/artifact/WYE6o5f3gHncEXUs3AviBW). It is a clickable prototype: Play on the month and tap a day. The canvas is private to obogoni until shared. The PNGs below are renders of `source/`, which holds each screen's canvas file. Sample data: December 2026, today is Monday 14.

## What the dentist sees

- **Mês is a third view** next to Hoje and Semana, in the same segmented control on the phone and in the header on desktop.
- **No patient names in the month.** Each day is shaded by how busy it is, and shows its appointment count: 1–2 appointments `#ECE6FF`, 3–4 `#B9A8FF`, 5 or more `#4B36B8` with white text. A free day has the dashed `#D9D2F2` outline that "Livre" has in the week. A legend under the grid says what the shades mean, so shade is never the only cue.
- **Today** has a 2.5px yellow star `#FFC94A` outline. Arrows move a month.
- **Phone: tapping a day opens that day.** "‹ Dezembro" goes back to the month, the date is the title ("Sexta, 18"), arrows move a day, and Mês stays selected. The count comes first ("7 consultas"), then one row per appointment, like the rows on Hoje: time, patient, workplace dot and name. Hoje itself stays today only.
- **A free day** opened from the month shows the same "Dia livre" card as Hoje, with the weekday ("Nenhuma consulta nesta quarta, em nenhum local."), "Agendar consulta", and the next appointment below it.
- **Desktop:** the month takes the week's place on the right, each day a larger shaded cell with "5 consultas". Clicking a day shows its appointments in the left column, where today sits in the week view, under "Dia escolhido"; a free day shows "Dia livre" with "Agendar consulta" there. The selected day has a 3px índigo outline.
- **The assistant bar** stays: at the bottom on the phone, under the header on desktop.

## Screens

| # | Picture | State it answers |
|---|---|---|
| 01 | [Mês](01-mes.png) | the month on the phone: shading, counts, free days, today |
| 02 | [Dia](02-dia.png) | a day with appointments, opened from the month |
| 03 | [Dia livre](03-dia-livre.png) | a free day, opened from the month |
| 04 | [Desktop mês](04-desktop-mes.png) | the month on desktop, a busy day chosen |
| 05 | [Desktop dia livre](05-desktop-dia-livre.png) | the month on desktop, a free day chosen |

## Not drawn

- Loading and a failed load of the month: the agenda's [Carregando and Falha ao carregar](../agenda-screens/README.md) apply, and the month never shows a day as free before it has loaded.
- The first and last week of the month show only the month's own days; the other cells stay empty.
