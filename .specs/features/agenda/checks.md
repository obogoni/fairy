# Agenda checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`; `pnpm build`
Run unit: `pnpm vitest run --project unit --reporter=verbose`
Run int: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
Run e2e: `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test --reporter=list`
Plan: `.specs/features/agenda/plan.md`

58 checks in 8 slices · 1 one-way door · 0 open, of which 0 block

Proofs run with Node 26 on `PATH` and Docker available. Every e2e test runs in the `phone` (Pixel 7) and `desktop` projects; a test that belongs to one width skips itself in the other, so its proof names that project only. Tests with a dated label pin the browser clock.

## Checks

### S1 - Hoje on the phone

**C1** - On the phone `/` shows Hoje as in `.specs/features/agenda/captures/04-hoje.png` (`.specs/features/agenda/captures/hoje.dc.html`) without "Cancelados (1)": the date line of today in the tenant's zone, the title "Hoje", and the tabs with "Hoje" selected; zone `America/Sao_Paulo`, clock 2026-12-03 01:30 UTC → "Quarta, 2 de dezembro", 03:30 UTC → "Quinta, 3 de dezembro" (AC 1)
Proof: browser - at 390 × 844 with the capture's workplaces and appointments and the clock at 30 November 2026 10:20 in São Paulo, open `/`, save `captures/04-hoje.running.png`
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the date line of the tenant's zone, the title and the tabs
Proof: run unit | ✓ nowIn reads the date and clock time in the tenant's zone

**C2** - The Hoje list holds the appointments dated today plus yesterday's still in progress: yesterday 23:30 for 90 min at 00:15 → listed, in progress, shown "23:30 – 01:00"; at 01:00 → not listed; yesterday 22:00 for 60 min → never listed (AC 2)
Proof: run unit | ✓ hojeView lists today plus yesterday's appointments still in progress
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › yesterday's appointment still running is on Hoje until it ends

**C3** - Each appointment in progress is a purple card, in start order, with "Agora", its range, the patient name, the workplace's full name, "Ligar" and "WhatsApp": 10:00 for 60 min is in progress at 10:00 and 10:59 and ended at 11:00; 10:00 and 10:30 both running → two cards, 10:00 first (AC 3)
Proof: run unit | ✓ statusOf is in progress from the start and ended at the end time
Proof: run unit | ✓ hojeView makes a card of every appointment in progress, in start order
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo

**C4** - With nothing in progress and one of today upcoming, the first upcoming one is the purple card with "Próxima" in place of "Agora"; two upcoming at the same start → the first in the order read takes the card (AC 4)
Proof: run unit | ✓ hojeView gives the card to the first upcoming appointment when nothing is in progress
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › with nothing in progress the next appointment is the card with Próxima

**C5** - The upcoming appointments of today that are not a card are listed under "Depois" in the order read, each with its start, the patient name and the workplace's colour dot and full name; with none, "Depois" does not appear (AC 5)
Proof: run unit | ✓ hojeView lists the other upcoming appointments under Depois in the order read
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › with nothing in progress the next appointment is the card with Próxima

**C6** - A "Depois" row with a phone carries two icon links named "Ligar para <name>" and "Abrir WhatsApp de <name>"; without one it reads "<workplace> · sem telefone" with no links; a card without a phone reads "sem telefone" in place of "Ligar" and "WhatsApp" (AC 6)
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › a card without a phone reads sem telefone

**C7** - "Ligar" and the call icon lead to `tel:+55<digits>`; "WhatsApp" and its icon to the HTTPS address `wa.me/55<digits>` with no query string, in a new tab with `rel="noopener noreferrer"`: `11900000002` → `tel:+5511900000002` and `wa.me/5511900000002`; `1134567890` → `tel:+551134567890` (AC 7)
Proof: run unit | ✓ contactLinks builds the tel and wa.me addresses from the stored digits
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo

**C8** - With ended appointments today and another in progress or upcoming, one line under the card and "Depois" folds them: "Mais cedo: 08:30 Ana Souza" for one, "Mais cedo: 3 consultas" for several, with "Ver" (AC 8)
Proof: run unit | ✓ earlierLine names one ended appointment and counts several
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo

**C9** - "Ver" lists the ended appointments in place, in start order, greyed, with the rows of C5 and C6, and the control reads "Ocultar"; "Ocultar" folds again; opening Hoje again shows it folded (AC 9)
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › Ver lists the ended appointments and Ocultar folds them

**C10** - With no appointment today and none from yesterday in progress, Hoje shows `.specs/features/agenda/captures/06-dia-livre.png` (`.specs/features/agenda/captures/dia-livre.dc.html`): "Dia livre", "Nenhuma consulta hoje, em nenhum local.", "Agendar consulta", and no floating "+ Agendar" (AC 10)
Proof: browser - at 390 × 844 with the clock at 2 December 2026 07:42 in São Paulo, no appointment that day and Tiago Nunes on 3 December at 08:00, open `/`, save `captures/06-dia-livre.running.png`
Proof: run unit | ✓ hojeView says the day is free only with nothing today and nothing running from yesterday
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › a free day shows Dia livre, the next appointment and when the agenda was read

