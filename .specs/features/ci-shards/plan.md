# CI shards

**Approved**: 2026-12-20 - user: "I approve, go ahead and build it"
**Settled mid-build:** none
**Review:** sent at 154ab78
**Fix pass:** done - finding 1 (criterion 16): PR #89's description now shows the four runs, the equal test counts and why 4 and 2 were chosen, and the diagram says 4 e2e shards; no code changed. Notes left as notes, listed in the report
**Break the plan:** round 1 - critical: 0, high: 1 - H1 a `--shard=i/N` whose N differs from the matrix length runs green while a block of files never runs, and at every N the last shard holds every screenshot test, so one dropped matrix entry silently drops them all: the shard argument is now built from `strategy.job-index` and `strategy.job-total` (criteria 1, 11), and the repo test rejects any other shard argument (criterion 12); Must never row 3 now points at that guard instead of a one-time count

## Problem

A code PR waits about 10 minutes for every full CI run, and the e2e job grows with every slice. PR #87's run `50505601426` (10.0 min):

| Job | Time | Biggest steps |
| --- | --- | --- |
| Install, format, lint, types, migrations | 0.9 min | Prettier and ESLint 25 s |
| Unit and integration tests, schema in sync | 2.3 min | integration tests 88 s, containers 23 s |
| Build | 0.5 min | |
| End to end, phone and desktop | 6.4 min | Playwright 305 s, containers 19 s, `playwright install` 18 s, screenshot image pull 18 s |

The critical path is checks → tests → e2e, about 9.6 min. Playwright uses its default workers on a 4-CPU runner and is not sharded (`playwright.config.ts`); the integration tests run one file at a time (`vitest.config.ts`, `fileParallelism: false`), because the files share one database.

The owner pays: every PR waits for it, and so does every deploy.

