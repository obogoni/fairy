# agenda proofs

**HEAD**: 20aa708
**Tree**: clean
**Shell**: /bin/sh
**Result**: 134 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser - at 390 × 844 with the capture's workplaces and appointments and the clock at 30 November 2026 10:20 ` | pass |
| C1 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the date line of the tenant's zone, the title and t` | pass |
| C1 | `run unit / ✓ nowIn reads the date and clock time in the tenant's zone` | pass |
| C2 | `run unit / ✓ hojeView lists today plus yesterday's appointments still in progress` | pass |
| C2 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › yesterday's appointment still running is on Hoje until it ends` | pass |
| C3 | `run unit / ✓ statusOf is in progress from the start and ended at the end time` | pass |
| C3 | `run unit / ✓ hojeView makes a card of every appointment in progress, in start order` | pass |
| C3 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo` | pass |
| C4 | `run unit / ✓ hojeView gives the card to the first upcoming appointment when nothing is in progress` | pass |
| C4 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › with nothing in progress the next appointment is the card with` | pass |
| C5 | `run unit / ✓ hojeView lists the other upcoming appointments under Depois in the order read` | pass |
| C5 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo` | pass |
| C5 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › with nothing in progress the next appointment is the card with` | pass |
| C6 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo` | pass |
| C6 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › a card without a phone reads sem telefone` | pass |
| C7 | `run unit / ✓ contactLinks builds the tel and wa.me addresses from the stored digits` | pass |
| C7 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo` | pass |
| C8 | `run unit / ✓ earlierLine names one ended appointment and counts several` | pass |
| C8 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo` | pass |
| C9 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › Ver lists the ended appointments and Ocultar folds them` | pass |
| C10 | `browser - at 390 × 844 with the clock at 2 December 2026 07:42 in São Paulo, no appointment that day and Tiago` | pass |
| C10 | `run unit / ✓ hojeView says the day is free only with nothing today and nothing running from yesterday` | pass |
| C10 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › a free day shows Dia livre, the next appointment and when the ` | pass |
| C11 | `run unit / ✓ nextLine names the first appointment after today within 40 days` | pass |
| C11 | `run unit / ✓ hojeRange reads from yesterday to 40 days after today` | pass |
| C11 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › a free day shows Dia livre, the next appointment and when the ` | pass |
| C11 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › Dia livre with nothing ahead shows no Próxima line` | pass |
| C12 | `run unit / ✓ hojeView says the day is over once every appointment has ended` | pass |
| C12 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › once every appointment has ended Hoje says so` | pass |
| C13 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › a patient name on Hoje opens the appointment` | pass |
| C13 | `run e2e / ✓ [desktop] › e2e/agenda-hoje.spec.ts › a patient name on Hoje opens the appointment` | pass |
| C14 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › Agendar from the agenda opens the form with Hoje selected` | pass |
| C14 | `run e2e / ✓ [desktop] › e2e/agenda-hoje.spec.ts › Agendar from the agenda opens the form with Hoje selected` | pass |
| C15 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › the clock moves Próxima to Agora and folds an ended one withou` | pass |
| C15 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › a new day reads the appointments again` | pass |
| C16 | `browser - at 390 × 844 with the capture's week and the clock at 30 November 2026 10:20 in São Paulo, use "Sema` | pass |
| C16 | `run e2e / ✓ [phone] › e2e/agenda-semana.spec.ts › the tabs switch between Hoje and Semana and a swipe does not` | pass |
| C17 | `run unit / ✓ weekDays shows Monday to Saturday, and Sunday only with an appointment` | pass |
| C17 | `run e2e / ✓ [phone] › e2e/agenda-semana.spec.ts › the week shows Sunday only when it has an appointment` | pass |
| C17 | `run e2e / ✓ [desktop] › e2e/agenda-semana.spec.ts › the week shows Sunday only when it has an appointment` | pass |
| C18 | `run unit / ✓ weekDays puts each appointment under its own date in the order read` | pass |
| C18 | `run e2e / ✓ [phone] › e2e/agenda-semana.spec.ts › Semana lists every workplace's appointments under their days` | pass |
| C19 | `run e2e / ✓ [phone] › e2e/agenda-semana.spec.ts › Semana lists every workplace's appointments under their days` | pass |
| C20 | `run unit / ✓ weekDays marks the appointment in progress and the ended ones` | pass |
| C20 | `run e2e / ✓ [phone] › e2e/agenda-semana.spec.ts › Semana lists every workplace's appointments under their days` | pass |
| C21 | `run unit / ✓ weekLabel gives Monday and Saturday, naming a shared month once` | pass |
| C21 | `run e2e / ✓ [phone] › e2e/agenda-semana.spec.ts › the week label gives its Monday and Saturday` | pass |
| C21 | `run e2e / ✓ [desktop] › e2e/agenda-semana.spec.ts › the week label gives its Monday and Saturday` | pass |
| C22 | `run unit / ✓ weekStart finds the Monday of a date and refuses what is not a date` | pass |
| C22 | `run e2e / ✓ [phone] › e2e/agenda-semana.spec.ts › the week arrows move seven days and de opens its week` | pass |
| C22 | `run e2e / ✓ [desktop] › e2e/agenda-semana.spec.ts › the week arrows move seven days and de opens its week` | pass |
| C23 | `run e2e / ✓ [phone] › e2e/agenda-semana.spec.ts › an appointment in the week opens its screen` | pass |
| C23 | `run e2e / ✓ [desktop] › e2e/agenda-semana.spec.ts › an appointment in the week opens its screen` | pass |
| C24 | `browser - at 390 × 844 with the clock at 30 November 2026 10:20 in São Paulo, open Juliana Rocha from Hoje, sa` | pass |
| C24 | `run unit / ✓ appointmentLine reads the weekday, the date, the range and the length` | pass |
| C24 | `run e2e / ✓ [phone] › e2e/agenda-consulta.spec.ts › the appointment screen shows the place, the patient, the t` | pass |
| C24 | `run e2e / ✓ [desktop] › e2e/agenda-consulta.spec.ts › the appointment screen shows the place, the patient, the` | pass |
| C25 | `run e2e / ✓ [phone] › e2e/agenda-consulta.spec.ts › the appointment screen shows the place, the patient, the t` | pass |
| C25 | `run e2e / ✓ [phone] › e2e/agenda-consulta.spec.ts › an appointment without a phone shows sem telefone and no l` | pass |
| C26 | `run unit / ✓ backLink leads to Hoje for today and to the appointment's week otherwise` | pass |
| C26 | `run e2e / ✓ [phone] › e2e/agenda-consulta.spec.ts › the back link reads Hoje for today and Semana for another ` | pass |
| C27 | `run e2e / ✓ [phone] › e2e/agenda-consulta.spec.ts › an appointment that is not there says Consulta não encontr` | pass |
| C27 | `run e2e / ✓ [desktop] › e2e/agenda-consulta.spec.ts › an appointment that is not there says Consulta não encon` | pass |
| C28 | `browser - at 1440 × 900 with the capture's week and the clock at 30 November 2026 10:20 in São Paulo, open /, ` | pass |
| C28 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › the desktop shows the header, today on the left and the w` | pass |
| C28 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › the header offers Agendar and never Cancelados` | pass |
| C28 | `run e2e / ✓ [phone] › e2e/agenda-desktop.spec.ts › the header offers Agendar and never Cancelados` | pass |
| C29 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › the desktop shows the header, today on the left and the w` | pass |
| C29 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › once every appointment has ended the left panel says so` | pass |
| C30 | `browser - at 1440 × 900 with the capture's week and the clock at 2 December 2026 07:42 in São Paulo, open /, s` | pass |
| C30 | `run e2e / ✓ [desktop] › e2e/agenda-hoje.spec.ts › a free day shows Dia livre, the next appointment and when th` | pass |
| C31 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › the desktop shows the header, today on the left and the w` | pass |
| C32 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › the switch keeps Semana selected and Hoje returns to this` | pass |
| C33 | `browser - at 1440 × 900 with the capture's week and the clock at 30 November 2026 10:20 in São Paulo, open Jul` | pass |
| C33 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › the side panel shows the appointment's week behind it and` | pass |
| C34 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › a narrow desktop scrolls the week sideways, not the page` | pass |
| C34 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › 767 px is the phone layout and 768 px the desktop one` | pass |
| C35 | `browser - with GET /appointments held, the clock at 30 November 2026 10:20 in São Paulo, open / at 390 × 844 a` | pass |
| C35 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › while it loads the agenda shows the tooth loader and never a ` | pass |
| C35 | `run e2e / ✓ [desktop] › e2e/agenda-reads.spec.ts › while it loads the agenda shows the tooth loader and never ` | pass |
| C36 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › the loader loops in 1.6 seconds and stands still under reduce` | pass |
| C37 | `browser - with GET /appointments answering 500 and the clock at 2 December 2026 07:42 in São Paulo, open / at ` | pass |
| C37 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › a failed read shows the failure and nothing of the agenda` | pass |
| C37 | `run e2e / ✓ [desktop] › e2e/agenda-reads.spec.ts › a failed read shows the failure and nothing of the agenda` | pass |
| C37 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › a read with no answer for 15 seconds shows the failure` | pass |
| C37 | `run e2e / ✓ [desktop] › e2e/agenda-reads.spec.ts › on the desktop a failed week read fails the whole page` | pass |
| C38 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › Tentar de novo shows the loader, reads again and shows the ag` | pass |
| C38 | `run e2e / ✓ [desktop] › e2e/agenda-reads.spec.ts › Tentar de novo shows the loader, reads again and shows the ` | pass |
| C39 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › coming back to the page reads again and a failed refresh repl` | pass |
| C39 | `run e2e / ✓ [desktop] › e2e/agenda-reads.spec.ts › coming back to the page reads again and a failed refresh re` | pass |
| C39 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › opening a view again repeats its reads` | pass |
| C40 | `run unit / ✓ agendaPath is Hoje for today and the week of the date otherwise` | pass |
| C40 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Salvar books and shows the agenda where the booking is` | pass |
| C40 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › Salvar books and shows the agenda where the booking is` | pass |
| C40 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appointme` | pass |
| C41 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Fechar discards the draft and returns to where the form was op` | pass |
| C41 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › Fechar discards the draft and returns to where the form was ` | pass |
| C42 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › the booking dialog sits over the agenda page` | pass |
| C43 | `run e2e / ✓ [phone] › e2e/agenda-hoje.spec.ts › dia on the start page is ignored and an unknown path shows Hoj` | pass |
| C43 | `run unit / ✓ the day list of AD-009 is gone from the source` | pass |
| C44 | `run e2e / ✓ [phone] › e2e/install.spec.ts › the manifest and its icons are served as door 1 says` | pass |
| C44 | `run unit / ✓ the manifest in the source is door 1's literal` | pass |
| C44 | `run int / ✓ a web manifest under /assets/app/ is served as application/manifest+json` | pass |
| C45 | `run unit / ✓ the app icons are the design's files, byte for byte, at 192, 512 and 180 px` | pass |
| C45 | `run e2e / ✓ [phone] › e2e/install.spec.ts › the manifest and its icons are served as door 1 says` | pass |
| C46 | `run e2e / ✓ [phone] › e2e/install.spec.ts › index.html carries the manifest, the touch icon, the theme colour ` | pass |
| C47 | `browser - at 390 × 844 with scripts disabled, open /, save captures/41-abertura.running.png` | pass |
| C47 | `run e2e / ✓ [phone] › e2e/install.spec.ts › the launch screen shows until the app renders` | pass |
| C48 | `run e2e / ✓ [phone] › e2e/install.spec.ts › no service worker is registered` | pass |
| C48 | `run unit / ✓ no source file registers a service worker` | pass |
| C49 | `run e2e / ✓ [phone] › e2e/agenda-isolation.spec.ts › another tenant's appointments never show in the agenda` | pass |
| C49 | `run int / ✓ the agenda's reads, 42 days and one week, return only the caller's appointments` | pass |
| C50 | `run e2e / ✓ [phone] › e2e/agenda-isolation.spec.ts › no patient data reaches a Fairy address or the browser's ` | pass |
| C50 | `run e2e / ✓ [desktop] › e2e/agenda-isolation.spec.ts › no patient data reaches a Fairy address or the browser'` | pass |
| C51 | `run int / ✓ logging: no patient canary from the agenda's reads reaches the logs` | pass |
| C52 | `run unit / ✓ deploy smoke check gets the manifest named Siso` | pass |
| C53 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week` | pass |
| C53 | `run e2e / ✓ [desktop] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week` | pass |
| C53 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Agenda on Ajustes opens the week` | pass |
| C53 | `run e2e / ✓ [desktop] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device` | pass |
| C54 | `run e2e / ✓ [phone] › e2e/agenda-isolation.spec.ts › each view reads the range the plan gives it` | pass |
| C54 | `run e2e / ✓ [desktop] › e2e/agenda-isolation.spec.ts › each view reads the range the plan gives it` | pass |
| C55 | `run e2e / ✓ [phone] › e2e/agenda-isolation.spec.ts › a session that ended while the agenda refreshes shows Ent` | pass |
| C56 | `run unit / ✓ the conventions name the app files and the refresh rule` | pass |
| C57 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › a failed read shows the failure and nothing of the agenda` | pass |
| C57 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › while it loads the agenda shows the tooth loader and never a ` | pass |
| C58 | `run unit / ✓ hojeView lists the other upcoming appointments under Depois in the order read` | pass |
| C58 | `run unit / ✓ weekDays puts each appointment under its own date in the order read` | pass |
| C59 | `run e2e / ✓ [phone] › e2e/agenda-reads.spec.ts › with the browser offline a refresh fails and a view opened th` | pass |
| C59 | `run e2e / ✓ [desktop] › e2e/agenda-reads.spec.ts › with the browser offline a refresh fails and a view opened ` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm build` | pass |

## Output

`Run e2e` - exit 0

```
  ✓  189 [desktop] › tests/e2e/workplace.spec.ts:415:1 › a failed setting goes back and says so (891ms)
  ✓  190 [desktop] › tests/e2e/appointment.spec.ts:662:1 › signing in again brings the form back for the same dentist (3.1s)
  ✓  191 [desktop] › tests/e2e/appointment.spec.ts:712:1 › another dentist signing in in the tab gets an empty form (1.9s)
  ✓  192 [desktop] › tests/e2e/appointment.spec.ts:732:1 › Sair de todos os aparelhos forgets the draft (1.2s)

  32 skipped
  160 passed (2.1m)
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ nest build && vite build --config vite.config.mts
[WebServer] $ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`Run unit` - exit 0