**C11** - "Dia livre" shows "Próxima: **<day>, HH:MM** · <name>" for the first appointment dated after today within the 40 days read, day being "amanhã" or "Qui, 10/12", and no line when there is none; under it "Agenda atualizada às HH:MM" gives the last successful read in the tenant's zone: tomorrow 08:00 → "Próxima: amanhã, 08:00 · Tiago Nunes"; 10 December → "Próxima: Qui, 10/12, 08:00 · …"; nothing in 40 days → no line; first one 41 days ahead → no line (AC 11)
Proof: run unit | ✓ nextLine names the first appointment after today within 40 days
Proof: run unit | ✓ hojeRange reads from yesterday to 40 days after today
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › a free day shows Dia livre, the next appointment and when the agenda was read
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › Dia livre with nothing ahead shows no Próxima line

**C12** - When every appointment of today has ended and none is in progress, Hoje shows no purple card and no "Dia livre", and shows "Sem mais consultas hoje.", the "Próxima" line and "Agenda atualizada às HH:MM" of C11, and the "Mais cedo" fold (AC 12)
Proof: run unit | ✓ hojeView says the day is over once every appointment has ended
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › once every appointment has ended Hoje says so

**C13** - A patient name on a card or a row opens that appointment's screen (AC 13)
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › a patient name on Hoje opens the appointment
Proof: run e2e | ✓ [desktop] › e2e/agenda-hoje.spec.ts › a patient name on Hoje opens the appointment

**C14** - "+ Agendar" (floating on Hoje with appointments and on Semana, in the header on the desktop, from any week) and "Agendar consulta" open `/agendar` with "Hoje" selected (AC 14)
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › Agendar from the agenda opens the form with Hoje selected
Proof: run e2e | ✓ [desktop] › e2e/agenda-hoje.spec.ts › Agendar from the agenda opens the form with Hoje selected

**C15** - While Hoje is open "now" is re-read at least every 30 seconds without a request: a card moves from "Próxima" to "Agora" and an ended one folds with no reload and no new `GET /appointments`; when the date in the tenant's zone changes the appointments are read again (AC 15)
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › the clock moves Próxima to Agora and folds an ended one without a request
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › a new day reads the appointments again

### S2 - Semana on the phone

**C16** - "Semana" on the phone shows `/semana` as in `.specs/features/agenda/captures/05-semana.png` (`.specs/features/agenda/captures/semana.dc.html`): the title "Semana", the tabs with "Semana" selected, the week that holds today, Monday first; "Hoje" shows `/`; a horizontal drag changes nothing (AC 16)
Proof: browser - at 390 × 844 with the capture's week and the clock at 30 November 2026 10:20 in São Paulo, use "Semana", save `captures/05-semana.running.png`
Proof: run e2e | ✓ [phone] › e2e/agenda-semana.spec.ts › the tabs switch between Hoje and Semana and a swipe does nothing

**C17** - The week shows one section for each day from Monday to Saturday and one for Sunday only when Sunday has an appointment, each headed "Seg 30", with " · hoje" on today: a week whose only appointment is on Sunday → six "Livre" days and "Dom 6"; Sunday empty → no Sunday section (AC 17)
Proof: run unit | ✓ weekDays shows Monday to Saturday, and Sunday only with an appointment
Proof: run e2e | ✓ [phone] › e2e/agenda-semana.spec.ts › the week shows Sunday only when it has an appointment
Proof: run e2e | ✓ [desktop] › e2e/agenda-semana.spec.ts › the week shows Sunday only when it has an appointment

**C18** - The week shows each appointment under the day of its `localDate`, in the order read, with its start, its workplace's colour dot, the patient name and the workplace's full name, from every workplace: 23:30 for 90 min on Saturday → under Saturday only (AC 18)
Proof: run unit | ✓ weekDays puts each appointment under its own date in the order read
Proof: run e2e | ✓ [phone] › e2e/agenda-semana.spec.ts › Semana lists every workplace's appointments under their days

**C19** - A day from Monday to Saturday with no appointment reads "Livre" beside the day (AC 19)
Proof: run e2e | ✓ [phone] › e2e/agenda-semana.spec.ts › Semana lists every workplace's appointments under their days

**C20** - In the week an appointment in progress carries the badge "agora" and an ended one is greyed (AC 20)
Proof: run unit | ✓ weekDays marks the appointment in progress and the ended ones
Proof: run e2e | ✓ [phone] › e2e/agenda-semana.spec.ts › Semana lists every workplace's appointments under their days

