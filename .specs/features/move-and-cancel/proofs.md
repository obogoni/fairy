# move-and-cancel proofs

**HEAD**: d3b7e8a
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 33 pass, 24 fail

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
| MC-28 | `run e2e` | **fail** - its run is red |
| MC-29 | `run e2e` | **fail** - its run is red |
| MC-40 | `run e2e` | **fail** - its run is red |
| MC-30 | `run e2e` | **fail** - its run is red |
| MC-31 | `run e2e` | **fail** - its run is red |
| MC-10 | `run int` | pass |
| MC-33 | `run e2e` | **fail** - its run is red |
| MC-34 | `run e2e` | **fail** - its run is red |
| MC-35 | `run e2e` | **fail** - its run is red |
| MC-36 | `run e2e` | **fail** - its run is red |
| MC-37 | `run e2e` | **fail** - its run is red |
| MC-11 | `run int` | pass |
| MC-12 | `run int` | pass |
| MC-13 | `run int` | pass |
| MC-14 | `run int` | pass |
| MC-41 | `run int` | pass |
| MC-15 | `run unit` | pass |
| MC-23 | `run unit` | pass |
| MC-24 | `run unit` | pass |
| MC-25 | `run e2e` | **fail** - its run is red |
| MC-26 | `run e2e` | **fail** - its run is red |
| MC-27 | `run e2e` | **fail** - its run is red |
| MC-16 | `run unit` | pass |
| MC-17 | `run int` | pass |
| MC-18 | `run int` | pass |
| MC-19 | `run int` | pass |
| MC-20 | `run int` | pass |
| MC-21 | `run int` | pass |
| MC-22 | `run int` | pass |
| MC-38 | `run unit` | pass |
| MC-32 | `run e2e` | **fail** - its run is red |
| MC-39 | `run e2e` | **fail** - its run is red |
| Run e2e | `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test assistant- --reporter=list` | **fail** - exit 1 |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `docker compose up -d --wait db oidc && pnpm test` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm exec playwright test --reporter=list` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > the eval passes at 90% with no date rule broken, and names what broke the bar 2764ms
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > the eval writes the pass rate, failing ids and tokens to the job summary 61ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice importing another slice and allows common and its own files 4292ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice reaching another slice through features/ 38ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses common importing a slice 21ms
 ✓ |unit| tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options live 1ms
 ✓ |unit| tests/repo/client-layout.test.ts > ADR 0017 records the slice rule and zod/mini, indexed and linked from the conventions 1ms

 Test Files  43 passed (43)
      Tests  189 passed (189)
   Start at  10:26:03
   Duration  5.52s (tests 50%, import 42%, transform 5%, worker 3%)

    Isolate  43 workers spawned · ~449ms startup each (spawn + environment, per file)
             at least ~1.31s faster with isolate: false — reuses workers across files instead of one per file
```

`Run int` - exit 0

```
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > unknown GET paths fall back to index.html with no-cache 43ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > a web manifest under /assets/app/ is served as application/manifest+json 5ms
 ✓ |integration| src/server/features/spa/spa.int.test.ts > static files > hashed assets are immutable for a year 3ms

 Test Files  20 passed (20)
      Tests  172 passed (172)
   Start at  10:26:09
   Duration  110.38s (tests 84%, import 16%)

 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy
```

`Run e2e` - exit 1

```
  1 failed
    [phone] › tests/e2e/assistant-turns.spec.ts:269:1 › a turn with no answer in 35 seconds is unavailable 
  19 skipped
  86 passed (1.3m)
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ nest build && vite build --config vite.config.mts
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (scripts/worktree-env.ts:3:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.
[WebServer] $ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```
