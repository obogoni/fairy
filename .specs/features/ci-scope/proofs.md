# ci-scope proofs

**HEAD**: dfe492a
**Tree**: clean
**Shell**: /bin/sh
**Result**: 18 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ tests/repo/ci-scope.test.ts > ci scope > docs, design and spec files alone are docs-only` | pass |
| C2 | `run unit / ✓ tests/repo/ci-scope.test.ts > ci scope > any file outside the docs is not docs-only` | pass |
| C3 | `run unit / ✓ tests/repo/ci-scope.test.ts > ci scope > a rename out of the code into docs is not docs-only` | pass |
| C4 | `run unit / ✓ tests/repo/ci-scope.test.ts > ci scope > no changed file is not docs-only` | pass |
| C5 | `run unit / ✓ tests/repo/ci-scope.test.ts > ci scope > an unknown base ref fails` | pass |
| C6 | `run unit / ✓ tests/repo/ci-scope.test.ts > ci scope > the result is written to GITHUB_OUTPUT` | pass |
| C7 | `run unit / ✓ tests/repo/ci-scope.test.ts > ci scope > file names with spaces and accents are matched as writte` | pass |
| C8 | `run unit / ✓ tests/repo/ci-workflow.test.ts > the checks job decides the scope on pull requests only` | pass |
| C9 | `run unit / ✓ tests/repo/ci-workflow.test.ts > build and end to end skip on docs-only pull requests` | pass |
| C10 | `run unit / ✓ tests/repo/ci-workflow.test.ts > the test job runs only unit tests on docs-only pull requests` | pass |
| C11 | `run unit / ✓ tests/repo/ci-workflow.test.ts > job names match the required checks` | pass |
| C12 | `run unit / ✓ tests/repo/ci-workflow.test.ts > ci workflow runs the eight gates on pull requests` | pass |
| C13 | `run unit / ✓ tests/repo/ci-workflow.test.ts > adr 0019 records the docs-only scope` | pass |
| C14 | `run unit / ✓ tests/repo/ci-workflow.test.ts > tests-and-ci names the gates a docs-only pull request runs` | pass |
| C15 | `run unit / ✓ tests/repo/ci-scope.test.ts > no integration or end-to-end test reads a docs-only path` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| tests/repo/ci-workflow.test.ts > adr 0019 records the docs-only scope 0ms
 ✓ |unit| tests/repo/ci-workflow.test.ts > tests-and-ci names the gates a docs-only pull request runs 0ms
 ✓ |unit| tests/repo/ci-scope.test.ts > ci scope > docs, design and spec files alone are docs-only 234ms
 ✓ |unit| tests/repo/ci-scope.test.ts > ci scope > any file outside the docs is not docs-only 1298ms
 ✓ |unit| tests/repo/ci-scope.test.ts > ci scope > a rename out of the code into docs is not docs-only 208ms
 ✓ |unit| tests/repo/ci-scope.test.ts > ci scope > no changed file is not docs-only 109ms
 ✓ |unit| tests/repo/ci-scope.test.ts > ci scope > an unknown base ref fails 204ms
 ✓ |unit| tests/repo/ci-scope.test.ts > ci scope > the result is written to GITHUB_OUTPUT 291ms
 ✓ |unit| tests/repo/ci-scope.test.ts > ci scope > file names with spaces and accents are matched as written 288ms
 ✓ |unit| tests/repo/ci-scope.test.ts > no integration or end-to-end test reads a docs-only path 7ms

 Test Files  2 passed (2)
      Tests  15 passed (15)
   Start at  01:22:42
   Duration  2.81s (tests 96%, import 3%, transform 1%)
```