**C21** - The week label gives Monday and Saturday: "30 nov – 5 dez", "7 – 12 dez" within one month, "28 dez – 2 jan" for Monday 28 December 2026, even when Sunday is shown (AC 21)
Proof: run unit | ✓ weekLabel gives Monday and Saturday, naming a shared month once
Proof: run e2e | ✓ [phone] › e2e/agenda-semana.spec.ts › the week label gives its Monday and Saturday
Proof: run e2e | ✓ [desktop] › e2e/agenda-semana.spec.ts › the week label gives its Monday and Saturday

**C22** - "Semana anterior" and "Próxima semana" show the week 7 days before or after at `/semana?de=<that Monday>`; `/semana?de=2026-12-10` shows the week of 7 December; `?de=2026-12-13` (a Sunday) → the week of 7 December; `?de=2026-02-30` → the week that holds today (AC 22)
Proof: run unit | ✓ weekStart finds the Monday of a date and refuses what is not a date
Proof: run e2e | ✓ [phone] › e2e/agenda-semana.spec.ts › the week arrows move seven days and de opens its week
Proof: run e2e | ✓ [desktop] › e2e/agenda-semana.spec.ts › the week arrows move seven days and de opens its week

**C23** - An appointment's row in the week opens that appointment's screen (AC 23)
Proof: run e2e | ✓ [phone] › e2e/agenda-semana.spec.ts › an appointment in the week opens its screen
Proof: run e2e | ✓ [desktop] › e2e/agenda-semana.spec.ts › an appointment in the week opens its screen

### S3 - The appointment screen

**C24** - An opened appointment shows `/consulta/<id>?dia=<localDate>` as in `.specs/features/agenda/captures/08-consulta.png` (`.specs/features/agenda/captures/consulta.dc.html`) without the four actions of #9: the workplace's dot and full name, the patient name and "<Weekday>, <D> <mon> · **HH:MM – HH:MM** · <N> min"; 30 November 2026, 11:30, 60 min → "Segunda, 30 nov · 11:30 – 12:30 · 60 min" (AC 24)
Proof: browser - at 390 × 844 with the clock at 30 November 2026 10:20 in São Paulo, open Juliana Rocha from Hoje, save `captures/08-consulta.running.png`
Proof: run unit | ✓ appointmentLine reads the weekday, the date, the range and the length
Proof: run e2e | ✓ [phone] › e2e/agenda-consulta.spec.ts › the appointment screen shows the place, the patient, the time and the phone
Proof: run e2e | ✓ [desktop] › e2e/agenda-consulta.spec.ts › the appointment screen shows the place, the patient, the time and the phone

**C25** - With a phone the screen shows it as "(11) 90000-0002", "Ligar" and "WhatsApp" with the addresses of C7, and "Abre o telefone ou o WhatsApp, sem mensagem pronta."; without one it shows "sem telefone" and no links (AC 25)
Proof: run e2e | ✓ [phone] › e2e/agenda-consulta.spec.ts › the appointment screen shows the place, the patient, the time and the phone
Proof: run e2e | ✓ [phone] › e2e/agenda-consulta.spec.ts › an appointment without a phone shows sem telefone and no links

**C26** - The back link reads "Hoje" and leads to `/` when the appointment is dated today, and reads "Semana" and leads to `/semana?de=<localDate>` otherwise (AC 26)
Proof: run unit | ✓ backLink leads to Hoje for today and to the appointment's week otherwise
Proof: run e2e | ✓ [phone] › e2e/agenda-consulta.spec.ts › the back link reads Hoje for today and Semana for another day

**C27** - When no appointment with that id is dated `dia` for this tenant, or `dia` is missing or not a real date, the screen shows "Consulta não encontrada." with a link "Ver agenda" to `/`: a right id with a wrong `dia`, a random id, no `dia`, `dia=2026-02-30` (AC 27)
Proof: run e2e | ✓ [phone] › e2e/agenda-consulta.spec.ts › an appointment that is not there says Consulta não encontrada
Proof: run e2e | ✓ [desktop] › e2e/agenda-consulta.spec.ts › an appointment that is not there says Consulta não encontrada

### S4 - Today and the week on one desktop page

**C28** - On the desktop `/` and `/semana` show one page as in `.specs/features/agenda/captures/20-desktop-semana.png` (`.specs/features/agenda/captures/desktop-semana.dc.html`) without "Cancelados": the header with the logo, the switch, the week navigation around the label of C21, "+ Agendar" and Ajustes; today on the left; the week on the right (AC 28)
Proof: browser - at 1440 × 900 with the capture's week and the clock at 30 November 2026 10:20 in São Paulo, open `/`, save `captures/20-desktop-semana.running.png`
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › the desktop shows the header, today on the left and the week on the right
Note: #9 (appointment-changes C20, C32) ended the omission of "Cancelados"; the proof below is the renamed test.
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › the header offers Cancelados and Agendar
Proof: run e2e | ✓ [phone] › e2e/agenda-desktop.spec.ts › the header offers Cancelados and Agendar

