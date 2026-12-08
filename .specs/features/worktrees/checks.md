# Worktrees checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`
Run unit: `pnpm exec vitest run --project unit tests/repo/worktree.test.ts --reporter=verbose`
Plan: none - ticket #53, small gardening change with no one-way door

## Intent

A second checkout of Fairy collides with the first: it has no `.env`, its `pnpm dev` fights for
ports 3000 and 5173, `docker compose` started from it brings up a second Postgres on 5432, it
migrates the same `fairy` database as every other checkout, and its `pnpm e2e` drops the shared
`fairy_e2e` database and binds port 3100 under the other run. After this ships, `pnpm worktree add
<branch>` gives a sibling checkout `../fairy-<slug>` with its own ports, its own migrated database
and its own end-to-end port and database, sharing the one compose Postgres and mock issuer; `pnpm
worktree remove <branch>` takes all of it away again. The main checkout and CI keep today's
defaults.

22 checks in 4 slices · 0 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Names, slots and the worktree's `.env`

**C1** - A branch becomes a slug of lowercase letters, digits and single hyphens: `gardening/53-Worktrees` gives slug `gardening-53-worktrees`, directory `fairy-gardening-53-worktrees` and database `fairy_wt_gardening_53_worktrees`; a slug over 40 characters or with no letter or digit is refused
Proof: run unit | ✓ tests/repo/worktree.test.ts > a branch becomes a slug, a directory and a database name
Proof: run unit | ✓ tests/repo/worktree.test.ts > a slug over 40 characters or without a letter or digit is refused

**C2** - The slot is the lowest of 1-9 no other worktree holds: none used gives 1, `[1, 2, 4]` gives 3, all nine used is refused
Proof: run unit | ✓ tests/repo/worktree.test.ts > the slot is the lowest free one from 1 to 9

**C3** - For slot 2 and slug `x`, the worktree's `.env` built from `.env.example` has `PORT=3002`, `VITE_PORT=5175`, `PUBLIC_URL=http://localhost:5175`, `E2E_PORT=3102`, `E2E_DATABASE=fairy_e2e_wt_x`, `COMPOSE_PROJECT_NAME=fairy` and `WORKTREE_SLOT=2`; `DATABASE_URL`, `DATABASE_OWNER_URL` and `DATABASE_ADMIN_URL` keep their user, password, host, port and query and point at database `fairy_wt_x`; every other line is unchanged
Proof: run unit | ✓ tests/repo/worktree.test.ts > the worktree env has its own ports, databases and compose project

**C4** - A key the source `.env` already sets (`PORT`, `E2E_PORT`, `COMPOSE_PROJECT_NAME`) appears exactly once in the result, with the worktree's value
Proof: run unit | ✓ tests/repo/worktree.test.ts > a key already in the source env is replaced, not repeated

### S2 - The end-to-end settings

**C5** - The end-to-end port and database come from the shell first, then `.env`, then `3100` and `fairy_e2e`: no setting gives `3100`/`fairy_e2e`; `.env` with `E2E_PORT=3105` and `E2E_DATABASE=fairy_e2e_wt_a` gives those; the shell's `E2E_PORT=3200` beats `.env`'s `3105`
Proof: run unit | ✓ tests/repo/worktree.test.ts > the e2e port and database come from the shell, then .env, then the defaults

**C19** - An empty value counts as unset: shell `E2E_PORT=` and `E2E_DATABASE=` fall through to `.env`'s `3105` and `fairy_e2e_wt_a`, and empty values in `.env` to `3100` and `fairy_e2e`; the same for `PORT` and `VITE_PORT`
Proof: run unit | ✓ tests/repo/worktree.test.ts > an empty value counts as unset

**C20** - `pnpm dev`'s ports come from the shell, then `.env`, then `3000` and `5173`: `.env` `PORT=3004` `VITE_PORT=5177` gives those; shell `PORT=3300` `VITE_PORT=5300` beats them; each key falls back on its own; and the Vite config takes its port and proxy target from that rule
Proof: run unit | ✓ tests/repo/worktree.test.ts > the dev ports come from the shell, then .env, then 3000 and 5173
Proof: run unit | ✓ tests/repo/worktree.test.ts > the Vite config takes its port and proxy target from devPorts

### S3 - `pnpm worktree`

**C6** - In a fresh clone, `pnpm worktree add proof/c6` exits 0 and leaves `../fairy-proof-c6` on branch `proof/c6` with `node_modules`, a `.env` holding `WORKTREE_SLOT=1`, `PORT=3001` and `VITE_PORT=5174`, and a database `fairy_wt_proof_c6` holding every migration in `db/migrations`
Proof: `scripts/test-worktree.sh add`

**C7** - With ports 3000 and 5173 free, the worktree's `pnpm dev` answers `GET http://localhost:5174/health/live` with 200 (Vite proxying to its own API on 3001); then the clone's own `pnpm dev` answers on 5173 while the worktree's still answers on 5174
Proof: `scripts/test-worktree.sh dev`

**C8** - `pnpm e2e --project phone` passes in the clone and in its worktree started at the same time
Proof: `scripts/test-worktree.sh e2e`

**C9** - `pnpm worktree remove proof/c9` exits 0; the directory, `fairy_wt_proof_c9` and `fairy_e2e_wt_proof_c9` are gone, branch `proof/c9` remains, and the next `add` gets slot 1 again
Proof: `scripts/test-worktree.sh remove`

