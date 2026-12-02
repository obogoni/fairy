# workplace proofs

**HEAD**: 67350b4
**Tree**: clean
**Shell**: /bin/sh
**Result**: 55 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser - sign in as a new dentist at 390 × 844 and 1440 × 900, save captures/03-primeiro-uso.running.png and ` | pass |
| C1 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › with no workplace every signed-in path shows Primeiro uso` | pass |
| C1 | `run e2e / ✓ [desktop] › e2e/workplace.spec.ts › with no workplace every signed-in path shows Primeiro uso` | pass |
| C2 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week` | pass |
| C2 | `run e2e / ✓ [desktop] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week` | pass |
| C3 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week` | pass |
| C3 | `run e2e / ✓ [desktop] › e2e/workplace.spec.ts › Continuar saves the first workplace and opens the week` | pass |
| C4 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › with a workplace Primeiro uso redirects to the week` | pass |
| C5 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Continuar with a blank name sends nothing` | pass |
| C6 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › a resent first workplace answered 409 still opens the week` | pass |
| C7 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › a failed first save keeps the name and says so` | pass |
| C8 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › a double tap on Continuar sends once` | pass |
| C9 | `browser - sign in, add "Clínica Bela Vista", "Odonto Centro", "Consultório Jardins", open Ajustes at 390 × 844` | pass |
| C9 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Ajustes shows Locais, Agenda and Conta without Arquivar` | pass |
| C9 | `run e2e / ✓ [desktop] › e2e/workplace.spec.ts › Ajustes shows Locais, Agenda and Conta without Arquivar` | pass |
| C10 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Agenda on Ajustes opens the week` | pass |
| C11 | `run unit / ✓ workplaceColor follows the fixed palette by creation position` | pass |
| C12 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Locais lists workplaces in creation order with their colours` | pass |
| C13 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Adicionar and Enter add a workplace last` | pass |
| C13 | `run e2e / ✓ [desktop] › e2e/workplace.spec.ts › Adicionar and Enter add a workplace last` | pass |
| C14 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Adicionar with a taken name says so` | pass |
| C15 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Adicionar blank sends nothing and a failed add says so` | pass |
| C16 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Ajustes says when it is loading and when it could not load` | pass |
| C17 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › Agenda settings offer the four lengths and zones with the defaul` | pass |
| C18 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › picking a setting saves it at once` | pass |
| C18 | `run e2e / ✓ [desktop] › e2e/workplace.spec.ts › picking a setting saves it at once` | pass |
| C19 | `run unit / ✓ settings options map each label to its stored value` | pass |
| C20 | `run e2e / ✓ [phone] › e2e/workplace.spec.ts › a failed setting goes back and says so` | pass |
| C21 | `run int / ✓ PATCH /settings rejects values outside the offered ones and changes nothing` | pass |
| C22 | `run int / ✓ PATCH /settings changes only the field sent` | pass |
| C23 | `run int / ✓ POST /workplaces stores the name trimmed with spaces collapsed` | pass |
| C24 | `run int / ✓ POST /workplaces accepts 1 to 60 characters after normalising` | pass |
| C25 | `run int / ✓ POST /workplaces refuses a name the tenant already has, ignoring case and spaces` | pass |
| C26 | `run int / ✓ two simultaneous adds of one name create one workplace` | pass |
| C27 | `run int / ✓ GET /workplaces lists the tenant's workplaces in creation order with positions` | pass |
| C28 | `run int / ✓ GET /settings starts at 60 minutes and Brasília` | pass |
| C29 | `run int / ✓ isolation: tenant A reads only its own workplaces` | pass |
| C29 | `run int / ✓ isolation: tenant A cannot write tenant B's workplaces or settings` | pass |
| C30 | `run int / ✓ schema: every tenant table has RLS enabled and forced` | pass |
| C30 | `run int / ✓ schema: every policy reads the tenant through app_tenant_id` | pass |
| C30 | `run int / ✓ schema: fairy_app holds only the workplace and settings grants it needs` | pass |
| C31 | `run int / ✓ workplace and settings routes need a session and answer no-store` | pass |
| C32 | `run unit / ✓ deploy smoke check expects workplaces to need a session` | pass |
| C33 | `run int / ✓ workplace and settings mutations refuse a form body` | pass |
| C34 | `run e2e / ✓ [phone] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device` | pass |
| C34 | `run e2e / ✓ [desktop] › e2e/sessions.spec.ts › Sair de todos os aparelhos signs out every device` | pass |
| C35 | `run int / ✓ schema: fairy_app owns nothing and cannot bypass RLS` | pass |
| C36 | `run int / ✓ POST /workplaces refuses the same name with decomposed or upper-case accents` | pass |
| C36 | `run unit / ✓ normaliseWorkplaceName > composes accents and drops invisible format characters` | pass |
| C37 | `run int / ✓ POST /workplaces refuses a name of invisible characters only` | pass |
| C38 | `run int / ✓ schema: workplace names collide case-insensitively under a Unicode collation` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm build` | pass |

## Output

`Run e2e` - exit 0

```
  ✓  50 [phone] › tests/e2e/workplace.spec.ts:407:1 › a failed setting goes back and says so (902ms)
  ✓  51 [desktop] › tests/e2e/workplace.spec.ts:336:1 › Ajustes says when it is loading and when it could not load (1.2s)
  ✓  52 [desktop] › tests/e2e/workplace.spec.ts:366:1 › Agenda settings offer the four lengths and zones with the defaults (733ms)
  ✓  53 [desktop] › tests/e2e/workplace.spec.ts:382:1 › picking a setting saves it at once (843ms)
  ✓  54 [desktop] › tests/e2e/workplace.spec.ts:407:1 › a failed setting goes back and says so (1.2s)

  54 passed (31.6s)
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ nest build && vite build --config vite.config.mts
[WebServer] $ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`Run unit` - exit 0

```
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when an existing migration is deleted 114ms
 ✓ |unit| tests/repo/ci-workflow.test.ts > ci workflow runs the eight gates on pull requests 9ms
 ✓ |unit| src/shared/workplace.test.ts > workplaceColor follows the fixed palette by creation position 12ms
 ✓ |unit| src/shared/workplace.test.ts > normaliseWorkplaceName > trims and collapses inner whitespace 2ms
 ✓ |unit| src/shared/workplace.test.ts > normaliseWorkplaceName > composes accents and drops invisible format characters 2ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when an existing migration becomes a symlink 122ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when a new migration is not numbered above the base 134ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate passes when a migration is added 75ms
 ✓ |unit| tests/repo/tenant-slice.test.ts > deploy smoke check expects a signed-out session 91ms
 ✓ |unit| tests/repo/tenant-slice.test.ts > the hello-world and DEMO_TENANT_ID are gone 425ms

 Test Files  11 passed (11)
      Tests  23 passed (23)
   Start at  21:23:05
   Duration  1.13s (import 50%, tests 37%, worker 7%, transform 7%)
```

`Run int` - exit 0

```
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: validation errors list paths and codes without values 7ms
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: other client errors answer bad_request, malformed JSON validation_error 8ms
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: unknown routes answer 404 not_found 3ms

 Test Files  12 passed (12)
      Tests  81 passed (81)
   Start at  21:23:07
   Duration  23.94s (tests 60%, import 39%, transform 1%)

 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy
```
