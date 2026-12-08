# worktrees proofs

**HEAD**: ed9f2b7
**Tree**: clean
**Shell**: /bin/sh
**Result**: 27 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ tests/repo/worktree.test.ts > a branch becomes a slug, a directory and a database name` | pass |
| C1 | `run unit / ✓ tests/repo/worktree.test.ts > a slug over 40 characters or without a letter or digit is refused` | pass |
| C2 | `run unit / ✓ tests/repo/worktree.test.ts > the slot is the lowest free one from 1 to 9` | pass |
| C3 | `run unit / ✓ tests/repo/worktree.test.ts > the worktree env has its own ports, databases and compose project` | pass |
| C4 | `run unit / ✓ tests/repo/worktree.test.ts > a key already in the source env is replaced, not repeated` | pass |
| C5 | `run unit / ✓ tests/repo/worktree.test.ts > the e2e port and database come from the shell, then .env, then the ` | pass |
| C19 | `run unit / ✓ tests/repo/worktree.test.ts > an empty value counts as unset` | pass |
| C20 | `run unit / ✓ tests/repo/worktree.test.ts > the dev ports come from the shell, then .env, then 3000 and 5173` | pass |
| C20 | `run unit / ✓ tests/repo/worktree.test.ts > the Vite config takes its port and proxy target from devPorts` | pass |
| C6 | `scripts/test-worktree.sh add` | pass |
| C7 | `scripts/test-worktree.sh dev` | pass |
| C8 | `scripts/test-worktree.sh e2e` | pass |
| C9 | `scripts/test-worktree.sh remove` | pass |
| C10 | `scripts/test-worktree.sh refuse` | pass |
| C11 | `scripts/test-worktree.sh rollback` | pass |
| C14 | `scripts/test-worktree.sh rollback-migrate` | pass |
| C15 | `scripts/test-worktree.sh remove-offline` | pass |
| C16 | `scripts/test-worktree.sh rollback-existing` | pass |
| C17 | `scripts/test-worktree.sh add-remote` | pass |
| C18 | `scripts/test-worktree.sh remove-no-env` | pass |
| C21 | `scripts/test-worktree.sh add-concurrent` | pass |
| C22 | `scripts/test-worktree.sh lock-dropped` | pass |
| C12 | `run unit / ✓ tests/repo/worktree.test.ts > the worktree convention documents the command and AGENTS.md links i` | pass |
| C13 | `run unit / ✓ tests/repo/worktree.test.ts > ADR 0018 records the options and is linked` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| tests/repo/worktree.test.ts > worktree names > a slug over 40 characters or without a letter or digit is refused 1ms
 ✓ |unit| tests/repo/worktree.test.ts > worktree slots > the slot is the lowest free one from 1 to 9 0ms
 ✓ |unit| tests/repo/worktree.test.ts > worktree env > the worktree env has its own ports, databases and compose project 1ms
 ✓ |unit| tests/repo/worktree.test.ts > worktree env > a key already in the source env is replaced, not repeated 1ms
 ✓ |unit| tests/repo/worktree.test.ts > e2e settings > the e2e port and database come from the shell, then .env, then the defaults 0ms
 ✓ |unit| tests/repo/worktree.test.ts > empty values > an empty value counts as unset 0ms
 ✓ |unit| tests/repo/worktree.test.ts > dev ports > the dev ports come from the shell, then .env, then 3000 and 5173 0ms
 ✓ |unit| tests/repo/worktree.test.ts > dev ports > the Vite config takes its port and proxy target from devPorts 0ms
 ✓ |unit| tests/repo/worktree.test.ts > docs > the worktree convention documents the command and AGENTS.md links it 0ms
 ✓ |unit| tests/repo/worktree.test.ts > docs > ADR 0018 records the options and is linked 1ms

 Test Files  1 passed (1)
      Tests  11 passed (11)
   Start at  08:13:04
   Duration  149ms (import 35%, tests 28%, transform 22%, worker 15%)
```

`scripts/test-worktree.sh add` - exit 0

```
Worktree ready: /tmp/tmp.MeWExfxsUn/fairy-proof-c6 (branch proof/c6, slot 1)
  pnpm dev   -> http://localhost:5174 (API on 3001)
  pnpm e2e   -> port 3101, database fairy_e2e_wt_proof_c6
  database   -> fairy_wt_proof_c6
Remove it with: pnpm worktree remove proof/c6
add: worktree on slot 1 with 5 migrations
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ tsx scripts/worktree.mts add proof/c6
Preparing worktree (new branch 'proof/c6')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`scripts/test-worktree.sh dev` - exit 0

```
Worktree ready: /tmp/tmp.9qxRL2HOtX/fairy-proof-c7 (branch proof/c7, slot 1)
  pnpm dev   -> http://localhost:5174 (API on 3001)
  pnpm e2e   -> port 3101, database fairy_e2e_wt_proof_c7
  database   -> fairy_wt_proof_c7
Remove it with: pnpm worktree remove proof/c7
dev: worktree on 5174 and main on 5173 both answer
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ tsx scripts/worktree.mts add proof/c7
Preparing worktree (new branch 'proof/c7')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`scripts/test-worktree.sh e2e` - exit 0

```
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ tsx scripts/worktree.mts add proof/c8
Preparing worktree (new branch 'proof/c8')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
$ nest build && vite build --config vite.config.mts
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (scripts/worktree-env.ts:3:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.
$ nest build && vite build --config vite.config.mts
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (scripts/worktree-env.ts:3:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.
```

