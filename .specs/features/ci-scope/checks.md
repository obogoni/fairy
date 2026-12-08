# CI scope checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`
Run unit: `pnpm exec vitest run --project unit tests/repo/ci-scope.test.ts tests/repo/ci-workflow.test.ts --reporter=verbose`
Plan: none - ticket #48, small gardening change with no one-way door

## Intent

Every pull request runs all eight CI gates, even one that only changes documentation: PR #56 (35 `.png`, 34 `.dc.html` and 2 `.md` under `docs/design/` and `.design/`) waited about 5 minutes, 3 of them end to end. After this ships, a pull request whose changed files are all `*.md`, or under `docs/`, `.design/` or `.specs/`, runs install, format, lint, types, the migrations gate and the unit tests (which read docs), and skips integration tests, schema sync, build and end to end. The four required checks still report, as passed or skipped, so it can merge. Any other pull request, and every push to `main`, runs all eight gates as today.

15 checks in 3 slices · 0 one-way doors · 0 open, of which 0 block

## Checks

### S1 - `scripts/ci-scope.sh`

**C1** - A branch whose changed files are `AGENTS.md`, `.claude/skills/fairy/SKILL.md`, `docs/design/x/01-hoje.png`, `docs/design/x/source/hoje.dc.html`, `.design/ai-assistant.md` and `.specs/features/f/proofs.md` prints `docs-only=true` and exits 0
Proof: run unit | ✓ tests/repo/ci-scope.test.ts > ci scope > docs, design and spec files alone are docs-only

**C2** - One file outside the docs beside a docs file prints `docs-only=false` and exits 0, for each of `package.json`, `pnpm-lock.yaml`, `src/server/main.ts`, `src/client/app.css`, `db/migrations/0002_x.sql`, `.github/workflows/ci.yml`, `.claude/settings.json`, `Dockerfile`, `src/docs/a.png`, `docsx/a.png`, `notes.mdx` and `a.md.ts`
Proof: run unit | ✓ tests/repo/ci-scope.test.ts > ci scope > any file outside the docs is not docs-only

**C3** - Renaming `src/a.ts` to `docs/a.ts` prints `docs-only=false`: the old path counts
Proof: run unit | ✓ tests/repo/ci-scope.test.ts > ci scope > a rename out of the code into docs is not docs-only

**C4** - A branch with no changed file against the base prints `docs-only=false`
Proof: run unit | ✓ tests/repo/ci-scope.test.ts > ci scope > no changed file is not docs-only

**C5** - A base ref that does not exist exits non-zero and prints no `docs-only=` line
Proof: run unit | ✓ tests/repo/ci-scope.test.ts > ci scope > an unknown base ref fails

**C6** - With `GITHUB_OUTPUT` set to a file, the script appends `docs-only=true` (or `false`) as a line of that file
Proof: run unit | ✓ tests/repo/ci-scope.test.ts > ci scope > the result is written to GITHUB_OUTPUT

**C7** - A file name with a space and a non-ASCII letter under `docs/` (`docs/design/tela início.png`) still counts as docs
Proof: run unit | ✓ tests/repo/ci-scope.test.ts > ci scope > file names with spaces and accents are matched as written

### S2 - The CI workflow

**C8** - The `checks` job runs `scripts/ci-scope.sh "origin/${{ github.base_ref }}"` only when `github.event_name == 'pull_request'`, and exposes the step's `docs-only` as the job output `docs-only`
Proof: run unit | ✓ tests/repo/ci-workflow.test.ts > the checks job decides the scope on pull requests only

**C9** - `build` and `e2e` run only when `needs.checks.outputs.docs-only != 'true'`, so an empty output (every push to `main`, or a scope step that never ran) runs them
Proof: run unit | ✓ tests/repo/ci-workflow.test.ts > build and end to end skip on docs-only pull requests

**C10** - In the `test` job, the unit tests run in a step with no condition; the integration tests and the schema sync each run in a step with `if: needs.checks.outputs.docs-only != 'true'`; and the `postgres` and `oidc` service images are empty when docs-only, their usual images otherwise
Proof: run unit | ✓ tests/repo/ci-workflow.test.ts > the test job runs only unit tests on docs-only pull requests

