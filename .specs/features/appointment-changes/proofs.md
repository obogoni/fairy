# appointment-changes proofs

**HEAD**: 0094213
**Tree**: clean
**Shell**: /bin/sh
**Result**: 115 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser - at 390 × 844 with the agenda captures' Monday and the clock at 30 November 2026 10:20 in São Paulo, ` | pass |
| C1 | `run e2e / ✓ [phone] › e2e/changes-consulta.spec.ts › a scheduled appointment offers its four changes` | pass |
| C2 | `browser - at 1440 × 900 with the captures' week and the clock at 30 November 2026 10:20 in São Paulo, open Jul` | pass |
| C2 | `run e2e / ✓ [desktop] › e2e/changes-consulta.spec.ts › a scheduled appointment offers its four changes` | pass |
| C3 | `browser - at 390 × 844 with the captures' week and the clock at 30 November 2026 10:20, open Juliana Rocha, "M` | pass |
| C3 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › Mover and Corrigir open the form filled with the stored val` | pass |
| C3 | `run unit / ✓ editDay names another day by weekday, date and month` | pass |
| C4 | `browser - at 1440 × 900 with the captures' week and the clock at 30 November 2026 10:20, open Juliana Rocha fr` | pass |
| C4 | `run e2e / ✓ [desktop] › e2e/changes-editar.spec.ts › Mover and Corrigir open the form filled with the stored v` | pass |
| C5 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › the edit form keeps the booking form's field rules` | pass |
| C5 | `run int / ✓ PATCH /appointments/:id refuses invalid bodies and writes nothing` | pass |
| C5 | `run unit / ✓ updateAppointmentRequestSchema takes either every field or a status` | pass |
| C6 | `run unit / ✓ changeLine says what moved, and nothing when only the name or the length changed` | pass |
| C6 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › the form says what moves before it is saved` | pass |
| C7 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › a saved change shows the appointment's screen and moves it ` | pass |
| C7 | `run e2e / ✓ [desktop] › e2e/changes-editar.spec.ts › a saved change shows the appointment's screen and moves i` | pass |
| C8 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › an overlapping change warns and saves only when confirmed` | pass |
| C8 | `run int / ✓ PATCH /appointments/:id warns of overlaps with others, cancelled ignored, missed counted, across m` | pass |
| C9 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › a failed or unanswered save keeps the form and retries the ` | pass |
| C10 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › a session that ended keeps the typed change for the same de` | pass |
| C11 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › the close button returns to the appointment and sends nothi` | pass |
| C11 | `run e2e / ✓ [desktop] › e2e/changes-editar.spec.ts › the close button returns to the appointment and sends not` | pass |
| C12 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › an archived place stays selectable for its own appointment ` | pass |
| C13 | `run int / ✓ the second of two saves to one appointment replaces every field` | pass |
| C14 | `browser - at 390 × 844 and 1440 × 900 with the clock at 30 November 2026 10:20, book Fernanda Dias today at 14` | pass |
| C14 | `run e2e / ✓ [phone] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appointme` | pass |
| C14 | `run e2e / ✓ [desktop] › e2e/appointment.spec.ts › a repeated submission shows Já salvo with the stored appoint` | pass |
| C15 | `browser - at 390 × 844 and 1440 × 900 with the captures' week, Rafael Gomes cancelled, and the clock at 30 Nov` | pass |
| C15 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › Cancelar consulta cancels at once and says so where the a` | pass |
| C15 | `run e2e / ✓ [desktop] › e2e/changes-cancelar.spec.ts › Cancelar consulta cancels at once and says so where the` | pass |
| C16 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › the message leaves after 10 seconds or with the screen` | pass |
| C16 | `run e2e / ✓ [desktop] › e2e/changes-cancelar.spec.ts › the message leaves after 10 seconds or with the screen` | pass |
| C17 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › a cancelled appointment leaves the agenda and frees its t` | pass |
| C17 | `run int / ✓ POST /appointments ignores cancelled appointments and counts missed ones` | pass |
| C18 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › Desfazer in the message brings the appointment back` | pass |
| C18 | `run e2e / ✓ [desktop] › e2e/changes-cancelar.spec.ts › Desfazer in the message brings the appointment back` | pass |
| C19 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › restoring over a taken time warns, from the message and f` | pass |
| C20 | `run unit / ✓ cancelledLabel counts today's cancelled appointments and drops the count at zero` | pass |
| C20 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › Hoje links to Cancelados with today's count` | pass |
| C20 | `run e2e / ✓ [desktop] › e2e/agenda-desktop.spec.ts › the header offers Cancelados and Agendar` | pass |
| C20 | `run e2e / ✓ [phone] › e2e/agenda-desktop.spec.ts › the header offers Cancelados and Agendar` | pass |
| C21 | `browser - at 390 × 844 and 1440 × 900 with the captures' week, Juliana Rocha and Rafael Gomes (16:30 today, Cl` | pass |
| C21 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › Cancelados lists the day's cancelled appointments in star` | pass |
| C21 | `run e2e / ✓ [desktop] › e2e/changes-cancelar.spec.ts › Cancelados lists the day's cancelled appointments in st` | pass |
| C22 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › the arrows on Cancelados step one day at a time` | pass |
| C22 | `run e2e / ✓ [desktop] › e2e/changes-cancelar.spec.ts › the arrows on Cancelados step one day at a time` | pass |
| C23 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › the arrows on Cancelados step one day at a time` | pass |
| C24 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › Cancelados loads with the tooth and fails without saying ` | pass |
| C24 | `run e2e / ✓ [desktop] › e2e/changes-cancelar.spec.ts › Cancelados loads with the tooth and fails without sayin` | pass |
| C25 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › Desfazer in Cancelados brings the appointment back` | pass |
| C25 | `run e2e / ✓ [desktop] › e2e/changes-cancelar.spec.ts › Desfazer in Cancelados brings the appointment back` | pass |
| C26 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › a one-tap change that fails or gets no answer can be sent` | pass |
| C27 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › a one-tap change after the session ended returns to its s` | pass |
| C28 | `run unit / ✓ isPast is true from the start minute in the tenant's zone` | pass |
| C28 | `run e2e / ✓ [phone] › e2e/changes-consulta.spec.ts › Faltou waits for the start of the appointment` | pass |
| C29 | `browser - at 390 × 844 and 1440 × 900 with the captures' week, Ana Souza's phone 11900000004, the clock at 30 ` | pass |
| C29 | `run e2e / ✓ [phone] › e2e/changes-consulta.spec.ts › Faltou marks a past appointment and Desfazer falta takes ` | pass |
| C29 | `run e2e / ✓ [desktop] › e2e/changes-consulta.spec.ts › Faltou marks a past appointment and Desfazer falta take` | pass |
| C30 | `run e2e / ✓ [phone] › e2e/changes-consulta.spec.ts › Faltou marks a past appointment and Desfazer falta takes ` | pass |
| C30 | `run int / ✓ PATCH /appointments/:id with a status applies only the allowed transitions` | pass |
| C31 | `run unit / ✓ statusOf counts a missed appointment as ended` | pass |
| C31 | `run unit / ✓ hojeView never gives the card to a missed appointment` | pass |
| C31 | `run e2e / ✓ [phone] › e2e/changes-consulta.spec.ts › a missed appointment is tagged and never the card` | pass |
| C31 | `run e2e / ✓ [desktop] › e2e/changes-consulta.spec.ts › a missed appointment is tagged and never the card` | pass |
| C32 | `browser - at 390 × 844 and 1440 × 900 with the three workplaces, open Ajustes, save captures/18-ajustes.runnin` | pass |
| C32 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Ajustes shows Locais with Arquivar, Agenda and Conta` | pass |
| C32 | `run e2e / ✓ [desktop] › e2e/workplace.spec.ts › Ajustes shows Locais with Arquivar, Agenda and Conta` | pass |
| C33 | `browser - at 390 × 844 and 1440 × 900 with four future appointments at Odonto Centro, use its "Arquivar", save` | pass |
| C33 | `run unit / ✓ futureLine counts one future appointment in the singular and more in the plural` | pass |
| C33 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › Arquivar warns with the future appointments and archives ` | pass |
| C33 | `run e2e / ✓ [desktop] › e2e/changes-arquivar.spec.ts › Arquivar warns with the future appointments and archive` | pass |
| C34 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › a place with nothing ahead still asks before archiving` | pass |
| C35 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › Arquivar warns with the future appointments and archives ` | pass |
| C35 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › a place with nothing ahead still asks before archiving` | pass |
| C36 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › an archived place's appointments keep its name and colour` | pass |
| C36 | `run e2e / ✓ [desktop] › e2e/changes-arquivar.spec.ts › an archived place's appointments keep its name and colo` | pass |
| C37 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › archiving the last place leads to Primeiro uso` | pass |
| C38 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › a name taken only by an archived place is added with the ` | pass |
| C38 | `run int / ✓ an archived place's name can be added again with the next position` | pass |
| C39 | `run int / ✓ GET /appointments answers the status and leaves cancelled out unless asked` | pass |
| C39 | `run unit / ✓ appointmentsQuerySchema takes status=cancelled only` | pass |
| C40 | `run int / ✓ PATCH /appointments/:id replaces every field and keeps id, submission, status and creation` | pass |
| C41 | `run int / ✓ PATCH /appointments/:id warns of overlaps with others, cancelled ignored, missed counted, across m` | pass |
| C42 | `run int / ✓ PATCH /appointments/:id refuses a field change to a cancelled or missed appointment` | pass |
| C43 | `run int / ✓ an archived workplace is refused for a booking and for a move to it, and kept when already stored` | pass |
| C44 | `run int / ✓ PATCH /appointments/:id refuses a workplace the tenant does not have` | pass |
| C45 | `run int / ✓ PATCH /appointments/:id with a status applies only the allowed transitions` | pass |
| C46 | `run int / ✓ PATCH status missed waits for the start in the tenant's zone` | pass |
| C47 | `run int / ✓ an unknown or another tenant's id is not found and changes nothing` | pass |
| C48 | `run int / ✓ POST /appointments ignores cancelled appointments and counts missed ones` | pass |
| C48 | `run int / ✓ PATCH /appointments/:id warns of overlaps with others, cancelled ignored, missed counted, across m` | pass |
| C49 | `run int / ✓ GET /workplaces lists the active places, and every place with archived=include` | pass |
| C49 | `run int / ✓ GET /workplaces lists the tenant's workplaces in creation order with positions` | pass |
| C50 | `run int / ✓ POST /workplaces/:id/archive counts the future appointments and archives only when confirmed` | pass |
| C51 | `run int / ✓ an archived place's name can be added again with the next position` | pass |
| C52 | `run int / ✓ isolation: tenant A cannot change or archive tenant B's rows, cancelled and archived ones included` | pass |
| C53 | `run int / ✓ a change logs its id and field names, a status its old and new, an archive its id` | pass |
| C53 | `run int / ✓ logging: no patient canary from appointment changes reaches the logs` | pass |
| C54 | `run int / ✓ schema: fairy_app holds only the appointment grants it needs` | pass |
| C54 | `run int / ✓ schema: fairy_app holds only the workplace and settings grants it needs` | pass |
| C54 | `run int / ✓ schema: appointment status defaults to scheduled and takes three values` | pass |
| C54 | `run int / ✓ schema: workplace names are unique among active places only` | pass |
| C55 | `run int / ✓ appointment change and archive routes need a session, answer no-store and refuse a form body` | pass |
| C56 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › archiving the last place leads to Primeiro uso` | pass |
| C56 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › an archived place's appointments keep its name and colour` | pass |
| C57 | `run unit / ✓ the docs list the new problem types and mark the hidden controls ended by #9` | pass |
| C58 | `run int / ✓ a change waits for a booking holding the tenant lock and sees it` | pass |
| C59 | `run e2e / ✓ [phone] › e2e/changes-arquivar.spec.ts › a failed archive says so and archives nothing` | pass |
| C60 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › a new cancel message starts without the last one's Desfaz` | pass |
| C61 | `run e2e / ✓ [phone] › e2e/changes-cancelar.spec.ts › a one-tap change refused as it is says so and offers no r` | pass |
| C62 | `run e2e / ✓ [phone] › e2e/changes-editar.spec.ts › a save refused as it is never offers a retry` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm build` | pass |

## Output

`Run e2e` - exit 0

```
  51 skipped
  209 passed (2.3m)
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ nest build && vite build --config vite.config.mts
[plugin builtin:vite-reporter] 
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
[WebServer] $ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`Run unit` - exit 0