```
 ✓ |unit| tests/repo/ci-workflow.test.ts > ci workflow runs the eight gates on pull requests 7ms
 ✓ |unit| src/shared/workplace.test.ts > workplaceColor follows the fixed palette by creation position 5ms
 ✓ |unit| src/shared/workplace.test.ts > normaliseWorkplaceName > trims and collapses inner whitespace 1ms
 ✓ |unit| src/shared/workplace.test.ts > normaliseWorkplaceName > composes accents and drops invisible format characters 1ms
 ✓ |unit| src/shared/workplace.test.ts > normaliseTypedName drops control characters and keeps tabs as spaces 1ms
 ✓ |unit| src/client/features/workplace/settings-options.test.ts > settings options map each label to its stored value 9ms
 ✓ |unit| src/shared/appointment.test.ts > normalisePhone keeps 10 or 11 digits with an area code 5ms

 Test Files  17 passed (17)
      Tests  57 passed (57)
   Start at  06:57:40
   Duration  1.77s (tests 41%, import 35%, transform 18%, worker 5%)

    Isolate  17 workers spawned · ~463ms startup each (spawn + environment, per file)
             at least ~253ms faster with isolate: false — reuses workers across files instead of one per file
```

`Run int` - exit 0

```
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: validation errors list paths and codes without values 7ms
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: other client errors answer bad_request, malformed JSON validation_error 9ms
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: unknown routes answer 404 not_found 3ms

 Test Files  13 passed (13)
      Tests  102 passed (102)
   Start at  06:57:43
   Duration  30.29s (tests 60%, import 39%, transform 1%)

 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy
```