**C11** - The four job names are still exactly the `protect-main` required checks: `Install, format, lint, types, migrations`, `Unit and integration tests, schema in sync`, `Build`, `End to end, phone and desktop`
Proof: run unit | ✓ tests/repo/ci-workflow.test.ts > job names match the required checks

**C12** - The eight gates and their order are unchanged for a full run
Proof: run unit | ✓ tests/repo/ci-workflow.test.ts > ci workflow runs the eight gates on pull requests

### S3 - Documented

**C13** - ADR 0019 exists and is in the ADR index as Accepted
Proof: run unit | ✓ tests/repo/ci-workflow.test.ts > adr 0019 records the docs-only scope

**C14** - `docs/conventions/tests-and-ci.md` links ADR 0019 and names the gates a docs-only pull request runs and skips
Proof: run unit | ✓ tests/repo/ci-workflow.test.ts > tests-and-ci names the gates a docs-only pull request runs

**C15** - No end-to-end test, integration test, their support files, `playwright.config.ts` or `scripts/e2e-server.mjs` mentions a path under `docs/`, `.design/` or `.specs/`, or a `.md` file: a docs-only pull request skips those gates, so a docs file they read could break `main` unseen. `tests/e2e/install.spec.ts` compares the served icons with `src/client/public/assets/app/`, which `tests/repo/agenda-slice.test.ts` holds to the design's files
Proof: run unit | ✓ tests/repo/ci-scope.test.ts > no integration or end-to-end test reads a docs-only path

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| docs places (4) | `*.md` anywhere C1 · `docs/` C1 C7 · `.design/` C1 · `.specs/` C1 | - |
| files that break gates without TypeScript, from #48 (8) | `package.json` C2 · lockfile C2 · `db/migrations/` C2 · CSS C2 · workflows C2 · `Dockerfile` C2 · `.claude/` config C2 · TypeScript C2 | - |
| lookalikes (4) | `src/docs/` C2 · `docsx/` C2 · `.mdx` C2 · `.md.ts` C2 | - |
| diff shapes (4) | add C1 · rename C3 · empty C4 · bad base C5 | - |
| jobs, docs-only vs full (4) | checks C8 · test C10 · build C9 · e2e C9 | - |
| events (2) | `pull_request` C8 C9 · `push` to `main` C8 C9 | - |
| tests that read docs (3 levels) | unit `tests/repo/` runs on docs-only C10 · integration none C15 · end to end none C15 | - |
| required checks (4) | `Install, format, lint, types, migrations` C11 · `Unit and integration tests, schema in sync` C11 · `Build` C11 · `End to end, phone and desktop` C11 | - |

## Swept

- validation: C2, C7 - lookalike paths and odd file names
- failure modes: C4, C5, C9 - an empty diff, a bad base and an output that never got written all run every gate
- idempotency: n/a - the script only reads git and appends one output line
- authorization: n/a - no new permission; the workflow keeps `contents: read`
- concurrency: existing - `concurrency: ci-${{ github.ref }}` cancels the older run of the same PR
- data lifecycle: n/a - nothing stored
- dependency failure: C5 - a base the fetch did not bring fails the step and so the required check
- state transitions: n/a - the scope is decided once per run, from the diff alone
- observability: C1 C2 - the script prints the verdict, and the files that forced a full run, in the job log

## Out of scope

- A docs-only merge to `main` still runs every gate, and `deploy.yml` then ships an image with no code change. Kept, as #48 asks: the deploy follows a full run on `main`.

## Handoff

- **Settled mid-build:** "yes, update #48 and implement it" - the docs-only rule is by path (`*.md`, `docs/`, `.design/`, `.specs/`), not Markdown only; #48 updated to match
- **Dispatched:** Verifier at `87c486a` - returned, FAIL with 2 findings (end to end read the design's icons under `docs/`; C12 did not hold the order inside jobs), closed in `c319e39` with C15 appended; resumed at `c319e39` for C12 and C15 - returned, 1 finding (C15 missed paths built with `join`), closed in `dfe492a`
- **Boundary:** C1-C14 closed at `87c486a`, C15 at `dfe492a`
- **Abandoned:** none