**C10** - Refusals change nothing: `add` of a branch whose worktree exists exits 1 and leaves its `.env` byte-identical; `remove` of a worktree with an uncommitted file exits 1 and its directory and database remain; an unknown subcommand exits 2
Proof: `scripts/test-worktree.sh refuse`

**C11** - When Postgres can't be reached, `add proof/c11` exits 1 and rolls back: no `../fairy-proof-c11` directory, no `proof/c11` branch, no worktree registered
Proof: `scripts/test-worktree.sh rollback`

**C14** - When a migration fails after the worktree and its database exist, `add proof/c14` exits 1 and rolls back: no `../fairy-proof-c14` directory, no `proof/c14` branch, no worktree registered, no `fairy_wt_proof_c14` database
Proof: `scripts/test-worktree.sh rollback-migrate`

**C15** - When Postgres can't be reached, `remove proof/c15` exits 1 and keeps the directory and `fairy_wt_proof_c15`; once Postgres answers, `remove` takes both
Proof: `scripts/test-worktree.sh remove-offline`

**C16** - When `add` of a branch that already existed fails and rolls back, the branch is kept at the commit it had
Proof: `scripts/test-worktree.sh rollback-existing`

**C17** - `add proof/c17` of a branch that exists only as `origin/proof/c17` checks out a local `proof/c17` at that commit, tracking `origin/proof/c17`
Proof: `scripts/test-worktree.sh add-remote`

**C18** - `remove` of a worktree whose `.env` is gone drops its database with the main checkout's credentials, exit 0
Proof: `scripts/test-worktree.sh remove-no-env`

**C21** - Two `add`s started at the same time both exit 0, one on slot 1 and one on slot 2, with different `PORT`s, and one says it waited for the other
Proof: `scripts/test-worktree.sh add-concurrent`

**C22** - When Postgres drops the lock's connection while `add` runs, `add` says `Lost a Postgres connection` and still exits 0 with its database made
Proof: `scripts/test-worktree.sh lock-dropped`

### S4 - Documented

**C12** - `docs/conventions/worktrees.md` names `pnpm worktree add` and `pnpm worktree remove`, the slot's ports (`3000 + slot`, `5173 + slot`, `3100 + slot`), the databases `fairy_wt_<slug>` and `fairy_e2e_wt_<slug>`, and that sessions share cookies across ports on `localhost`; `AGENTS.md` links it under Conventions
Proof: run unit | ✓ tests/repo/worktree.test.ts > the worktree convention documents the command and AGENTS.md links it

**C13** - `docs/adr/0018-a-database-per-worktree.md` records the shared-database and `.worktreeinclude` options and the choice, the ADR index lists it, and the convention links it
Proof: run unit | ✓ tests/repo/worktree.test.ts > ADR 0018 records the options and is linked

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| collisions from the ticket (5) | `.env` C3 C6 · dev ports C3 C7 · compose project C3 · dev database C3 C6 · e2e port and database C5 C8 | - |
| subcommands (3) | `add` C6 · `remove` C9 · unknown C10 | - |
| where `add` finds the branch (3) | local C16 · `origin` only C17 · new from `main` C6 | - |
| where `remove` finds credentials (2) | worktree `.env` C9 · main checkout `.env` C18 | - |
| dev ports sources (3) | shell C20 · `.env` C20 C7 · default C20 | - |
| keys written to the worktree `.env` (10) | `PORT` C3 · `VITE_PORT` C3 · `PUBLIC_URL` C3 · `E2E_PORT` C3 · `E2E_DATABASE` C3 · `COMPOSE_PROJECT_NAME` C3 · `WORKTREE_SLOT` C3 · `DATABASE_URL` C3 · `DATABASE_OWNER_URL` C3 · `DATABASE_ADMIN_URL` C3 | - |
| e2e settings sources (3) | shell C5 · `.env` C5 · default C5 | - |
| slug rule (4 examples) | slash and case C1 · over 40 C1 · no letter or digit C1 · directory and database names C1 | - |
| places that read the slot's settings (3) | Nest app via `main.ts` loading `.env` C7 · Vite config C7 · Playwright config and `e2e-server.mjs` C5 C8 | - |

## Swept

- validation: C1, C10, C19
- failure modes: C11, C14, C15, C16
- idempotency: C10
- authorization: n/a - a local developer command; it uses the local Postgres superuser from `.env`, as `pnpm db:migrate` already does
- concurrency: C7, C8, C21
- data lifecycle: C9
- dependency failure: C11, C15, C22
- state transitions: C9, C10
- observability: n/a - a local command; it prints each step and the error that stopped it

## Out of scope

- Separate session cookies per worktree: browsers key cookies by host, not port, so two worktrees on `localhost` share them. Documented (C12) rather than fixed.
- A separate Postgres or mock issuer per worktree: the shared compose ones are enough once databases are separate.

## Handoff

- **Settled mid-build:** none
- **Dispatched:** Verifier at `7d53d49` - returned, FAIL with 8 findings, closed in `e0b07dc` (C15-C20 appended); resumed at `4a789aa` for C15-C20 - returned, 1 finding on C17, closed in `c0e68f7`; resumed at `e933233` for C21 - returned, 1 finding (lost lock connection), closed in `fabb18f` with C22
- **Boundary:** C1-C14 closed at `7d53d49`
- **Abandoned:** branching new worktrees from a bare `main`: in a clone without a local `main`, git checked out `main` instead of creating the branch; now `--no-track` from `main` or `origin/main`
