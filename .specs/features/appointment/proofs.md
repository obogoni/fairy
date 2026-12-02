# appointment proofs

**HEAD**: fa8e6e7
**Tree**: clean
**Shell**: /bin/sh
**Result**: 79 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › the day list shows today's appointments in start order` | pass |
| C1 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › the day list shows today's appointments in start order` | pass |
| C2 | `run unit / ✓ todayIn picks the calendar date in the tenant's zone` | pass |
| C3 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › the arrows step one day and dia opens that day` | pass |
| C3 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › the arrows step one day and dia opens that day` | pass |
| C4 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › the day list says when it is loading, empty or could not load` | pass |
| C5 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › the header offers Agendar and never Cancelados` | pass |
| C5 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › the header offers Agendar and never Cancelados` | pass |
| C6 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Agendar from a day opens the form on that day` | pass |
| C7 | `run unit / ✓ parseDay accepts only real calendar dates` | pass |
| C7 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a dia that is not a real date shows today` | pass |
| C8 | `browser - book from the day list at 390 × 844 and 1440 × 900 with the capture's three workplaces, save capture` | pass |
| C8 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Agendar opens Nova consulta with Paciente focused and empty` | pass |
| C8 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › Agendar opens Nova consulta with Paciente focused and empty` | pass |
| C9 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Duração offers five lengths with the tenant's default selected` | pass |
| C10 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Local preselects the last workplace saved in this tab, else th` | pass |
| C11 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Outro dia picks any date and the chip shows it` | pass |
| C11 | `run unit / ✓ dayLabel names yesterday, today, tomorrow and other dates` | pass |
| C12 | `run unit / ✓ summaryLine shows day, time range and place` | pass |
| C13 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Salvar books and shows the day of the booking` | pass |
| C13 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › Salvar books and shows the day of the booking` | pass |
| C14 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Salvar with missing fields sends nothing and says what is miss` | pass |
| C15 | `run unit / ✓ normalisePhone keeps 10 or 11 digits with an area code` | pass |
| C15 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a phone without area code is refused before sending` | pass |
| C16 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a double tap on Salvar sends once` | pass |
| C17 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Fechar discards the draft and returns to the day` | pass |
| C18 | `browser - book Fernanda Dias at 14:30 for 60 min over Marcos Pereira 14:00-15:00 at "Consultório Jardins", at ` | pass |
| C18 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › an overlap shows every collision and saves nothing` | pass |
| C18 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › an overlap shows every collision and saves nothing` | pass |
| C19 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Salvar mesmo assim keeps both appointments` | pass |
| C20 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Voltar e ajustar keeps the form and its submission` | pass |
| C21 | `browser - store Fernanda Dias at 14:30 at "Clínica Bela Vista" under the draft's submission id, then use "Salv` | pass |
| C21 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appointme` | pass |
| C21 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appoint` | pass |
| C22 | `browser - abort the save's request at 390 × 844 and 1440 × 900, save captures/12-nao-confirmado.running.png an` | pass |
| C22 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a save with no answer is never shown as saved` | pass |
| C22 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › a save with no answer is never shown as saved` | pass |
| C23 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Tentar de novo and Voltar ao formulário keep the submission` | pass |
| C24 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a reload keeps the draft and its submission` | pass |
| C25 | `browser - end the session in the database, then use "Salvar", at 390 × 844 and 1440 × 900, save captures/13-se` | pass |
| C25 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a session that ended shows Sua sessão terminou over the form` | pass |
| C25 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › a session that ended shows Sua sessão terminou over the form` | pass |
| C26 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › signing in again brings the form back for the same dentist` | pass |
| C27 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › another dentist signing in in the tab gets an empty form` | pass |
| C28 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Sair de todos os aparelhos forgets the draft` | pass |
| C29 | `run int / ✓ POST /appointments stores a new booking with its name normalised` | pass |
| C30 | `run int / ✓ POST /appointments refuses invalid bodies and stores nothing` | pass |
| C31 | `run int / ✓ POST /appointments refuses a workplace the tenant does not have` | pass |
| C32 | `run int / ✓ POST /appointments answers a repeated submission with the stored appointment` | pass |
| C33 | `run int / ✓ a submission racing itself creates one appointment` | pass |
| C34 | `run int / ✓ POST /appointments warns of overlaps at any workplace and across midnight` | pass |
| C35 | `run int / ✓ GET /appointments returns the tenant's range in date and start order` | pass |
| C36 | `run int / ✓ isolation: tenant A reads only its own appointments` | pass |
| C36 | `run int / ✓ isolation: tenant A cannot write tenant B's appointments or book at B's workplace` | pass |
| C37 | `run int / ✓ schema: every tenant table has RLS enabled and forced` | pass |
| C37 | `run int / ✓ schema: every policy reads the tenant through app_tenant_id` | pass |
| C37 | `run int / ✓ schema: fairy_app holds only the appointment grants it needs` | pass |
| C38 | `run int / ✓ logging: no patient canary from appointments reaches the logs` | pass |
| C39 | `run int / ✓ appointment routes need a session and answer no-store` | pass |
| C40 | `run unit / ✓ deploy smoke check expects appointments to need a session` | pass |
| C41 | `run int / ✓ POST /appointments refuses a form body` | pass |
| C42 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week` | pass |
| C42 | `run e2e / ✓ [desktop] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week` | pass |
| C42 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Agenda on Ajustes opens the week` | pass |
| C43 | `run int / ✓ two different bookings at once: the second sees the first` | pass |
| C44 | `run e2e / ✓ [phone] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device` | pass |
| C44 | `run e2e / ✓ [desktop] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device` | pass |
| C45 | `run int / ✓ schema: fairy_app owns nothing and cannot bypass RLS` | pass |
| C46 | `run int / ✓ names with control characters are stored without them` | pass |
| C46 | `run unit / ✓ normaliseTypedName drops control characters and keeps tabs as spaces` | pass |
| C47 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › Salvar with missing fields sends nothing and says what is miss` | pass |
| C48 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a double tap on Salvar sends once` | pass |
| C49 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a double tap on Salvar sends once` | pass |
| C49 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › a double tap on Salvar sends once` | pass |
| C50 | `run int / ✓ a booking in progress does not hold up a sign-in` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm build` | pass |

## Output

`Run e2e` - exit 0

```
  ✓  103 [desktop] › tests/e2e/workplace.spec.ts:372:1 › Agenda settings offer the four lengths and zones with the defaults (623ms)
  ✓  102 [desktop] › tests/e2e/appointment.spec.ts:896:1 › another dentist signing in in the tab gets an empty form (1.8s)
  ✓  104 [desktop] › tests/e2e/workplace.spec.ts:388:1 › picking a setting saves it at once (771ms)
  ✓  106 [desktop] › tests/e2e/workplace.spec.ts:413:1 › a failed setting goes back and says so (794ms)
  ✓  105 [desktop] › tests/e2e/appointment.spec.ts:916:1 › Sair de todos os aparelhos forgets the draft (1.1s)

  106 passed (52.0s)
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
 ✓ |unit| tests/repo/migrations-roles.test.ts > migrations create roles nologin and hold no password 2ms
 ✓ |unit| src/shared/appointment.test.ts > normalisePhone keeps 10 or 11 digits with an area code 2ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when a new migration is not numbered above the base 301ms
 ✓ |unit| src/client/features/workplace/settings-options.test.ts > settings options map each label to its stored value 3ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate passes when a migration is added 203ms
 ✓ |unit| src/server/metrics/http-metrics.test.ts > http metrics > knownMethod keeps the standard methods 2ms
 ✓ |unit| src/server/metrics/http-metrics.test.ts > http metrics > knownMethod turns anything else into _OTHER 0ms

 Test Files  15 passed (15)
      Tests  31 passed (31)
   Start at  03:37:28
   Duration  1.26s (tests 70%, import 24%, worker 3%, transform 3%)

    Isolate  15 workers spawned · ~105ms startup each (spawn + environment, per file)
             at least ~421ms faster with isolate: false — reuses workers across files instead of one per file
```

`Run int` - exit 0

```
 ✓ |integration| src/server/metrics/metrics.int.test.ts > metrics > metrics: one duration per request, with bounded attributes only 34ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > unknown GET paths fall back to index.html with no-cache 27ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > hashed assets are immutable for a year 4ms

 Test Files  13 passed (13)
      Tests  99 passed (99)
   Start at  03:37:30
   Duration  23.09s (tests 76%, import 24%, transform 1%)

 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy
```
