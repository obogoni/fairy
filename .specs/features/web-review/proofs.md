# web-review proofs

**HEAD**: 1575876
**Tree**: clean
**Shell**: /bin/sh
**Result**: 52 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ tests/repo/client-layout.test.ts > lint refuses a slice importing another slice and allows common` | pass |
| C2 | `run unit / ✓ tests/repo/client-layout.test.ts > lint refuses common importing a slice` | pass |
| C3 | `pnpm lint` | pass |
| C4 | `run unit / ✓ tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options l` | pass |
| C5 | `run e2e / ✓ [desktop] › appointment.spec.ts › the booking dialog sits over the agenda page` | pass |
| C6 | `run e2e / ✓ [desktop] › changes-editar.spec.ts › Mover and Corrigir open the form filled with the stored value` | pass |
| C6 | `run e2e / ✓ [desktop] › changes-editar.spec.ts › the close button returns to the appointment and sends nothing` | pass |
| C7 | `run unit / ✓ nowIn and todayIn build one formatter per time zone` | pass |
| C8 | `! grep -rnE "<Loader/<Failure/Não foi possível carregar" src/client --include=*.tsx / grep -v -e "^src/client/` | pass |
| C9 | `run e2e / ✓ [phone] › agenda-reads.spec.ts › a failed read shows the failure and nothing of the agenda` | pass |
| C9 | `run e2e / ✓ [desktop] › agenda-reads.spec.ts › on the desktop a failed week read fails the whole page` | pass |
| C9 | `run e2e / ✓ [phone] › agenda-reads.spec.ts › Tentar de novo shows the loader, reads again and shows the agenda` | pass |
| C9 | `run e2e / ✓ [phone] › changes-cancelar.spec.ts › Cancelados loads with the tooth and fails without saying the ` | pass |
| C10 | `run e2e / ✓ [phone] › workplace.spec.ts › Ajustes says when it is loading and when it could not load` | pass |
| C11 | `run unit / ✓ the agenda's reads refetch on mount, on visibility and offline, and session and active workplaces` | pass |
| C12 | `! grep -rn "queryFn" src/client/features` | pass |
| C13 | `run unit / ✓ tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options l` | pass |
| C14 | `run unit / ✓ outcomeOf maps each failure of a save to its outcome` | pass |
| C15 | `run unit / ✓ a call with a timeout rejects with the abort when no answer comes` | pass |
| C16 | `run unit / ✓ singleFlight runs one job at a time and the next after it settles` | pass |
| C17 | `run unit / ✓ readStored returns a valid value and removes an unparsable or failing one` | pass |
| C18 | `run unit / ✓ forgetTab removes every fairy key and keeps the others` | pass |
| C19 | `! grep -rn "createWorkplace" src/client --include=*.tsx` | pass |
| C20 | `run e2e / ✓ [phone] › workplace.spec.ts › Continuar saves the first workplace and opens the week` | pass |
| C20 | `run e2e / ✓ [phone] › workplace.spec.ts › a resent first workplace answered 409 still opens the week` | pass |
| C20 | `run e2e / ✓ [phone] › workplace.spec.ts › a double tap on Continuar sends once` | pass |
| C20 | `run e2e / ✓ [phone] › workplace.spec.ts › Adicionar with a taken name says so` | pass |
| C20 | `run e2e / ✓ [phone] › sessions.spec.ts › Sair de todos os aparelhos signs out every device` | pass |
| C21 | `test "$(grep -rho 'href={links.tel}' src/client / wc -l)" -eq 1 && ! grep -n "dot--small" src/client/common/sh` | pass |
| C22 | `run e2e / ✓ [phone] › agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo` | pass |
| C22 | `run e2e / ✓ [phone] › agenda-consulta.spec.ts › the appointment screen shows the place, the patient, the time ` | pass |
| C22 | `run e2e / ✓ [phone] › appointment.spec.ts › an overlap shows every collision and saves nothing` | pass |
| C23 | `run unit / ✓ weekSteps leads seven days back and ahead` | pass |
| C23 | `run e2e / ✓ [phone] › agenda-semana.spec.ts › the week arrows move seven days and de opens its week` | pass |
| C23 | `run e2e / ✓ [desktop] › agenda-desktop.spec.ts › the switch keeps Semana selected and Hoje returns to this wee` | pass |
| C24 | `! grep -rnE "from 'zod'" src/shared src/client` | pass |
| C25 | `out=$(pnpm exec vite build --config vite.config.mts 2>&1) && ! printf '%s' "$out" / grep -q 'larger than 500 k` | pass |
| C26 | `run int / ✓ errors: validation errors list paths and codes without values` | pass |
| C26 | `run int / ✓ POST /appointments refuses invalid bodies and stores nothing` | pass |
| C26 | `run int / ✓ PATCH /appointments/:id refuses invalid bodies and writes nothing` | pass |
| C26 | `run int / ✓ PATCH /settings rejects values outside the offered ones and changes nothing` | pass |
| C26 | `run int / ✓ POST /workplaces refuses a name of invisible characters only` | pass |
| C27 | `pnpm vitest run --project unit src/shared` | pass |
| C28 | `run unit / ✓ a call whose body stalls after the headers rejects with the abort at the timeout` | pass |
| C29 | `run e2e / ✓ [desktop] › changes-editar.spec.ts › on the desktop a form that cannot load shows Tentar de novo i` | pass |
| C30 | `run unit / ✓ tests/repo/client-layout.test.ts > lint refuses a slice reaching another slice through features/` | pass |
| C31 | `run unit / ✓ singleFlight passes a job's rejection to its caller` | pass |
| C32 | `run unit / ✓ tests/repo/client-layout.test.ts > ADR 0017 records the slice rule and zod/mini, indexed and link` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm build` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| src/client/features/workplace/archive-text.test.ts > futureLine counts one future appointment in the singular and more in the plural 4ms
 ✓ |unit| src/client/common/queries.test.ts > the agenda's reads refetch on mount, on visibility and offline, and session and active workplaces keep the defaults 4ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice importing another slice and allows common and its own files 2752ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice reaching another slice through features/ 51ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses common importing a slice 24ms
 ✓ |unit| tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options live 0ms
 ✓ |unit| tests/repo/client-layout.test.ts > ADR 0017 records the slice rule and zod/mini, indexed and linked from the conventions 0ms

 Test Files  27 passed (27)
      Tests  96 passed (96)
   Start at  11:58:08
   Duration  3.20s (tests 65%, import 26%, transform 5%, worker 3%)

    Isolate  27 workers spawned · ~177ms startup each (spawn + environment, per file)
             at least ~258ms faster with isolate: false — reuses workers across files instead of one per file
```

