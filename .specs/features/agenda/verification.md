# Agenda verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 0611199
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `agenda.spec.ts` `Hoje shows the date line of the tenant's zone, the title and the tabs`; `rules.test.ts` `nowIn reads the date and clock time in the tenant's zone` | no - the unit test holds the zone rule, but the e2e runs with the browser in the tenant's own zone (host `America/Sao_Paulo`, no `timezoneId`), so a date line read from the browser's zone passes too |
| C2 | `rules.test.ts` `hojeView lists today plus yesterday's appointments still in progress`; `agenda.spec.ts` `yesterday's appointment still running is on Hoje until it ends` | yes |
| C3 | `rules.test.ts` `statusOf is in progress from the start and ended at the end time`, `hojeView makes a card of every appointment in progress, in start order`; `agenda.spec.ts` `Hoje shows the card in progress, Depois and Mais cedo` | yes |
| C4 | `rules.test.ts` `hojeView gives the card to the first upcoming appointment when nothing is in progress`; `agenda.spec.ts` `with nothing in progress the next appointment is the card with Próxima` | yes |
| C5 | `rules.test.ts` `hojeView lists the other upcoming appointments under Depois in the order read`; `agenda.spec.ts` `Hoje shows the card in progress, Depois and Mais cedo`, `with nothing in progress the next appointment is the card with Próxima` | yes |
| C6 | `agenda.spec.ts` `Hoje shows the card in progress, Depois and Mais cedo`, `a card without a phone reads sem telefone` | yes |
| C7 | `rules.test.ts` `contactLinks builds the tel and wa.me addresses from the stored digits`; `agenda.spec.ts` `Hoje shows the card in progress, Depois and Mais cedo` | yes |
| C8 | `rules.test.ts` `earlierLine names one ended appointment and counts several`; `agenda.spec.ts` `Hoje shows the card in progress, Depois and Mais cedo` | yes |
| C9 | `agenda.spec.ts` `Ver lists the ended appointments and Ocultar folds them` | yes |
| C10 | `rules.test.ts` `hojeView says the day is free only with nothing today and nothing running from yesterday`; `agenda.spec.ts` `a free day shows Dia livre, the next appointment and when the agenda was read` | yes |
| C11 | `rules.test.ts` `nextLine names the first appointment after today within 40 days`, `hojeRange reads from yesterday to 40 days after today`; `agenda.spec.ts` `a free day shows Dia livre, the next appointment and when the agenda was read`, `Dia livre with nothing ahead shows no Próxima line` | no - the "Próxima" line holds; "Agenda atualizada às HH:MM" is asserted under a fixed clock, where the time of the last read and the current time are the same, and in the browser's own zone |
| C12 | `rules.test.ts` `hojeView says the day is over once every appointment has ended`; `agenda.spec.ts` `once every appointment has ended Hoje says so` | yes |
| C13 | `agenda.spec.ts` `a patient name on Hoje opens the appointment` (phone, desktop) | yes |
| C14 | `agenda.spec.ts` `Agendar from the agenda opens the form with Hoje selected` (phone, desktop) | yes |
| C15 | `agenda.spec.ts` `the clock moves Próxima to Agora and folds an ended one without a request`, `a new day reads the appointments again` | no - the clock jumps 10 min 30 s in one step, so any re-read interval up to 10.5 minutes passes; 30 seconds is not asserted |
| C16 | `agenda.spec.ts` `the tabs switch between Hoje and Semana and a swipe does nothing` | yes |
| C17 | `rules.test.ts` `weekDays shows Monday to Saturday, and Sunday only with an appointment`; `agenda.spec.ts` `the week shows Sunday only when it has an appointment` (phone, desktop) | yes |
| C18 | `rules.test.ts` `weekDays puts each appointment under its own date in the order read`; `agenda.spec.ts` `Semana lists every workplace's appointments under their days` | yes |
| C19 | `agenda.spec.ts` `Semana lists every workplace's appointments under their days` | yes |
| C20 | `rules.test.ts` `weekDays marks the appointment in progress and the ended ones`; `agenda.spec.ts` `Semana lists every workplace's appointments under their days` | yes |
| C21 | `rules.test.ts` `weekLabel gives Monday and Saturday, naming a shared month once`; `agenda.spec.ts` `the week label gives its Monday and Saturday` (phone, desktop) | yes |
| C22 | `rules.test.ts` `weekStart finds the Monday of a date and refuses what is not a date`; `agenda.spec.ts` `the week arrows move seven days and de opens its week` (phone, desktop) | yes |
| C23 | `agenda.spec.ts` `an appointment in the week opens its screen` (phone, desktop) | yes |
| C24 | `rules.test.ts` `appointmentLine reads the weekday, the date, the range and the length`; `agenda.spec.ts` `the appointment screen shows the place, the patient, the time and the phone` (phone, desktop) | yes |
| C25 | `agenda.spec.ts` `the appointment screen shows the place, the patient, the time and the phone`, `an appointment without a phone shows sem telefone and no links` | yes |
| C26 | `rules.test.ts` `backLink leads to Hoje for today and to the appointment's week otherwise`; `agenda.spec.ts` `the back link reads Hoje for today and Semana for another day` | yes |
| C27 | `agenda.spec.ts` `an appointment that is not there says Consulta não encontrada` (phone, desktop) | yes |
| C28 | `agenda.spec.ts` `the desktop shows the header, today on the left and the week on the right`, `the header offers Agendar and never Cancelados` (desktop, phone) | yes |
| C29 | `agenda.spec.ts` `the desktop shows the header, today on the left and the week on the right`, `once every appointment has ended the left panel says so` | yes |
| C30 | `agenda.spec.ts` `a free day shows Dia livre, the next appointment and when the agenda was read` (desktop) | yes - "Agenda atualizada" carries C11's gap |
| C31 | `agenda.spec.ts` `the desktop shows the header, today on the left and the week on the right` | yes - "greyed" is asserted by the class `desk__card--ended`, not by the colour as on the phone |
| C32 | `agenda.spec.ts` `the switch keeps Semana selected and Hoje returns to this week` | yes |
| C33 | `agenda.spec.ts` `the side panel shows the appointment's week behind it and closes three ways` | yes |
| C34 | `agenda.spec.ts` `a narrow desktop scrolls the week sideways, not the page`, `767 px is the phone layout and 768 px the desktop one` | yes |
| C35 | `agenda.spec.ts` `while it loads the agenda shows the tooth loader and never a free day` (phone, desktop) | yes - for Hoje and Semana; the phone's appointment screen is not opened |
| C36 | `agenda.spec.ts` `the loader loops in 1.6 seconds and stands still under reduced motion` | yes |
| C37 | `agenda.spec.ts` `a failed read shows the failure and nothing of the agenda` (phone, desktop), `a read with no answer for 15 seconds shows the failure`, `on the desktop a failed week read fails the whole page` | no - the five causes hold; the 15 seconds are bounded only between 11 s and 15.5 s, so a 12 second timeout passes |
| C38 | `agenda.spec.ts` `Tentar de novo shows the loader, reads again and shows the agenda` (phone, desktop) | yes |
| C39 | `agenda.spec.ts` `coming back to the page reads again and a failed refresh replaces the agenda` (phone, desktop), `opening a view again repeats its reads` | yes |
| C40 | `rules.test.ts` `agendaPath is Hoje for today and the week of the date otherwise`; `appointment.spec.ts` `Salvar books and shows the agenda where the booking is` (phone, desktop), `a repeated submission shows Já salvo with the stored appointment` | yes |
| C41 | `appointment.spec.ts` `Fechar discards the draft and returns to where the form was opened` (phone, desktop) | yes |
| C42 | `appointment.spec.ts` `the booking dialog sits over the agenda page` | yes |
| C43 | `agenda.spec.ts` `dia on the start page is ignored and an unknown path shows Hoje`; `agenda-slice.test.ts` `the day list of AD-009 is gone from the source` | yes |
| C44 | `install.spec.ts` `the manifest and its icons are served as door 1 says`; `agenda-slice.test.ts` `the manifest in the source is door 1's literal`; `spa.int.test.ts` `a web manifest under /assets/app/ is served as application/manifest+json` | yes |
| C45 | `agenda-slice.test.ts` `the app icons are the design's files, byte for byte, at 192, 512 and 180 px`; `install.spec.ts` `the manifest and its icons are served as door 1 says` | yes |
| C46 | `install.spec.ts` `index.html carries the manifest, the touch icon, the theme colour and the app title` | yes |
| C47 | `install.spec.ts` `the launch screen shows until the app renders` | yes |
| C48 | `install.spec.ts` `no service worker is registered`; `agenda-slice.test.ts` `no source file registers a service worker` | yes |
| C49 | `agenda.spec.ts` `another tenant's appointments never show in the agenda`; `appointment.int.test.ts` `the agenda's reads, 42 days and one week, return only the caller's appointments` | yes |
| C50 | `agenda.spec.ts` `no patient data reaches a Fairy address or the browser's storage` (phone, desktop) | yes |
| C51 | `logging.int.test.ts` `logging: no patient canary from the agenda's reads reaches the logs` | yes |
| C52 | `agenda-slice.test.ts` `deploy smoke check gets the manifest named Siso` | yes |
| C53 | `workplace.spec.ts` `Continuar saves the first workplace and opens the week` (phone, desktop), `Agenda on Ajustes opens the week`; `sessions.spec.ts` `Sair de todos os aparelhos signs out every device` | yes |
| C54 | `agenda.spec.ts` `each view reads the range the plan gives it` (phone, desktop) | yes |
| C55 | `agenda.spec.ts` `a session that ended while the agenda refreshes shows Entrar` | yes |
| C56 | `agenda-slice.test.ts` `the conventions name the app files and the refresh rule` | yes |
| C57 | `agenda.spec.ts` `a failed read shows the failure and nothing of the agenda`, `while it loads the agenda shows the tooth loader and never a free day` | yes |
| C58 | `rules.test.ts` `hojeView lists the other upcoming appointments under Depois in the order read`, `weekDays puts each appointment under its own date in the order read` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| At the screen, nothing in this run tells the tenant's zone from the browser's: a date line, "now" or "Agenda atualizada às" read from the browser's zone passes every e2e test (C1, C11, C15) | `playwright.config.ts` sets no `timezoneId`; the host that produced `proofs.md` is `America/Sao_Paulo`, the zone of every e2e tenant. Only `rules.test.ts` `nowIn` uses another zone (Noronha), below the screen | set `timezoneId` for both projects to a zone that is not the tenant's (e.g. `Asia/Tokyo`), so `tests/e2e/agenda.spec.ts:172` and the "Agenda atualizada às 07:42" assertions fail when the browser's zone is used | `84cb5ce` - e2e runs in `Asia/Tokyo`; C1, C11, C15 |
| "Now" re-read at least every 30 seconds is not asserted; an interval of up to 10.5 minutes passes (C15) | `tests/e2e/agenda.spec.ts:529` - `page.clock.fastForward('10:30')` fires the timer once whatever its period; the code's 15 s (`use-agenda.ts:27`) is right but unheld | start the clock at 09:59:45, `fastForward(30_000)`, and expect "Agora" with no request | `84cb5ce` - C15's test stops at 09:59:45 and moves 30 s |
| The 15 second no-answer bound is held only between 11 s and 15.5 s; a 12 second timeout passes (C37) | `tests/e2e/agenda.spec.ts:1343-1348` - loader asserted at 11 s, failure at 15.5 s | assert the loader still shows at 14.5 s, then the failure after one more second | `84cb5ce` - C37's test holds the loader at 14.4 s and the failure at 15.4 s |
| "Agenda atualizada às HH:MM" is not shown to be the time of the last successful read: printing the current time passes (C11, C12, C30) | every assertion (`agenda.spec.ts:392`, `:405`, `:417`, `:453`, `:1019`) runs under `setFixedTime`, where the read's time and the current time are equal | in a running-clock test read at 07:42, `fastForward` some minutes with no request and expect "07:42" still; then hide and show the page and expect the new time | `84cb5ce` - C11's test moves the clock 5 min with no read, then reads again |
| The phone's appointment screen has its own loading and failure branch that no test opens: a failed or held day read that showed "Consulta não encontrada." would pass every test (AC 35, 37, 39 say "a view") | `phone.tsx:136-142` and `:489-510` (`PhoneWaiting` for `consulta`, `ConsultaOfDay`); the held loop at `agenda.spec.ts:1216` and the failed reads at `:1307-1325` open only `/` and `/semana` | on the phone add `/consulta/<id>?dia=2026-11-30` to the held loop and to the 500 case, expecting the loader, then the failure, and never "Consulta não encontrada." | `84cb5ce` - C35 and C37's tests open the phone's appointment screen held and failed |
