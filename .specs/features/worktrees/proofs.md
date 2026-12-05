# worktrees proofs

**HEAD**: 7d53d49
**Tree**: clean
**Shell**: /bin/sh
**Result**: 18 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ tests/repo/worktree.test.ts > a branch becomes a slug, a directory and a database name` | pass |
| C1 | `run unit / ✓ tests/repo/worktree.test.ts > a slug over 40 characters or without a letter or digit is refused` | pass |
| C2 | `run unit / ✓ tests/repo/worktree.test.ts > the slot is the lowest free one from 1 to 9` | pass |
| C3 | `run unit / ✓ tests/repo/worktree.test.ts > the worktree env has its own ports, databases and compose project` | pass |
| C4 | `run unit / ✓ tests/repo/worktree.test.ts > a key already in the source env is replaced, not repeated` | pass |
| C5 | `run unit / ✓ tests/repo/worktree.test.ts > the e2e port and database come from the shell, then .env, then the ` | pass |
| C6 | `scripts/test-worktree.sh add` | pass |
| C7 | `scripts/test-worktree.sh dev` | pass |
| C8 | `scripts/test-worktree.sh e2e` | pass |
| C9 | `scripts/test-worktree.sh remove` | pass |
| C10 | `scripts/test-worktree.sh refuse` | pass |
| C11 | `scripts/test-worktree.sh rollback` | pass |
| C14 | `scripts/test-worktree.sh rollback-migrate` | pass |
| C12 | `run unit / ✓ tests/repo/worktree.test.ts > the worktree convention documents the command and AGENTS.md links i` | pass |
| C13 | `run unit / ✓ tests/repo/worktree.test.ts > ADR 0018 records the options and is linked` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |

## Output

`Run unit` - exit 0

```
RUN  v5.1.1 /home/obogoni/projects/fairy

 ✓ |unit| tests/repo/worktree.test.ts > worktree names > a branch becomes a slug, a directory and a database name 3ms
 ✓ |unit| tests/repo/worktree.test.ts > worktree names > a slug over 40 characters or without a letter or digit is refused 1ms
 ✓ |unit| tests/repo/worktree.test.ts > worktree slots > the slot is the lowest free one from 1 to 9 0ms
 ✓ |unit| tests/repo/worktree.test.ts > worktree env > the worktree env has its own ports, databases and compose project 1ms
 ✓ |unit| tests/repo/worktree.test.ts > worktree env > a key already in the source env is replaced, not repeated 1ms
 ✓ |unit| tests/repo/worktree.test.ts > e2e settings > the e2e port and database come from the shell, then .env, then the defaults 1ms
 ✓ |unit| tests/repo/worktree.test.ts > docs > the worktree convention documents the command and AGENTS.md links it 1ms
 ✓ |unit| tests/repo/worktree.test.ts > docs > ADR 0018 records the options and is linked 0ms

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  17:33:46
   Duration  119ms (tests 38%, import 33%, transform 18%, worker 10%)
```

`scripts/test-worktree.sh add` - exit 0

```
Worktree ready: /tmp/tmp.pvQ5bSzDGZ/fairy-proof-c6 (branch proof/c6, slot 1)
  pnpm dev   -> http://localhost:5174 (API on 3001)
  pnpm e2e   -> port 3101, database fairy_e2e_wt_proof_c6
  database   -> fairy_wt_proof_c6
Remove it with: pnpm worktree remove proof/c6
add: worktree on slot 1 with 5 migrations
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ tsx scripts/worktree.mts add proof/c6
Preparing worktree (new branch 'proof/c6')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`scripts/test-worktree.sh dev` - exit 0

```
Worktree ready: /tmp/tmp.FoZZWbhHpG/fairy-proof-c7 (branch proof/c7, slot 1)
  pnpm dev   -> http://localhost:5174 (API on 3001)
  pnpm e2e   -> port 3101, database fairy_e2e_wt_proof_c7
  database   -> fairy_wt_proof_c7
Remove it with: pnpm worktree remove proof/c7
dev: worktree on 5174 and main on 5173 both answer
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ tsx scripts/worktree.mts add proof/c7
Preparing worktree (new branch 'proof/c7')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
```

`scripts/test-worktree.sh e2e` - exit 0

```

  9 skipped
  122 passed (1.4m)
e2e: both runs passed at the same time
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Healthy 
 Container fairy-db-1 Healthy 
$ tsx scripts/worktree.mts add proof/c8
Preparing worktree (new branch 'proof/c8')
$ dbmate --env DATABASE_OWNER_URL --migrations-dir db/migrations --no-dump-schema --wait up --strict
$ nest build && vite build --config vite.config.mts
$ nest build && vite build --config vite.config.mts
```

`scripts/test-worktree.sh remove` - exit 0

```
Remove it with: pnpm worktree remove proof/c9b
remove: directory and databases gone, branch kept, slot 1 free
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-db-1 Waiting 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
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
/tmp/tmp.1UZB2vgDVC/fairy-proof-c10 already exists
[ELIFECYCLE] Command failed with exit code 1.
$ tsx scripts/worktree.mts remove proof/c10
fatal: '/tmp/tmp.1UZB2vgDVC/fairy-proof-c10' contains modified or untracked files, use --force to delete it
git kept /tmp/tmp.1UZB2vgDVC/fairy-proof-c10: commit or discard its changes first
[ELIFECYCLE] Command failed with exit code 1.
$ tsx scripts/worktree.mts list
usage: pnpm worktree add <branch> | remove <branch>
[ELIFECYCLE] Command failed with exit code 2.
```

`scripts/test-worktree.sh rollback` - exit 0

```
rollback: nothing left behind
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
 Container fairy-db-1 Healthy 
 Container fairy-oidc-1 Healthy 
$ tsx scripts/worktree.mts add proof/c11
cannot reach Postgres (connect ECONNREFUSED 127.0.0.1:1); start it with `docker compose up -d --wait db oidc`
[ELIFECYCLE] Command failed with exit code 1.
```

`scripts/test-worktree.sh rollback-migrate` - exit 0

```
Deleted branch proof/c14 (was 1417c02).
rollback-migrate: nothing left behind
 Container fairy-oidc-1 Running 
 Container fairy-db-1 Running 
 Container fairy-oidc-1 Waiting 
 Container fairy-db-1 Waiting 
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