```
 ✓ |unit| src/server/metrics/http-metrics.test.ts > http metrics > knownMethod keeps the standard methods 7ms
 ✓ |unit| src/server/metrics/http-metrics.test.ts > http metrics > knownMethod turns anything else into _OTHER 1ms
 ✓ |unit| tests/repo/tenant-slice.test.ts > deploy smoke check expects a signed-out session 92ms
 ✓ |unit| tests/repo/tenant-slice.test.ts > the hello-world and DEMO_TENANT_ID are gone 757ms
 ✓ |unit| src/client/features/workplace/archive-text.test.ts > futureLine counts one future appointment in the singular and more in the plural 7ms
 ✓ |unit| src/client/features/workplace/settings-options.test.ts > settings options map each label to its stored value 5ms
 ✓ |unit| tests/repo/ci-workflow.test.ts > ci workflow runs the eight gates on pull requests 5ms

 Test Files  19 passed (19)
      Tests  67 passed (67)
   Start at  20:07:11
   Duration  1.56s (tests 46%, import 41%, worker 6%, transform 6%)

    Isolate  19 workers spawned · ~408ms startup each (spawn + environment, per file)
             at least ~297ms faster with isolate: false — reuses workers across files instead of one per file
```

`Run int` - exit 0

```
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > unknown GET paths fall back to index.html with no-cache 40ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > a web manifest under /assets/app/ is served as application/manifest+json 5ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > hashed assets are immutable for a year 3ms

 Test Files  15 passed (15)
      Tests  124 passed (124)
   Start at  20:07:13
   Duration  31.35s (tests 61%, import 38%, transform 1%)

 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy
```
