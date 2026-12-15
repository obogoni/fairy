# move-and-cancel proofs

**HEAD**: 3e78d76
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 48 pass, 8 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser captures/10-varias.running.png` | **not judged** (screens.md) |
| C2 | `browser captures/28-desktop-varias.running.png` | **not judged** (screens.md) |
| C3 | `browser captures/11-nenhuma.running.png` | **not judged** (screens.md) |
| C4 | `browser captures/29-desktop-nenhuma.running.png` | **not judged** (screens.md) |
| C5 | `browser captures/12-editar.running.png` | **not judged** (screens.md) |
| C6 | `browser captures/30-desktop-editar.running.png` | **not judged** (screens.md) |
| C7 | `browser captures/13-cancelar.running.png` | **not judged** (screens.md) |
| C8 | `browser captures/31-desktop-cancelar.running.png` | **not judged** (screens.md) |
| C9 | `run unit / MC-38` | pass |
| MC-01 | `run unit` | pass |
| MC-02 | `run int` | pass |
| MC-03 | `run int` | pass |
| MC-04 | `run unit` | pass |
| MC-05 | `run unit` | pass |
| MC-06 | `run int` | pass |
| MC-07 | `run unit` | pass |
| MC-08 | `run unit` | pass |
| MC-09 | `run unit` | pass |
| MC-28 | `run e2e` | pass |
| MC-29 | `run e2e` | pass |
| MC-40 | `run e2e` | pass |
| MC-30 | `run e2e` | pass |
| MC-31 | `run e2e` | pass |
| MC-10 | `run int` | pass |
| MC-33 | `run e2e` | pass |
| MC-34 | `run e2e` | pass |
| MC-35 | `run e2e` | pass |
| MC-36 | `run e2e` | pass |
| MC-37 | `run e2e` | pass |
| MC-11 | `run int` | pass |
| MC-12 | `run int` | pass |
| MC-13 | `run int` | pass |
| MC-14 | `run int` | pass |
| MC-41 | `run int` | pass |
| MC-15 | `run unit` | pass |
| MC-23 | `run unit` | pass |
| MC-24 | `run unit` | pass |
| MC-25 | `run e2e` | pass |
| MC-26 | `run e2e` | pass |
| MC-27 | `run e2e` | pass |
| MC-16 | `run unit` | pass |
| MC-17 | `run int` | pass |
| MC-18 | `run int` | pass |
| MC-19 | `run int` | pass |
| MC-20 | `run int` | pass |
| MC-21 | `run int` | pass |
| MC-22 | `run int` | pass |
| MC-38 | `run unit` | pass |
| MC-32 | `run e2e` | pass |
| MC-39 | `run e2e` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `docker compose up -d --wait db oidc && pnpm test` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm exec playwright test --reporter=list` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > the eval passes at 90% with no date rule broken, and names what broke the bar 2481ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice importing another slice and allows common and its own files 4468ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice reaching another slice through features/ 52ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses common importing a slice 25ms
 ✓ |unit| tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options live 1ms
 ✓ |unit| tests/repo/client-layout.test.ts > ADR 0017 records the slice rule and zod/mini, indexed and linked from the conventions 1ms
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > the eval writes the pass rate, failing ids and tokens to the job summary 68ms

 Test Files  43 passed (43)
      Tests  189 passed (189)
   Start at  10:36:20
   Duration  5.44s (tests 50%, import 43%, transform 4%, worker 3%)

    Isolate  43 workers spawned · ~446ms startup each (spawn + environment, per file)
             at least ~1.30s faster with isolate: false — reuses workers across files instead of one per file
```

`Run int` - exit 0

```
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > unknown GET paths fall back to index.html with no-cache 31ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > a web manifest under /assets/app/ is served as application/manifest+json 4ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > hashed assets are immutable for a year 4ms

 Test Files  20 passed (20)
      Tests  172 passed (172)
   Start at  10:36:27
   Duration  110.22s (tests 83%, import 16%)

 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy
```

`Run e2e` - exit 0

```
  ✓  33 [phone] › tests/e2e/assistant-move.spec.ts:238:1 › MC-39 Trocar pela do pedido drops the edit for the move; Continuar keeps it and the move (3.3s)
  ✓  34 [desktop] › tests/e2e/assistant-move.spec.ts:238:1 › MC-39 Trocar pela do pedido drops the edit for the move; Continuar keeps it and the move (3.2s)

  34 passed (33.3s)
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ nest build && vite build --config vite.config.mts
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (scripts/worktree-env.ts:3:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.
[WebServer] $ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```
