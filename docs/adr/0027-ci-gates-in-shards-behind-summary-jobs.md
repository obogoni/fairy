# 0027. CI gates in shards, behind summary jobs that keep the required names

- **Status:** Accepted
- **Date:** 2026-12-20
- **Decided by:** obogoni (project owner), in FRY-70 (PR #89)
- **Builds on:** [ADR 0010](0010-blue-green-deploys-pushed-from-ci.md), [ADR 0019](0019-skip-heavy-ci-gates-on-docs-only-pull-requests.md)

## Context

A full CI run took about 10 minutes (PR #87, run `50505601426`: 9.9 min from the first job's start to the last job's end). Most of it was the critical path checks → tests → e2e. Playwright alone took 305 s on one runner, and the integration tests took 88 s, one file at a time because the files share one database. Every code pull request paid for it on each push, and every deploy waited for it on `main`.

Three things limit how it can be split:

- The owner keeps the order: the expensive e2e tests start only after the unit and integration tests pass.
- The `protect-main` ruleset requires four checks by job name (`Install, format, lint, types, migrations`, `Unit and integration tests, schema in sync`, `Build`, `End to end, phone and desktop`). A matrix gives each of its jobs its own name.
- A job skipped by its `if` reports success to a required check, and a job skipped because a job it needs failed "may not block merging" (GitHub's troubleshooting page for required status checks).

## Decision

Gate 5 (unit and integration tests, and gate 6) and gate 8 (end to end) run as matrix jobs, `test-shard` and `e2e-shard`. Each shard has its own runner, Postgres and mock issuer, and runs its share of the files with `--shard`, which Vitest and Playwright both split by file. The unit tests and the schema check run once, in the first test shard. Every e2e shard `needs` every test shard and the build.

Each sharded gate has a summary job that keeps the required name: `needs` the shard job, `if: always()`, and one step, `scripts/ci-shards-passed.sh <result> <skip-allowed>`. It passes when every shard succeeded. The e2e summary also passes when its shards were skipped on a docs-only pull request (ADR 0019). Any other result fails it: a failed or cancelled shard, or shards skipped because an earlier gate failed.

Every `--shard` argument is built from the matrix, `--shard="$((SHARD_INDEX + 1))/${SHARD_TOTAL}"` with `strategy.job-index` and `strategy.job-total`, never a literal. GitHub's expressions have no arithmetic, so the shell adds the 1. A literal denominator left behind after a resize runs green while a block of files never runs. Playwright cuts contiguous blocks in project order, so the dropped block is the one that holds every screenshot test. `tests/repo/ci-workflow.test.ts` rejects any other form.

The counts were measured on PR #89, choosing the smallest count within 30 s of the fastest:

| Run | e2e shards | Longest e2e shard | Test shards | Longest test shard | Wall |
|---|---|---|---|---|---|
| `50505601426` (before) | 1 | 385 s | 1 | 140 s | 9.9 min |
| `50634922578` | 3 | 191 s | 2 | 93 s | 6.3 min |
| `50635630005` | 2 | 222 s | 3 | 95 s | 6.8 min |
| `50636401358` | 4 | 152 s | 2 | 90 s | 5.4 min |

Four e2e shards and two test shards. A third test shard gained nothing, because the first shard also runs the unit tests and the schema check. Run `50636401358` ran the same tests as `main`'s unsharded run `50631525845`: 438 e2e passed and 109 skipped, and 87 + 86 = 173 integration tests.

Chromium comes from `actions/cache`, keyed on the installed `@playwright/test` version. Playwright's docs advise against it ("the amount of time it takes to restore the cache is comparable to the time it takes to download the binaries"). Measured, restoring it and installing the system libraries took a median of about 12.5 s per shard, against about 18 s for the full install. That clears the 5 s bar set for keeping it, by little.

## Alternatives considered

- **Rename the required checks in the ruleset to each shard's name.** No summary jobs. But the ruleset changes every time the shard count does, and a shard dropped from the matrix silently stops being required.
- **Let e2e start without waiting for the tests.** About 2.3 min less on the critical path. Rejected by the owner: the expensive tests run only after the cheap ones pass.
- **More Playwright workers on one runner, or `fullyParallel`.** One runner's 4 CPUs also host Postgres and the server, and the e2e files share one database per server, so splitting inside a file is a risk of its own.
- **Draft pull requests that skip the heavy gates until the review's fixes are in (FRY-92).** Dropped: a skipped job reports success, so a late, cancelled or re-run draft run could leave a ready code pull request mergeable on lint and types alone. Readiness would hinge on an agent's call, not on a deterministic signal.

## Consequences

- A full run takes about 5.4 minutes, down from about 9.9, on runners that cost no Actions minutes because the repo is public.
- A run has 11 jobs instead of 5, and a failure is read in the shard that failed. `fail-fast: false` keeps the other shards running, so one run shows every failing file.
- Each shard repeats about 1 minute of setup: containers, install, Chromium, and the screenshot image, which only the shard holding the screenshot tests uses (FRY-74).
- The required names hold only through the summary jobs. A new sharded gate copies their shape (AD-063).
