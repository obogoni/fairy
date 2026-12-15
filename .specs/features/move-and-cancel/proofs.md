# move-and-cancel proofs

**HEAD**: 00055d1
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 56 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser captures/10-varias.running.png` | pass |
| C2 | `browser captures/28-desktop-varias.running.png` | pass |
| C3 | `browser captures/11-nenhuma.running.png` | pass |
| C4 | `browser captures/29-desktop-nenhuma.running.png` | pass |
| C5 | `browser captures/12-editar.running.png` | pass |
| C6 | `browser captures/30-desktop-editar.running.png` | pass |
| C7 | `browser captures/13-cancelar.running.png` | pass |
| C8 | `browser captures/31-desktop-cancelar.running.png` | pass |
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
 ✓ |unit| src/server/features/assistant/eval/eval.test.ts > assistant eval run > the eval writes the pass rate, failing ids and tokens to the job summary 138ms
 ✓ |unit| src/client/common/queries.test.ts > the agenda's reads refetch on mount, on visibility and offline, and session and active workplaces keep the defaults 6ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice importing another slice and allows common and its own files 4362ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses a slice reaching another slice through features/ 40ms
 ✓ |unit| tests/repo/client-layout.test.ts > lint refuses common importing a slice 15ms
 ✓ |unit| tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options live 1ms
 ✓ |unit| tests/repo/client-layout.test.ts > ADR 0017 records the slice rule and zod/mini, indexed and linked from the conventions 1ms

 Test Files  43 passed (43)
      Tests  189 passed (189)
   Start at  16:11:17
   Duration  5.62s (tests 51%, import 42%, transform 4%, worker 3%)

    Isolate  43 workers spawned · ~479ms startup each (spawn + environment, per file)
             at least ~1.39s faster with isolate: false — reuses workers across files instead of one per file
```

`Run int` - exit 0

```
 ✓ |integration| src/server/features/health/health.int.test.ts > health > GET /health/ready is ok when select 1 succeeds 37ms
 ✓ |integration| src/server/features/health/health.int.test.ts > health > GET /health/ready is 503 unavailable when the database is down 17ms
 ✓ |integration| src/server/metrics/metrics.int.test.ts > metrics > metrics: one duration per request, with bounded attributes only 45ms

 Test Files  20 passed (20)
      Tests  173 passed (173)
   Start at  16:11:24
   Duration  110.25s (tests 83%, import 17%)

 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy
```

`Run e2e` - exit 0

```
  ✓  35 [phone] › tests/e2e/assistant-move.spec.ts:266:1 › MC-39 Trocar pela do pedido drops the edit for the move; Continuar keeps it and the move (3.1s)
  ✓  36 [desktop] › tests/e2e/assistant-move.spec.ts:266:1 › MC-39 Trocar pela do pedido drops the edit for the move; Continuar keeps it and the move (3.1s)

  36 passed (34.9s)
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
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