**C29** - The left panel shows today by the rules of C2 to C4 and C12: the purple cards, then "Depois, hoje" with each upcoming appointment's start, patient name and workplace dot and name, with no call icons and no "Mais cedo" fold (AC 29)
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › the desktop shows the header, today on the left and the week on the right
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › once every appointment has ended the left panel says so

**C30** - With no appointment today and none from yesterday in progress, the left panel shows `.specs/features/agenda/captures/24-desktop-dia-livre.png` (`.specs/features/agenda/captures/desktop-dia-livre.dc.html`) with the "Próxima" line and "Agenda atualizada às HH:MM" of C11 (AC 30)
Proof: browser - at 1440 × 900 with the capture's week and the clock at 2 December 2026 07:42 in São Paulo, open `/`, save `captures/24-desktop-dia-livre.running.png`
Proof: run e2e | ✓ [desktop] › e2e/agenda-hoje.spec.ts › a free day shows Dia livre, the next appointment and when the agenda was read

**C31** - The desktop week shows one column for each day by the rule of C17, today's highlighted and headed "Seg 30 · hoje"; each appointment is a card with its workplace's colour on the left edge, its start, the patient name and the workplace's full name, greyed once ended; an empty day from Monday to Saturday shows "Livre" (AC 31)
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › the desktop shows the header, today on the left and the week on the right

**C32** - The switch shows "Semana" selected on every week; "Hoje" shows the week that holds today at `/`; "Semana anterior" and "Próxima semana" move the week 7 days at `/semana?de=<that Monday>` while the left panel keeps showing today (AC 32)
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › the switch keeps Semana selected and Hoje returns to this week

**C33** - An appointment in the week or a name in the left panel shows its screen as a side panel on the right over the dimmed page, as in `.specs/features/agenda/captures/26-desktop-consulta.png` (`.specs/features/agenda/captures/desktop-consulta.dc.html`), with the content of C24 to C27 and the week of that appointment behind it; the back link, Escape and a click on the dimmed page each close it (AC 33)
Proof: browser - at 1440 × 900 with the capture's week and the clock at 30 November 2026 10:20 in São Paulo, open Juliana Rocha from the week, save `captures/26-desktop-consulta.running.png`
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › the side panel shows the appointment's week behind it and closes three ways

**C34** - Between 768 px and 1440 px the week's columns shrink to no less than 140 px each, so a week with Sunday fits at 1440 px as capture 20 draws it, and past that the week scrolls sideways while the header and the left panel stay in view; the page does not scroll sideways as a whole; 767 px wide is the phone layout and 768 px the desktop one (AC 34, the Criteria's definition of phone and desktop)
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › a narrow desktop scrolls the week sideways, not the page
Proof: run e2e | ✓ [desktop] › e2e/agenda-desktop.spec.ts › 767 px is the phone layout and 768 px the desktop one

### S5 - Loading, failure, and never a stale agenda

**C35** - While the settings, workplaces or appointments of a view load for the first time the agenda shows `.specs/features/agenda/captures/38-carregando.png` (`.specs/features/agenda/captures/carregando.dc.html`) on the phone and `.specs/features/agenda/captures/39-desktop-carregando.png` (`.specs/features/agenda/captures/desktop-carregando.dc.html`) on the desktop: the tooth and "Carregando sua agenda..." in a `role="status"` region, and never "Dia livre" or "Livre" (AC 35)
Proof: browser - with `GET /appointments` held, the clock at 30 November 2026 10:20 in São Paulo, open `/` at 390 × 844 and 1440 × 900, save `captures/38-carregando.running.png` and `captures/39-desktop-carregando.running.png`
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › while it loads the agenda shows the tooth loader and never a free day
Proof: run e2e | ✓ [desktop] › e2e/agenda-reads.spec.ts › while it loads the agenda shows the tooth loader and never a free day

**C36** - The loader moves as in `.specs/features/agenda/captures/38-carregando.gif`: the tooth, its shadow, the stars and the shine each animate in a 1.6 second loop; under `prefers-reduced-motion: reduce` no part of it animates (AC 36)
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › the loader loops in 1.6 seconds and stands still under reduced motion

**C37** - A read that fails, or gets no answer within 15 seconds, shows `.specs/features/agenda/captures/07-erro-carregar.png` (`.specs/features/agenda/captures/erro-carregar.dc.html`) on the phone and `.specs/features/agenda/captures/25-desktop-erro-carregar.png` (`.specs/features/agenda/captures/desktop-erro-carregar.dc.html`) on the desktop in a `role="alert"` region, with no appointment, no "Dia livre" and no "Livre": `GET /appointments` answers 500; it never answers (failure after 15 s, not before); `GET /workplaces` fails; `GET /settings` fails (the failure without the date line); on the desktop the week read fails while today's succeeds (AC 37)
Proof: browser - with `GET /appointments` answering 500 and the clock at 2 December 2026 07:42 in São Paulo, open `/` at 390 × 844 and 1440 × 900, save `captures/07-erro-carregar.running.png` and `captures/25-desktop-erro-carregar.running.png`
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › a failed read shows the failure and nothing of the agenda
Proof: run e2e | ✓ [desktop] › e2e/agenda-reads.spec.ts › a failed read shows the failure and nothing of the agenda
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › a read with no answer for 15 seconds shows the failure
Proof: run e2e | ✓ [desktop] › e2e/agenda-reads.spec.ts › on the desktop a failed week read fails the whole page

