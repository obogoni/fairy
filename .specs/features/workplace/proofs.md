# workplace proofs

**HEAD**: e81735b
**Tree**: clean
**Shell**: /bin/sh
**Result**: 48 pass, 2 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser - sign in as a new dentist at 390 × 844 and 1440 × 900, save captures/03-primeiro-uso.running.png and ` | **not judged** (screens.md) |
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
| C9 | `browser - sign in, add "Clínica Bela Vista", "Odonto Centro", "Consultório Jardins", open Ajustes at 390 × 844` | **not judged** (screens.md) |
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
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm build` | pass |

## Output

`Run e2e` - exit 0

```
  ✓  49 [desktop] › tests/e2e/workplace.spec.ts:331:1 › Ajustes says when it is loading and when it could not load (1.2s)
  ✓  52 [desktop] › tests/e2e/workplace.spec.ts:361:1 › Agenda settings offer the four lengths and zones with the defaults (949ms)
  ✓  51 [phone] › tests/e2e/workplace.spec.ts:402:1 › a failed setting goes back and says so (1.0s)
  ✓  53 [desktop] › tests/e2e/workplace.spec.ts:377:1 › picking a setting saves it at once (862ms)
  ✓  54 [desktop] › tests/e2e/workplace.spec.ts:402:1 › a failed setting goes back and says so (764ms)

  54 passed (31.0s)
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ nest build && vite build --config vite.config.mts
[WebServer] $ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`Run unit` - exit 0

```
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when an existing migration is deleted 133ms
 ✓ |unit| src/client/features/workplace/settings-options.test.ts > settings options map each label to its stored value 10ms
 ✓ |unit| src/server/config/config.test.ts > config > loadConfig accepts a valid environment 17ms
 ✓ |unit| src/server/config/config.test.ts > config > loadConfig names a missing DATABASE_URL 4ms
 ✓ |unit| src/server/config/config.test.ts > config > loadConfig names missing sign-in settings without their values 4ms
 ✓ |unit| src/server/config/config.test.ts > config > loadConfig never prints a malformed DATABASE_URL 1ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when an existing migration becomes a symlink 109ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate fails when a new migration is not numbered above the base 150ms
 ✓ |unit| tests/repo/migrations-gate.test.ts > migrations-untouched gate > migrations gate passes when a migration is added 70ms
 ✓ |unit| tests/repo/tenant-slice.test.ts > the hello-world and DEMO_TENANT_ID are gone 419ms

 Test Files  11 passed (11)
      Tests  22 passed (22)
   Start at  21:11:52
   Duration  1.18s (import 48%, tests 37%, worker 9%, transform 5%)
```

`Run int` - exit 0

```
 ✓ |integration| src/server/common/errors.int.test.ts > errors > errors: unknown routes answer 404 not_found 3ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > unknown GET paths fall back to index.html with no-cache 59ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > hashed assets are immutable for a year 5ms

 Test Files  12 passed (12)
      Tests  78 passed (78)
   Start at  21:11:54
   Duration  24.36s (tests 59%, import 41%, transform 1%)

 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy
```