`scripts/test-worktree.sh remove` - exit 0

```
Remove it with: pnpm worktree remove proof/c9b
remove: directory and databases gone, branch kept, slot 1 free
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ tsx scripts/worktree.mts add proof/c9
Preparing worktree (new branch 'proof/c9')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
$ tsx scripts/worktree.mts remove proof/c9
$ tsx scripts/worktree.mts add proof/c9b
Preparing worktree (new branch 'proof/c9b')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`scripts/test-worktree.sh refuse` - exit 0

```
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ tsx scripts/worktree.mts add proof/c10
Preparing worktree (new branch 'proof/c10')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
$ tsx scripts/worktree.mts add proof/c10
/tmp/tmp.yK0s9fnAzs/fairy-proof-c10 already exists
[ELIFECYCLE] Command failed with exit code 1.
$ tsx scripts/worktree.mts remove proof/c10
fatal: '/tmp/tmp.yK0s9fnAzs/fairy-proof-c10' contains modified or untracked files, use --force to delete it
git kept /tmp/tmp.yK0s9fnAzs/fairy-proof-c10: commit or discard its changes first
[ELIFECYCLE] Command failed with exit code 1.
$ tsx scripts/worktree.mts list
usage: pnpm worktree add <branch> | remove <branch>
[ELIFECYCLE] Command failed with exit code 2.
```

`scripts/test-worktree.sh rollback` - exit 0

```
rollback: nothing left behind
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ tsx scripts/worktree.mts add proof/c11
cannot reach Postgres (connect ECONNREFUSED 127.0.0.1:1); start it with `docker compose up -d --wait db oidc`
[ELIFECYCLE] Command failed with exit code 1.
```

`scripts/test-worktree.sh rollback-migrate` - exit 0

```
Deleted branch proof/c14 (was 54a09a2).
rollback-migrate: nothing left behind
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ tsx scripts/worktree.mts add proof/c14
Preparing worktree (new branch 'proof/c14')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
Error: line: 2, column: 8, position: 22: pq: function no_such_function() does not exist at position 2:8 (42883)
[ELIFECYCLE] Command failed with exit code 2.
pnpm -s db:migrate failed
[ELIFECYCLE] Command failed with exit code 1.
```

`scripts/test-worktree.sh remove-offline` - exit 0

```
Removed /tmp/tmp.NBPMQSBIyv/fairy-proof-c15 and its databases; branch proof/c15 is kept.
remove-offline: kept everything, then removed it once Postgres answered
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ tsx scripts/worktree.mts add proof/c15
Preparing worktree (new branch 'proof/c15')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
$ tsx scripts/worktree.mts remove proof/c15
cannot reach Postgres (connect ECONNREFUSED 127.0.0.1:1); start it with `docker compose up -d --wait db oidc`
[ELIFECYCLE] Command failed with exit code 1.
$ tsx scripts/worktree.mts remove proof/c15
```

`scripts/test-worktree.sh rollback-existing` - exit 0

```
Rolling back the worktree.
rollback-existing: the branch that existed before is kept
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ tsx scripts/worktree.mts add proof/c16
Preparing worktree (checking out 'proof/c16')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
Error: line: 2, column: 8, position: 22: pq: function no_such_function() does not exist at position 2:8 (42883)
[ELIFECYCLE] Command failed with exit code 2.
pnpm -s db:migrate failed
[ELIFECYCLE] Command failed with exit code 1.
```

`scripts/test-worktree.sh add-remote` - exit 0

```
Worktree ready: /tmp/tmp.JP3iQLN6SU/fairy-proof-c17 (branch proof/c17, slot 1)
  pnpm dev   -> http://localhost:5174 (API on 3001)
  pnpm e2e   -> port 3101, database fairy_e2e_wt_proof_c17
  database   -> fairy_wt_proof_c17
Remove it with: pnpm worktree remove proof/c17
add-remote: proof/c17 tracks origin/proof/c17
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ tsx scripts/worktree.mts add proof/c17
Preparing worktree (new branch 'proof/c17')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`scripts/test-worktree.sh remove-no-env` - exit 0

```
  pnpm e2e   -> port 3101, database fairy_e2e_wt_proof_c18
  database   -> fairy_wt_proof_c18
Remove it with: pnpm worktree remove proof/c18
Removed /tmp/tmp.D0mHtYqRPN/fairy-proof-c18 and its databases; branch proof/c18 is kept.
remove-no-env: dropped with the main checkout's credentials
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ tsx scripts/worktree.mts add proof/c18
Preparing worktree (new branch 'proof/c18')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
$ tsx scripts/worktree.mts remove proof/c18
```

`scripts/test-worktree.sh add-concurrent` - exit 0

```
add-concurrent: slots 1 and 2
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy
```

`scripts/test-worktree.sh lock-dropped` - exit 0

```
Applying: 0005_appointment_changes.sql
Applied: 0005_appointment_changes.sql in 3.41487ms

Worktree ready: /tmp/tmp.sgxB2UeOgb/fairy-proof-c22 (branch proof/c22, slot 1)
  pnpm dev   -> http://localhost:5174 (API on 3001)
  pnpm e2e   -> port 3101, database fairy_e2e_wt_proof_c22
  database   -> fairy_wt_proof_c22
Remove it with: pnpm worktree remove proof/c22
lock-dropped: add carried on and finished
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy
```