**C38** - "Tentar de novo" shows the loader and reads again, and shows the view when every read answers (AC 38)
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › Tentar de novo shows the loader, reads again and shows the agenda
Proof: run e2e | ✓ [desktop] › e2e/agenda-reads.spec.ts › Tentar de novo shows the loader, reads again and shows the agenda

**C39** - When the page becomes visible again, or a view is opened again, its reads are repeated while what is on screen stays; when one of them fails the failure of C37 replaces what was on screen: Hoje shown, the page hidden, the connection dropped, the page shown again → the failure screen, not the earlier list (AC 39)
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › coming back to the page reads again and a failed refresh replaces the agenda
Proof: run e2e | ✓ [desktop] › e2e/agenda-reads.spec.ts › coming back to the page reads again and a failed refresh replaces the agenda
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › opening a view again repeats its reads

### S6 - Booking lands in the agenda

**C40** - A saved booking, and "Ver na agenda", show `/` when the appointment is dated today and `/semana?de=<localDate>` otherwise, with the appointment on screen: today → Hoje; tomorrow in this week → Semana of this week; a date in another week → that week (AC 40)
Proof: run unit | ✓ agendaPath is Hoje for today and the week of the date otherwise
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Salvar books and shows the agenda where the booking is
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › Salvar books and shows the agenda where the booking is
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appointment

**C41** - "Fechar" on the booking form returns to the path and query the form was opened from: opened from `/semana?de=2026-12-14` → back there; opened directly → `/` (AC 41)
Proof: run e2e | ✓ [phone] › e2e/appointment.spec.ts › Fechar discards the draft and returns to where the form was opened
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › Fechar discards the draft and returns to where the form was opened

**C42** - With the booking form or one of its warnings open on the desktop, the page behind the dialog is the agenda page of C28, inert (AC 42)
Proof: run e2e | ✓ [desktop] › e2e/appointment.spec.ts › the booking dialog sits over the agenda page

**C43** - `/?dia=2026-12-10` shows Hoje and ignores `dia`; `/qualquer/coisa` shows Hoje; no "Dia anterior" or "Próximo dia" control exists, and `DayPage`, `DayView` and `dayHref` are gone from `src/` (AC 43)
Proof: run e2e | ✓ [phone] › e2e/agenda-hoje.spec.ts › dia on the start page is ignored and an unknown path shows Hoje
Proof: run unit | ✓ the day list of AD-009 is gone from the source

### S7 - The app installs to the home screen

**C44** - `GET /assets/app/manifest.webmanifest` answers `200` with `Content-Type: application/manifest+json` and exactly the members of door 1; each icon it names answers `200` as a PNG of the stated size; this is the icon and name of `.specs/features/agenda/captures/40-tela-inicial.png` (`.specs/features/agenda/captures/tela-inicial.dc.html`) (AC 44)
Proof: run e2e | ✓ [phone] › e2e/install.spec.ts › the manifest and its icons are served as door 1 says
Proof: run unit | ✓ the manifest in the source is door 1's literal
Proof: run int | ✓ a web manifest under /assets/app/ is served as application/manifest+json

**C45** - The icon files served are byte-for-byte those in `docs/design/agenda-screens/icons/` drawn in `.specs/features/agenda/captures/42-icone-app.png` (`.specs/features/agenda/captures/icone-app.dc.html`): the 192 px icon, the 512 px icon and the 180 px apple-touch-icon (AC 45)
Proof: run unit | ✓ the app icons are the design's files, byte for byte, at 192, 512 and 180 px
Proof: run e2e | ✓ [phone] › e2e/install.spec.ts › the manifest and its icons are served as door 1 says

**C46** - The served `index.html` carries the four head tags of door 1 (AC 46)
Proof: run e2e | ✓ [phone] › e2e/install.spec.ts › index.html carries the manifest, the touch icon, the theme colour and the app title

**C47** - Until the app script runs `index.html` paints `.specs/features/agenda/captures/41-abertura.png` (`.specs/features/agenda/captures/abertura.dc.html`): the icon and "siso" centred on `#F7F4FF`; once the app renders that markup is gone; with scripts disabled the launch screen stays (AC 47)
Proof: browser - at 390 × 844 with scripts disabled, open `/`, save `captures/41-abertura.running.png`
Proof: run e2e | ✓ [phone] › e2e/install.spec.ts › the launch screen shows until the app renders

