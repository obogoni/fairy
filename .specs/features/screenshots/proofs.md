# screenshots proofs

**HEAD**: 85fbabc
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 45 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser captures/01-hoje.running.png` | pass |
| C2 | `browser captures/03-aberto.running.png` | pass |
| C3 | `browser captures/04-colando.running.png` | pass |
| C4 | `browser captures/07-resposta.running.png` | pass |
| C5 | `browser captures/14-print.running.png` | pass |
| C6 | `browser captures/21-desktop-aberto.running.png` | pass |
| C7 | `browser captures/32-desktop-print.running.png` | pass |
| C8 | `walk - after S6, at 390 × 844 and 1440 × 900` | pass (Walked) |
| C9 | `run unit / SHOT-23` | pass |
| SHOT-01 | `run int` | pass |
| SHOT-02 | `run unit` | pass |
| SHOT-03 | `run unit` | pass |
| SHOT-04 | `run unit` | pass |
| SHOT-05 | `run unit` | pass |
| SHOT-30 | `run unit` | pass |
| SHOT-06 | `run unit` | pass |
| SHOT-08 | `run e2e` | pass |
| SHOT-11 | `run e2e` | pass |
| SHOT-13 | `run e2e` | pass |
| SHOT-14 | `run e2e` | pass |
| SHOT-07 | `run e2e` | pass |
| SHOT-24 | `run e2e` | pass |
| SHOT-15 | `run e2e` | pass |
| SHOT-09 | `run e2e` | pass |
| SHOT-25 | `run e2e` | pass |
| SHOT-26 | `run e2e` | pass |
| SHOT-27 | `run e2e` | pass |
| SHOT-28 | `run e2e` | pass |
| SHOT-10 | `run e2e` | pass |
| SHOT-29 | `run e2e` | pass |
| SHOT-12 | `run e2e` | pass |
| SHOT-17 | `run unit` | pass |
| SHOT-16 | `run unit` | pass |
| SHOT-18 | `run unit` | pass |
| SHOT-19 | `run e2e` | pass |
| SHOT-20 | `run int` | pass |
| SHOT-21 | `run int` | pass |
| SHOT-23 | `run unit` | pass |
| SHOT-22 | `run unit` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `docker compose up -d --wait db oidc && pnpm test` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm exec playwright test --reporter=list` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice reaching another slice through features/ 62ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses common importing a slice 37ms
 ✓ |unit| tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options live 2ms
 ✓ |unit| tests/repo/client-layout.test.ts > ADR 0017 records the slice rule and zod/mini, indexed and linked from the conventions 2ms
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > a case passes only when every turn's outcome matches 12ms
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > the eval passes at 90% with no date rule broken, and names what broke the bar 4098ms
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > the eval writes the pass rate, failing ids and tokens to the job summary 140ms

 Test Files  45 passed (45)
      Tests  209 passed (209)
   Start at  11:35:01
   Duration  7.62s (tests 50%, import 43%, transform 4%, worker 3%)

    Isolate  45 workers spawned · ~588ms startup each (spawn + environment, per file)
             at least ~1.82s faster with isolate: false — reuses workers across files instead of one per file
```

`Run int` - exit 0

```

 Test Files  21 passed (21)
      Tests  179 passed (179)
   Start at  11:35:13
   Duration  167.67s (tests 74%, import 25%)

 Container fairy-oidc-1 Running 
 Container fairy-db-1 Recreate 
 Container fairy-db-1 Recreated 
 Container fairy-db-1 Starting 
 Container fairy-db-1 Started 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy
```

`Run e2e` - exit 0

```
  ✓  36 [phone] › tests/e2e/assistant-print.spec.ts:458:1 › SHOT-12 a print is kept in no storage of the tab (2.4s)

  17 skipped
  19 passed (35.8s)
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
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
