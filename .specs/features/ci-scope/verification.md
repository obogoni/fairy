# CI scope verification

**Verdict**: PASS
**Proofs**: `proofs.md` at dfe492a
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `ci-scope.test.ts` `docs, design and spec files alone are docs-only` | yes - exact stdout and status on all six paths, one per docs place |
| C2 | `ci-scope.test.ts` `any file outside the docs is not docs-only` | yes - each of the 12 paths on its own branch reset to `main`, beside a docs file, exact stdout |
| C3 | `ci-scope.test.ts` `a rename out of the code into docs is not docs-only` | yes - without `--no-renames` git prints only `docs/a.ts` (tried), so the test would go red |
| C4 | `ci-scope.test.ts` `no changed file is not docs-only` | yes |
| C5 | `ci-scope.test.ts` `an unknown base ref fails` | yes - non-zero status and no `docs-only=` in stdout |
| C6 | `ci-scope.test.ts` `the result is written to GITHUB_OUTPUT` | yes - appends after an existing line, both values, whole file compared |
| C7 | `ci-scope.test.ts` `file names with spaces and accents are matched as written` | yes - with the default `core.quotePath` the accented path is quoted and would read as not docs |
| C8 | `ci-workflow.test.ts` `the checks job decides the scope on pull requests only` | yes - exact `run`, `if`, `id` and job output |
| C9 | `ci-workflow.test.ts` `build and end to end skip on docs-only pull requests` | yes - pins the exact `if` string; that an empty output runs them is GitHub's rule (a missing property reads as `''`, per GitHub's contexts docs), not testable here |
| C10 | `ci-workflow.test.ts` `the test job runs only unit tests on docs-only pull requests` | yes - unit step unconditioned, int and schema steps and both service images pinned exactly, test job has no `if` |
| C11 | `ci-workflow.test.ts` `job names match the required checks` | yes - exact names in order; matches the live `main` rules (`gh api repos/obogoni/fairy/rules/branches/main`) |
| C12 | `ci-workflow.test.ts` `ci workflow runs the eight gates on pull requests` | yes - at c319e39 also asserts step order in `checks` (install, format, typecheck, migrations, scope) and `test` (unit, int, schema); a missing step reads as -1 and breaks the sort, so swapping unit and integration or gate 6 before gate 5 goes red |
| C13 | `ci-workflow.test.ts` `adr 0019 records the docs-only scope` | yes |
| C14 | `ci-workflow.test.ts` `tests-and-ci names the gates a docs-only pull request runs` | yes - link, the four places, and the runs/skips sentences |
| C15 | `ci-scope.test.ts` `no integration or end-to-end test reads a docs-only path` | partly - catches the old `install.spec.ts:47` literal (`` `docs/design/...` ``), `./docs/`, `'.specs/STATE.md'` and `'x.md'`, and its count floors stop an empty file list; misses a path built from segments: `join('docs', 'design', f)`, `readdirSync('docs')`, `const DIR = 'docs'` then `` `${DIR}/x` `` all pass (tried the regex on each). The `install.spec.ts` change holds: it now compares with `src/client/public/assets/app/`, and `tests/repo/agenda-slice.test.ts` `the app icons are the design's files, byte for byte` (unit, runs on docs-only) holds all three icons to `docs/design/agenda-screens/icons/` |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| A docs-only pull request can break end to end, which it skips: main turns red after the merge and the deploy is held | `tests/e2e/install.spec.ts:47` compares the served icons byte for byte with `docs/design/agenda-screens/icons/{icon-192,icon-512,apple-touch-icon}.png`. A design PR that only changes those files is docs-only (`docs/*`), so gate 8 skips; the push to `main` then runs it and fails. #48 and ADR 0019 say tests that read docs must keep running, but they list only `tests/repo/`. | Move the byte comparison of `src/client/public/assets/app/*.png` with the design icons into a unit test under `tests/repo/` (it runs on docs-only PRs), keep the e2e check that they are served; or keep that icon folder out of docs-only. Add a check that no e2e or integration test reads a docs-only path | `c319e39` - e2e compares with `src/client/public/assets/app/`; C15 keeps e2e and integration off docs paths |
| C12 does not hold the order it claims: the gates inside a job can be reordered and no test fails | `ci-workflow.test.ts` `ci workflow runs the eight gates...` checks `jobRunning` and `needs` only; with the diff's split of gate 5, swapping the unit and integration steps, or running gate 6 before gate 5, stays green | Assert the order of the gate steps inside `checks` and `test` | `c319e39` - C12's test asserts step order in `checks` and `test`; swapping unit and integration turns it red |
| C15's guard misses a docs path built from segments, the `join` form this repo's own tests use | The regex for `docs/`, `.design/` or `.specs/` needs the slash in the literal: `readFileSync(join('docs', 'design', 'agenda-screens', 'icons', f))` in an e2e or integration test passes C15 and reintroduces the first finding | Also fail on a quoted bare segment, e.g. a quoted `docs`, `.design` or `.specs` | `dfe492a` - C15's test also fails on a quoted bare `docs`, `.design` or `.specs`; `join('docs', 'design')` added to an e2e file turns it red |