**C48** - The app registers no service worker: after Hoje loads `navigator.serviceWorker.getRegistrations()` is empty, and no file under `src/` calls `serviceWorker.register` (AC 48)
Proof: run e2e | ✓ [phone] › e2e/install.spec.ts › no service worker is registered
Proof: run unit | ✓ no source file registers a service worker

### S8 - Isolation, privacy and deploy

**C49** - Tenant A's Hoje, Semana and `/consulta/<an id of tenant B>?dia=<its date>` show none of tenant B's appointments, and the 42-day and week reads return only A's rows: A and B each have an appointment today at 10:00 → A's Hoje has one card with A's patient; B's id → "Consulta não encontrada." (AC 49)
Proof: run e2e | ✓ [phone] › e2e/agenda-isolation.spec.ts › another tenant's appointments never show in the agenda
Proof: run int | ✓ the agenda's reads, 42 days and one week, return only the caller's appointments

**C50** - While the agenda is in use no patient name or phone is in a Fairy URL, in `localStorage` or in `sessionStorage`, and the only places a phone appears outside the page's text are the `tel:` and `wa.me` addresses of C7 (AC 50)
Proof: run e2e | ✓ [phone] › e2e/agenda-isolation.spec.ts › no patient data reaches a Fairy address or the browser's storage
Proof: run e2e | ✓ [desktop] › e2e/agenda-isolation.spec.ts › no patient data reaches a Fairy address or the browser's storage

**C51** - A fake patient name and phone read through `GET /appointments` over 42 days and over one week never appear in the captured logs (AC 51)
Proof: run int | ✓ logging: no patient canary from the agenda's reads reaches the logs

**C52** - The deploy's smoke check gets `/assets/app/manifest.webmanifest` from `fairy.obogoni.dev`, failing on a status that is not `200`, and requires `"name":"Siso"` in it (AC 52)
Proof: run unit | ✓ deploy smoke check gets the manifest named Siso

### Added while deriving

**C53** - The screens that land on the start page still do after it became Hoje: Primeiro uso's "Continuar", Ajustes' "‹ Agenda", and a sign-in on another device (Changes underneath, readers; Workplace AC 2 and 10, Tenant AC 24)
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week
Proof: run e2e | ✓ [desktop] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week
Proof: run e2e | ✓ [phone] › e2e/workplace.spec.ts › Agenda on Ajustes opens the week
Proof: run e2e | ✓ [desktop] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device

**C54** - Each read of the agenda sends exactly the ranges of path hop 3: Hoje `from` yesterday `to` today plus 40 days; Semana `from` Monday `to` Sunday of the shown week; the appointment screen `from` and `to` its `dia`; the desktop page sends the first two (Shape, hop 3)
Proof: run e2e | ✓ [phone] › e2e/agenda-isolation.spec.ts › each view reads the range the plan gives it
Proof: run e2e | ✓ [desktop] › e2e/agenda-isolation.spec.ts › each view reads the range the plan gives it