When this ships, the same tests run in shards on parallel runners, a full run takes about 5 minutes, and the order stays: e2e starts only after the unit and integration tests pass (user, 2026-12-20: "we should wait for the cheap test first").

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A PR merges with a failing, cancelled or never-run shard | The required check names move to two summary jobs that run with `always()` and fail unless every shard they need succeeded (or, for e2e, was skipped on a docs-only PR) | 3, 4, 5, 6 |
| e2e runs before the unit and integration tests pass | Every e2e shard `needs` every test shard and `build` | 7 |
| A test stops running without anyone noticing (a shard's denominator differs from the matrix, a project is dropped) | Every `--shard` argument is built from `strategy.job-index` and `strategy.job-total`, never a literal, and `tests/repo/ci-workflow.test.ts` rejects any other; this PR also shows the same counts before and after | 1, 9, 11, 12, 16 |
| A docs-only PR is blocked | The e2e summary accepts `skipped` only when `docs-only` is `true` | 5 |
| A push to `main` deploys without every shard having passed | The summary jobs and the shards carry no PR-only condition, so a push runs them all and the deploy workflow reads the run's conclusion | 6 |
| The schema-sync gate or the unit tests run zero times | They run in exactly one test shard | 2 |
| A failed e2e shard's diff images are lost | Each shard uploads `test-results/` on failure under its own artifact name | 10 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| `playwright test --shard=x/y` splits by file unless `fullyParallel` is on | doc, sandbox | https://playwright.dev/docs/test-sharding, read 2026-12-20: "By default, this means Playwright will shard test files." Locally on 2026-12-20, `--list --shard=n/3` gave 188, 185 and 170 tests of 543 |
| A shard with tests of a project that has `dependencies` also runs those dependencies (the `screens-browser` setup) | doc, sandbox | https://playwright.dev/docs/test-projects#dependencies, read 2026-12-20: "If those tests belong to a project with dependencies, all tests from those dependencies will also run." Locally, `screens-browser` was listed only in the shard that held `screens-*` tests |
| `vitest run --project integration --shard=x/y` splits the integration files, and each shard runs `globalSetup` (its own migrated database) | doc, sandbox | https://vitest.dev/guide/improving-performance#sharding: "Vitest splits your test files, not your test cases, into shards." Locally on 2026-12-20, `--shard=1/2` and `2/2` listed 10 files each; `--shard=2/2` ran alone: 10 files, 86 tests passed, 59 s |
| A job skipped by `if` reports success to a required check; a job skipped because a job it needs failed "may not block merging" | doc | https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks, read 2026-12-20 |
| `actions/upload-artifact@v4` refuses a second upload under the same name in one run | doc | https://github.com/actions/upload-artifact#breaking-changes: uploading to the same named artifact multiple times is no longer possible in v4 |
| Restoring a browser cache takes about as long as downloading the browser | doc | https://playwright.dev/docs/ci#caching-browsers, read 2026-12-20: "Caching browser binaries is not recommended, since the amount of time it takes to restore the cache is comparable to the time it takes to download the binaries." See Q3 |
| The `protect-main` ruleset requires the checks by job name: `Install, format, lint, types, migrations`, `Unit and integration tests, schema in sync`, `Build`, `End to end, phone and desktop`, strict | production | `gh api repos/obogoni/fairy/rulesets/28016692`, read-only, 2026-12-20 |

## Shape

This reuses the existing jobs, services and scope outputs, splitting two jobs into matrix shards with one summary job each that keeps the required name. No rule changes an app outcome; the CI shape is held by `tests/repo/ci-workflow.test.ts`, which parses `ci.yml`.

1. a PR or push enters `.github/workflows/ci.yml` (exists) - `checks` job (exists) decides `docs-only`
2. test shards (door 1) - each with its own Postgres and mock issuer: shard 1 runs the unit tests, its share of the integration files and the schema-sync gate; the others run their share of the integration files
3. `build` job (exists) - in parallel with step 2, uploads `dist`
4. e2e shards (door 1) - start after every test shard and `build` succeed; each runs its share of the Playwright files against `dist`, at both widths
5. summary jobs (door 1) - `Unit and integration tests, schema in sync` and `End to end, phone and desktop`, which the ruleset requires; each passes only on its rule (criteria 4, 5)
6. out: the workflow's conclusion, which the deploy workflow (exists) reads on `push` to `main`

```mermaid
flowchart LR
    A[1. ci.yml checks job - exists] --> B[2. test shards - door 1]
    A --> C[3. build job - exists]
    B --> D[4. e2e shards - door 1]
    C --> D
    B --> E[5. tests summary - door 1]
    D --> F[5. e2e summary - door 1]
    E --> G[6. CI conclusion read by deploy workflow - exists]
    F --> G
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | "the test job" and "the e2e job" become a set of shards and a summary; a required check now means "every shard passed" |
| stored data | nothing to migrate |
| readers | the `protect-main` ruleset (names unchanged); the deploy workflow (`workflow_run` conclusion, unchanged); the agent's "watch CI to green" step, which sees more jobs |
| shared code | `ci.yml` jobs `test` and `e2e` - read by `tests/repo/ci-workflow.test.ts` (`jobRunning`, `after`, `job names match the required checks`, `the test job runs only unit tests on docs-only pull requests`, `build and end to end skip on docs-only pull requests`, `gate 8 pulls the screenshot browser...`), each updated to the shard shape by criterion 12; `docs/conventions/tests-and-ci.md` gates list, criterion 14 |

Data: none - CI configuration and docs only.

States: none - nothing moves through states.

## Surface

None - nothing consumed outside. The four required check names stay the same.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Matrix shards with a summary job that keeps the required name, a pattern later jobs copy | `e2e-shard` with `strategy: { fail-fast: false, matrix: { shard: [1, 2, 3] } }`, and job `e2e` named `End to end, phone and desktop` with `needs: [checks, e2e-shard]`, `if: always()`, one step that fails unless `needs.e2e-shard.result` is `success`, or `skipped` with `docs-only` `true`. The same for tests | Renaming the required checks in the ruleset to each shard's name: an outward change to `protect-main`, redone every time the shard count changes, and a shard dropped from the matrix would silently stop being required |

- Found in S1: GitHub expressions have no arithmetic, so `${{ strategy.job-index + 1 }}` cannot be written; the shell adds the 1 to `strategy.job-index`, passed in `SHARD_INDEX` (criteria 1, 11, 12 read that way). A literal denominator stays rejected.
- The summary rule lives in `scripts/ci-shards-passed.sh`, run by `tests/repo/ci-shards-passed.test.ts`, so its examples (criteria 4, 5, 11) are tested where the repo's tests reach
- Nothing else in this change is hard to reverse

## Criteria

### S1: e2e runs in shards, still after the tests (P1)

A code PR's e2e gate takes about half the time, and a failed shard still blocks the merge.

**Acceptance Criteria**

1. WHEN CI runs every gate THEN the Playwright suite SHALL run in N shards on separate runners with `--shard="$((SHARD_INDEX + 1))/${SHARD_TOTAL}"` (`SHARD_INDEX` and `SHARD_TOTAL` set from `strategy.job-index` and `strategy.job-total`), each with its own Postgres, mock issuer and server, at both widths. N is chosen by measurement (criterion 16).
2. WHEN CI runs every gate THEN the unit tests and the schema-sync gate SHALL each run exactly once, and the integration files SHALL each run exactly once across the test shards.
3. The job named `End to end, phone and desktop` SHALL exist and SHALL run after every e2e shard finishes, whatever their results.
4. IF any e2e shard failed or was cancelled THEN `End to end, phone and desktop` SHALL fail.
   - shards success, success, failure → fails; success ×N → passes; one cancelled → fails
5. IF the e2e shards were skipped THEN `End to end, phone and desktop` SHALL pass only WHEN the run is docs-only, and SHALL fail otherwise.
   - docs-only PR → passes; unit tests failed so e2e shards were skipped → fails
6. WHEN a commit is pushed to `main` THEN every shard and both summary jobs SHALL run, and the deploy workflow SHALL start only when the run concluded `success`.
7. The CI workflow SHALL start every e2e shard only after every test shard and `build` succeeded.
8. WHEN any shard fails THEN the other shards SHALL still run to the end (`fail-fast: false`), so one run shows every failing file.
9. WHEN a shard finishes THEN its reporter SHALL print how many tests it ran, and the e2e shards together SHALL run the same number of tests `playwright test --list` counts on the same head (543 on 2026-12-20).
10. IF an e2e shard fails THEN it SHALL upload its `test-results/` as an artifact named after its shard.

### S2: integration tests run in shards (P1)

The test gate before e2e gets shorter, so e2e starts sooner.

11. WHEN CI runs every gate THEN the integration tests SHALL run in M shards with `--shard="$((SHARD_INDEX + 1))/${SHARD_TOTAL}"` (`SHARD_INDEX` and `SHARD_TOTAL` set from `strategy.job-index` and `strategy.job-total`), each with its own Postgres and mock issuer, and the job named `Unit and integration tests, schema in sync` SHALL pass only WHEN every test shard succeeded.
    - shard 1 fails → fails; every shard succeeded → passes; on a docs-only PR, the shards run the unit tests and skip integration, and the summary passes
12. IF a shard job loses its summary, a summary stops checking every shard's result, or a `--shard` argument is anything but `--shard="$((SHARD_INDEX + 1))/${SHARD_TOTAL}"` from `strategy.job-index` and `strategy.job-total`, THEN `tests/repo/ci-workflow.test.ts` SHALL fail.

### S3: setup cost and the record (P2)

13. WHEN Q3's measurement shows the Chromium cache saves time on a shard THEN Chromium SHALL come from `actions/cache` keyed on the installed `@playwright/test` version, with `playwright install-deps chromium` on a hit; otherwise the CI workflow SHALL say why it is not cached.
14. `docs/conventions/tests-and-ci.md` SHALL say how gates 5 and 8 are split and that the summary jobs hold the required names, and link ADR 0027.
15. ADR 0027 SHALL record the shard-and-summary shape and the rejected ruleset rename; `docs/adr/README.md` SHALL list it.
16. The PR SHALL show the critical-path time and the e2e and integration job times for each measured shard count against run `50505601426`, with the same number of tests passing, and say why N and M were chosen.

## Out of scope

| Excluded | Why |
| --- | --- |
| Letting e2e start before the tests pass | rejected by the user, 2026-12-20: "I think we should wait for the cheap test first" |
| `fullyParallel` or more Playwright workers per runner | the e2e files share one database per server; splitting inside a file is a separate risk |
| Pulling the screenshot image only when a screen can change | FRY-74 |
| Draft PRs | dropped with FRY-92, user 2026-12-20: "The PR should be ready based on deterministic observations. So it seems we'll have to drop the draft idea altogether." |
| Not running CI again on `main` | FRY-93, deferred |
| The flaky 35 s message box test | FRY-68 |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| How the required checks survive sharding | Summary jobs keep the four names (door 1) | No ruleset change, and a shard removed from the matrix cannot fall out of the required set | y |
| How N and M are chosen | Measure e2e at 2, 3 and 4 shards and integration at 2 and 3 on the PR; take the smallest count within 30 s of the fastest | More runners cost no Actions minutes on a public repo, but each repeats about 1 min of setup and adds jobs to read | y |
| The Chromium cache, given Playwright's docs advise against it | Measure it on a shard; keep it only if it saves 5 s or more, else drop it and say why in `ci.yml` (changes FRY-70's Done when) | The doc says restoring takes about as long as downloading; FRY-70 asked for the cache before that was known | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 summary jobs vs ruleset rename: "go with the recommendations" - Landing door 1, criteria 3, 4, 5, 11 / Assumptions
- Q2 how shard counts are chosen: "go with the recommendations" - criterion 16 / Assumptions
- Q3 Chromium cache: "go with the recommendations" - criterion 13 / Assumptions
- Q4 order of FRY-92 and FRY-70: "agents marking the PR as ready. The PR should be ready based on deterministic observations. So it seems we'll have to drop the draft idea altogether." - FRY-92 dropped; criterion 6 now covers the push to `main`; Out of scope

## Differences from the source

None - the product matches the source

## Sources

- FRY-70 (Linear) - binding - the decision of 2026-12-20 and its Done when
- Conversation of 2026-12-20 - binding - user: "I think we shouldn't do that. I think we should wait for the cheap test first."
- ADR 0019 - binding - the docs-only conditions this keeps