`Run e2e` - exit 0

```
  ✓  260 [desktop] › tests/e2e/workplace.spec.ts:425:1 › a failed setting goes back and says so (661ms)
  ✓  257 [desktop] › tests/e2e/appointment.spec.ts:687:1 › signing in again brings the form back for the same dentist (2.8s)
  ✓  261 [desktop] › tests/e2e/appointment.spec.ts:737:1 › another dentist signing in in the tab gets an empty form (1.7s)
  ✓  262 [desktop] › tests/e2e/appointment.spec.ts:757:1 › Sair de todos os aparelhos forgets the draft (1.0s)

  52 skipped
  210 passed (1.1m)
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ nest build && vite build --config vite.config.mts
[WebServer] $ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`Run int` - exit 0

```
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > unknown GET paths fall back to index.html with no-cache 30ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > a web manifest under /assets/app/ is served as application/manifest+json 3ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > hashed assets are immutable for a year 2ms

 Test Files  15 passed (15)
      Tests  124 passed (124)
   Start at  11:59:20
   Duration  22.23s (tests 64%, import 35%, transform 1%)

 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy
```

`pnpm lint` - exit 0

```
$ eslint .
```

`! grep -rnE "<Loader/<Failure/Não foi possível carregar" src/client --include=*.tsx / grep -v -e "^src/client/` - exit 0

```
(no output)
```

`! grep -rn "queryFn" src/client/features` - exit 0

```
(no output)
```

`! grep -rn "createWorkplace" src/client --include=*.tsx` - exit 0

```
(no output)
```

`test "$(grep -rho 'href={links.tel}' src/client / wc -l)" -eq 1 && ! grep -n "dot--small" src/client/common/sh` - exit 0

```
(no output)
```

`! grep -rnE "from 'zod'" src/shared src/client` - exit 0

```
(no output)
```

`out=$(pnpm exec vite build --config vite.config.mts 2>&1) && ! printf '%s' "$out" / grep -q 'larger than 500 k` - exit 0

```
(no output)
```

`pnpm vitest run --project unit src/shared` - exit 0

```
RUN  v5.1.1 /home/obogoni/projects/fairy


 Test Files  3 passed (3)
      Tests  9 passed (9)
   Start at  11:59:53
   Duration  185ms (import 63%, transform 14%, tests 14%, worker 9%)
```