**C55** - A `401` from a read of the agenda shows Entrar, never the failure screen or a free day (Tenant AC 20; the agenda's reads go through the query cache)
Proof: run e2e | ✓ [phone] › e2e/agenda-isolation.spec.ts › a session that ended while the agenda refreshes shows Entrar

**C56** - `docs/conventions/framework.md` names the `/assets/app/` files as unhashed and the rule that the client refreshes on visibility and never shows a failed refresh as data; `.design/first-version.md` marks Agenda "built in #8" (Changes underneath, docs)
Proof: run unit | ✓ the conventions name the app files and the refresh rule

**C57** - The loader's dots and the failure text are announced once: the `role="status"` region's text is "Carregando sua agenda..." and the failure's heading is "Não foi possível carregar sua agenda" with "Isso não quer dizer que o dia está livre. Confira a conexão e tente de novo." and "Para não te mandar ao lugar errado, o Siso não mostra uma agenda antiga quando não consegue atualizar." (captures 38 and 07, texts)
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › a failed read shows the failure and nothing of the agenda
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › while it loads the agenda shows the tooth loader and never a free day

**C58** - Two appointments at the same date and start keep the order `GET /appointments` gives them in "Depois", in the week and in the "Mais cedo" list, whatever order they were inserted in (AC 5, 9 and 18)
Proof: run unit | ✓ hojeView lists the other upcoming appointments under Depois in the order read
Proof: run unit | ✓ weekDays puts each appointment under its own date in the order read

**C59** - With the browser reporting itself offline, a read still runs and fails, so the failure of C37 shows and a paused read never leaves an older agenda or a loader on screen: Hoje shown, the browser offline, the page hidden and shown → the failure screen; "Semana" opened offline on the phone → the failure, no loader; online again, "Tentar de novo" → the agenda (AC 37 and 39; appended from the review of PR #35, F1)
Proof: run e2e | ✓ [phone] › e2e/agenda-reads.spec.ts › with the browser offline a refresh fails and a view opened then fails too
Proof: run e2e | ✓ [desktop] › e2e/agenda-reads.spec.ts › with the browser offline a refresh fails and a view opened then fails too

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /assets/app/manifest.webmanifest` statuses (1) | 200 C44 | - |
| `GET /assets/app/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` statuses (3 files) | `/assets/app/icon-192.png` 200 C44 C45 · `/assets/app/icon-512.png` 200 C44 C45 · `/assets/app/apple-touch-icon.png` 200 C44 C45 | - |
| Landing doors (1) | installed app's identity: manifest C44 · icons C45 · head tags C46 · no service worker C48 | - |
| manifest members (10) | `id` C44 · `name` C44 C52 · `short_name` C44 · `lang` C44 · `display` C44 · `start_url` C44 · `scope` C44 · `theme_color` C44 · `background_color` C44 · `icons` C44 C45 | - |
| head tags (4) | `rel="manifest"` C46 · `rel="apple-touch-icon"` C46 · `theme-color` C46 · `apple-mobile-web-app-title` C46 | - |
| client routes (4) | `/` C1 · `/semana?de=` C22 · `/consulta/<id>?dia=` C24 C27 · any other path C43 | - |
| appointment status rule (4 examples) | at start C3 · one minute before end C3 · at end C3 · across midnight C2 | - |
| Hoje list rule, AC 2 (3 examples) | 23:30/90 at 00:15 C2 · the same at 01:00 C2 · 22:00/60 C2 | - |
| card rule, AC 3 and 4 (4 examples) | one in progress C3 · two in progress C3 · none in progress, first upcoming C4 · same start tie C4 | - |
| Hoje states (5) | cards and Depois C3 C5 · Próxima card C4 · Dia livre C10 · day over C12 · Mais cedo fold C8 C9 | - |
| contact addresses, AC 7 (3 examples) | mobile tel C7 · mobile wa.me C7 · landline tel C7 | - |
| Mais cedo line, AC 8 (2 examples) | one C8 · several C8 | - |
| Próxima line, AC 11 (4 examples) | tomorrow C11 · 10 December C11 · nothing in 40 days C11 · 41 days ahead C11 | - |
| week days rule, AC 17 (2 examples) | only Sunday booked C17 · Sunday empty C17 | - |
| week label, AC 21 (3 examples) | two months C21 · one month C21 · across the year C21 | - |
| `de` rule, AC 22 (4 examples) | a Thursday C22 · a Sunday C22 · `2026-02-30` C22 · absent C16 | - |
| not found, AC 27 (5 examples) | another tenant's id C49 · wrong `dia` C27 · random id C27 · no `dia` C27 · `dia=2026-02-30` C27 | - |
| failure causes, AC 37 (6) | appointments 500 C37 · no answer 15 s C37 · workplaces fail C37 · settings fail C37 · desktop week read fails C37 · browser offline C59 | - |
| view states (4) | loading C35 · shown C1 C16 C28 · refreshing C39 · failed C37 | - |
| landing of a booking, AC 40 (3 examples) | today C40 · tomorrow this week C40 · another week C40 | - |
| read ranges (3) | Hoje 42 days C54 C11 · week C54 · appointment's day C54 | - |
| source controls: `04-hoje.png`, minus "Cancelados (1)" per AD-013 (11) | Ajustes C28 · tab "Hoje" C16 · tab "Semana" C16 · card name C13 · "Ligar" C7 · "WhatsApp" C7 · row name C13 · call icon C6 C7 · WhatsApp icon C6 C7 · "Ver" C9 · "+ Agendar" C14 | - |
| source controls: `05-semana.png` (6) | "Semana anterior" C22 · "Próxima semana" C22 · tab "Hoje" C16 · tab "Semana" C16 · appointment row C23 · "+ Agendar" C14 | - |
| source controls: `06-dia-livre.png` (1) | "Agendar consulta" C14 | - |
| source controls: `07-erro-carregar.png` (1) | "Tentar de novo" C38 | - |
| source controls: `08-consulta.png`, minus the four actions per AD-013 (3) | back link C26 · "Ligar" C25 · "WhatsApp" C25 | - |
| source controls: `20-desktop-semana.png`, minus "Cancelados" per AD-010 (11) | logo C28 · switch "Hoje" C32 · switch "Semana" C32 · "Semana anterior" C32 C22 · "Próxima semana" C32 C22 · "+ Agendar" C14 · Ajustes C28 · card name C13 · "Ligar" and "WhatsApp" on the card C29 · "Depois, hoje" name C13 · week card C23 | - |
| source controls: `24-desktop-dia-livre.png` (1) | "Agendar consulta" C14 | - |
| source controls: `25-desktop-erro-carregar.png` (1) | "Tentar de novo" C38 | - |
| source controls: `26-desktop-consulta.png`, minus the four actions per AD-013 (5) | back link C33 · Escape C33 · dimmed page C33 · "Ligar" C24 · "WhatsApp" C24 | - |
| captures with no control (5) | `38-carregando.png` C35 · `39-desktop-carregando.png` C35 · `41-abertura.png` C47 · `40-tela-inicial.png` C44 · `42-icone-app.png` C45 | - |
| widths (5) | 390 C1 · 767 C34 · 768 C34 · 800 C34 · 1440 C28 | - |
| startup config: static files under `/assets/` (2 assemblies) | built app behind `scripts/e2e-server.mjs` C44 · test harness C44 (int) | - |

## Swept

- validation: C22 (`de`), C27 (`dia` and the id), C43 (`?dia=` on `/`); the range limits of `GET /appointments` are existing - `appointmentsQuerySchema` (appointment.int.test.ts), and C11 and C54 keep the read at 42 days
- failure modes: C37 (500, no answer in 15 s, each of the three reads), C38, C39 (a failed refresh), C55 (401)
- idempotency: n/a - the slice only reads; a repeated read changes nothing
- authorization: C49 (tenant isolation at the screen and at the read), C55; the manifest and icons are public by design (Surface, "anyone") C44; throttling n/a - reads behind a session, static files behind Cloudflare's cache
- concurrency: C39 (a refresh in flight keeps the screen; its failure replaces it), C38 (retry while loading); C15 (the clock ticks while a read is in flight)
- data lifecycle: C50 (nothing kept in the browser's storage), C39 (never data older than the last attempt); what was booked comes back unchanged C40
- dependency failure: C37, C39, C59; existing - `ProblemFilter` maps an unreachable database to `503` (errors.int.test.ts)
- state transitions: C35, C37, C38, C39 (Loading, Shown, Refreshing, Failed of the plan's state diagram), C15 (Shown to Shown every 30 s)
- observability: C51; C52 (the deploy's smoke check); existing - the request line logs route patterns only (logging.int.test.ts)

## Handoff

- **Settled mid-build:** criterion 34's 160 px column minimum cut a 7-day week off at 1440 px, against capture 20 (columns about 140 px, no scroll); asked "Which minimum should the columns use?" - user chose "140 px (Recommended)" (2026-12-04, AD-021); plan criterion 34 and C34 now say 140 px; the gate refuses captures 40 and 42 for having no `.running.png` - they draw a phone's home screen and the icon sheet, not a screen of the app, and C44 and C45 prove them by test; asked "How should I close this?" - user chose "Open the PR, state it (Recommended)" (2026-12-04)
- **Dispatched:** Verifier at `0611199` (returned: FAIL, 5 findings, all tests looser than their criterion); screens round 1 at `0611199` (returned: 12 match); screens round 2 at `84cb5ce` (returned: 12 match, no regression)
- **Boundary:** C1-C58 closed at `84cb5ce`, proofs 132/132; the Verifier's five findings closed there, all in tests; the review of PR #35 (F1-F6) closed at `20aa708` with C59 appended, proofs 134/134 - `agenda.spec.ts` split into six files, so each e2e proof names its new file
- **Abandoned:** none
- **Walked:** built app on :3200 against the mock issuer (`scripts/e2e-server.mjs`), Chromium launched with `--lang=pt-BR`, locale `pt-BR`, zone `America/Sao_Paulo`, at 390 × 844 and 1440 × 900, scale 2, reduced motion on except for the two loader pictures. Signed in as a new invited dentist, named "Clínica Bela Vista" on Primeiro uso → the agenda at `/`; added "Odonto Centro" and "Consultório Jardins" and booked the captures' week (30 November to 6 December 2026) through the API. Phone, clock at Monday 30 November 10:20: `/` → `04-hoje.running.png` (Carlos Lima "Agora", three under "Depois", "Mais cedo: 08:30 Ana Souza"); tab "Semana" → `05-semana.running.png`; tab "Hoje", then the name "Juliana Rocha" → `08-consulta.running.png`; with `GET /appointments` held, `/` → `38-carregando.running.png`, the loop held at 0.7 s, the frame the capture shows; clock at Wednesday 2 December 07:42, `/` → `06-dia-livre.running.png`; with `GET /appointments` answering 500, `/` → `07-erro-carregar.running.png`. Desktop, the same steps: `/` → `20-desktop-semana.running.png`; the week card "Juliana Rocha" → `26-desktop-consulta.running.png`; held read → `39-desktop-carregando.running.png`; Wednesday → `24-desktop-dia-livre.running.png`; 500 → `25-desktop-erro-carregar.running.png`. With scripts disabled at 390 × 844, `/` → `41-abertura.running.png`. Seen beside the captures: they match but for "Cancelados" (AD-010, AD-013) and the appointment screen's four actions (AD-013); the app's bundled Nunito sets text a fraction wider than the canvas's web font, so "Paulo Mendes" takes two lines on its week card at 1440 px
