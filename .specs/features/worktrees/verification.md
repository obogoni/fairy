# Worktrees verification

**Verdict**: PASS
**Proofs**: `proofs.md` at 4a789aa (round 2; fixes in e0b07dc)
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `tests/repo/worktree.test.ts` `a branch becomes a slug, a directory and a database name`; `a slug over 40 characters or without a letter or digit is refused` | yes - exact `toEqual` on the ticket's example, 40 accepted and 41 refused on both sides of the bound, empty and punctuation-only refused |
| C2 | `tests/repo/worktree.test.ts` `the slot is the lowest free one from 1 to 9` | yes - `[]`, `[1, 2, 4]`, a gap at 1, the last slot 9 and all nine refused |
| C3 | `tests/repo/worktree.test.ts` `the worktree env has its own ports, databases and compose project` | yes - every key by exact value, the three URLs compared whole (user, password, host, port, query), other lines checked present and in order |
| C4 | `tests/repo/worktree.test.ts` `a key already in the source env is replaced, not repeated` | yes - `PORT` present twice in the source and still written once, with the worktree's value |
| C5 | `tests/repo/worktree.test.ts` `the e2e port and database come from the shell, then .env, then the defaults` | yes - all three sources and both keys |
| C6 | `scripts/test-worktree.sh add` | yes - branch, `node_modules`, the three `.env` lines with `grep -qx`, and `schema_migrations` count equal to the files in `db/migrations` |
| C7 | `scripts/test-worktree.sh dev` | yes - 5174 answers `/health/live` while 3000 is checked free, so the proxy can only reach 3001; then 5173 and 5174 both answer |
| C8 | `scripts/test-worktree.sh e2e` | yes - both runs start in the background together, `reuseExistingServer: false` makes a shared port fail, both exit codes asserted 0 |
| C9 | `scripts/test-worktree.sh remove` | yes - the e2e database is created first so its drop is proven, directory, both databases, kept branch and slot 1 reused |
| C10 | `scripts/test-worktree.sh refuse` | yes - exit codes 1, 1, 2 asserted exactly, `.env` compared with `cmp`, directory and database present after the refused remove |
| C11 | `scripts/test-worktree.sh rollback` | yes - directory, branch, registered worktrees and database all asserted absent (the refusal happens before anything is created, so no rollback code runs) |
| C12 | `tests/repo/worktree.test.ts` `the worktree convention documents the command and AGENTS.md links it` | yes - the commands, the three port formulas, both database names and the link are held, and the cookie claim is now the exact sentence naming host, port and `localhost` |
| C13 | `tests/repo/worktree.test.ts` `ADR 0018 records the options and is linked` | yes - both options asserted by their bold headings inside `## Alternatives considered` only, the choice inside `## Decision` only, plus the index and convention links |
| C14 | `scripts/test-worktree.sh rollback-migrate` | yes - a committed failing migration, exit 1, and directory, branch, worktree and `fairy_wt_proof_c14` asserted absent |
| C15 | `scripts/test-worktree.sh remove-offline` | yes - the worktree's `.env` points at port 1, then exit 1, directory and `fairy_wt_proof_c15` asserted present; with the `.env` restored a second `remove` takes both. With the old order (git first) the directory check fails |
| C16 | `scripts/test-worktree.sh rollback-existing` | yes - `proof/c16` exists before `add`, the failing migration forces the rollback, exit 1 asserted, and `git rev-parse proof/c16` compared to the commit taken before; dropping the `!branchExists` guard fails it |
| C17 | `scripts/test-worktree.sh add-remote` | no - the branch and its upstream `origin/proof/c17` are held, but `origin/proof/c17` is set to `HEAD`, which is also `main`, so "at that commit" would pass if `add` branched from `main` |
| C18 | `scripts/test-worktree.sh remove-no-env` | yes - the worktree's `.env` is deleted, `wt remove` runs under `set -e` so a failing fallback exits the scenario, and the directory and `fairy_wt_proof_c18` asserted gone |
| C19 | `tests/repo/worktree.test.ts` `an empty value counts as unset` | yes - empty shell values fall to `.env` and empty `.env` values to the defaults, for all four keys, by exact `toEqual` |
| C20 | `tests/repo/worktree.test.ts` `the dev ports come from the shell, then .env, then 3000 and 5173`; `the Vite config takes its port and proxy target from devPorts` | yes - default, `.env`, shell over `.env` and a per-key mix by exact value; the config test matches source text (`devPorts(process.env, loadEnv(` and the port and proxy lines), which I confirmed by loading `vite.config.mts`: shell `PORT=3333` gives proxy `http://localhost:3333`, empty `VITE_PORT` gives 5173 |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| `remove` with Postgres down removes the worktree, then fails and leaves both databases behind; a second `remove` refuses because the worktree is gone, and a later `add` of that branch refuses because the database exists | `scripts/worktree.mts` `remove`: `git worktree remove` runs before `withAdmin` connects; no check covers it | connect (or `select 1`) before `git worktree remove`, keeping the dirty-worktree refusal before any drop; add a `remove` scenario with Postgres unreachable asserting exit 1 and the directory still there | e0b07dc C15 |
| A failed `add` of an existing branch must keep the branch, and no test proves it: dropping the `!branchExists` guard leaves every proof green and deletes the user's branch on rollback | `scripts/worktree.mts` rollback `if (!branchExists) git branch -D`; C14 uses a new branch only | add a `rollback-migrate` variant on a branch that exists before `add`, asserting it is still there with the same commit | e0b07dc C16 |
| `add` of a branch that exists only on `origin` (`--track -b ... origin/<branch>`) is documented and untested | `docs/conventions/worktrees.md` "uses the branch if it exists, locally or on `origin`"; no scenario in `scripts/test-worktree.sh` creates a remote-only branch | add a scenario that pushes a branch to the clone's origin, deletes it locally, runs `add` and asserts the worktree tracks `origin/<branch>` | e0b07dc C17 |
| An empty `E2E_PORT` in the shell gives port 0 instead of falling back to `.env` or 3100 | own example: `e2eSettings({ E2E_PORT: '' }, 'E2E_PORT=3105\n')` returns `{ port: 0, database: 'fairy_e2e' }`; same `??` in `vite.config.mts` for `PORT`/`VITE_PORT` | treat an empty value as unset (a logical-or fallback or a helper), and add that case to C5's test | e0b07dc C19 |
| Vite's shell-over-`.env` precedence is a rule with no test: C7 exercises only the `.env` path | `vite.config.mts` `{ ...loadEnv(mode, import.meta.dirname, ''), ...process.env }`; no check names it | either extract the merge into `worktree-env.ts` beside `e2eSettings` and unit-test shell, `.env`, default, or name the rule in a check | e0b07dc C20 |
| `remove`'s fallback to the main checkout's `.env` for credentials when the worktree has none is untested | `scripts/worktree.mts` `adminUrl(Object.keys(env).length > 0 ? env : readEnv(join(main, '.env')))`; C9 always has a worktree `.env` | add a `remove` case with the worktree's `.env` deleted, or drop the fallback | e0b07dc C18 |
| C12 asserts the word "cookies", not that sessions are shared across ports on `localhost` | `tests/repo/worktree.test.ts` `expect(doc).toMatch(/cookies/i)` | match the claim, e.g. `/cookies per host, not per port/` and `localhost` | e0b07dc C12 |
| C13 asserts `/share/i`, which "the shared compose Postgres" in the Decision already matches; the shared-database alternative could be deleted and the test stays green | `tests/repo/worktree.test.ts` `expect(adr).toMatch(/share/i)` | assert the alternative's heading, e.g. `Share the \`fairy\` dev database` under `## Alternatives considered` | e0b07dc C13 |
| C17 sets `origin/proof/c17` to the same commit as `main`, so its "at that commit" assertion cannot tell a remote checkout from a branch off `main` | `scripts/test-worktree.sh` `add-remote`: `git update-ref refs/remotes/origin/proof/c17 HEAD` after `git checkout -q -B main` | point `origin/proof/c17` at a commit that is not `main` (e.g. a new commit made on a temporary branch, then the local branch deleted) and assert `proof/c17` is at it and not at `main` | c0e68f7 C17 |

Own examples that held: slug `Feat/Ação-Única` -> `feat-a-o-nica`, `123` -> `fairy_wt_123`, 39 letters plus `//` -> 39; env rewrite of a source with `export PORT=3000`, a later `PORT = 3999`, a quoted `DATABASE_URL` with `%40` in the password, a non-default host and port and a two-parameter query, and no trailing newline -> one `PORT=3009`, URL kept whole with only the path changed, `FOO=bar` kept; e2e `.env` with quoted values and `export` read correctly.
