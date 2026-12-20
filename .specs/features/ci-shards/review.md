verified_sha: e2096d4f3b4c1b3d951a290c869852c940834e6a

# Review: CI shards (FRY-70)

**Verdict:** the workflow does what the request, the quoted replies and criteria 1 to 15 ask, and every `## Must never` row holds on every path in `ci.yml`. One criterion is not met: criterion 16 says the PR shows the measurements, and PR #89's description does not. It is still the placeholder, and its diagram says 3 e2e shards where the build has 4. Fix the PR body before merge. Nothing in CI's behaviour needs to change.

Scope: every commit after `2eeddb5` up to `e2096d4`, with a clean tree. Between `9e1d5c7`, the PR head that CI ran, and `e2096d4`, `ci.yml` changes only in comments, and `scripts/ci-shards-passed.sh` only in an ADR number in a comment. So the runs on `9e1d5c7` show how this head's CI behaves.

There is no screen in this feature and `.specs/features/ci-shards/captures/` does not exist, so there are no capture tables. No database or app state was touched; nothing was stubbed.

## How it was checked

- I read the request's six sentences and the four quoted replies (Q1 to Q4) against `ci.yml`, the script, the ADR, the conventions doc and PR #89:
  - "wait for the cheap test first": every e2e shard `needs: [checks, build, test-shard]`, so it waits for every test shard (criterion 7). Run `50636401358` shows it: the e2e shards started at 14:20:52, after both test shards ended at 14:20:47.
  - "drop the draft idea altogether": PR #89 is not a draft. Draft PRs are out of scope, and the ADR records why they were dropped.
  - "ready based on deterministic observations": the required names now belong to summary jobs whose result is decided by `scripts/ci-shards-passed.sh` from `needs.<shards>.result`, with no judgement call.
  - "go with the recommendations": I checked each of the three recommended assumptions below.
- I traced each path of `ci.yml` against each `## Must never` row: a normal PR, a docs-only PR, `checks` failing, `build` failing, a test shard failing, an e2e shard failing or being cancelled, and a push to `main`.
- I read the runs on GitHub, read-only with `gh api`: `50505601426` (before), `50631525845` (`main` at the base, unsharded), and `50634922578`, `50635630005` and `50636401358` (PR #89). That covered job and step times, test counts from the logs, and the Actions cache list.
- I read the `protect-main` ruleset (`rulesets/28016692`). Its four required contexts match the four job names, with `integration_id` 15368 (GitHub Actions). PR #89 is `MERGEABLE`/`CLEAN`.
- Locally I ran `playwright test --list` and `--list --shard=n/4`, plus `vitest run --project unit tests/repo` (20 files, 345 tests passed). Neither writes data.

Assumptions from the replies, checked against the runs:

| Assumption ("go with the recommendations") | What was built | Holds? |
| --- | --- | --- |
| Summary jobs keep the four names, no ruleset change | Jobs `test` and `e2e` keep the names; the matrix jobs are named `..., shard n`; the ruleset is unchanged | yes |
| Measure e2e at 2, 3 and 4 shards and integration at 2 and 3; take the smallest count within 30 s of the fastest | Longest e2e shard: 222 s at 2, 191 s at 3, 152 s at 4. Only 4 is within 30 s of 152. Longest test shard: 93 s and 90 s at 2, 95 s at 3, so 2 wins. All of these match the job timestamps | yes |
| Keep the Chromium cache only if it saves 5 s or more, else drop it and say why | Restore plus `install-deps` took 29, 12, 13, 10, 14 and 12 s, a median of 12.5 s. The full install on a miss took 34, 15 and 18 s, a median of 18 s. That is 5.5 s saved, so the cache is kept, with the reason in `ci.yml` | yes, by a thin margin (see Notes) |

Counts at the PR head (criteria 2 and 9):

| | `main` unsharded, `50631525845` | PR head, `50636401358` |
| --- | --- | --- |
| Playwright listed | 547 | 139 + 139 + 132 + 137 = 547 |
| Playwright passed / skipped | 438 / 109 | 113+112+89+124 = 438 / 26+27+43+13 = 109 |
| Integration tests | 173 (20 files) | 87 + 86 = 173 (10 + 10 files) |
| Unit tests | 489 | 496, run once in shard 1 only (the 7 extra are this PR's new repo tests) |
| Schema-sync gate | ran | ran in shard 1, skipped in shard 2 |

Locally, at this head, `playwright test --list` gives 547 in 34 files, and `--shard=1..4/4` gives 139, 139, 132 and 137, which match CI.

## Findings

1. **Criterion 16 is not met: PR #89 does not show the measurements, and its diagram is out of date.**
   - Probe: `gh pr view 89 --json body,headRefOid` (read-only), on 2026-12-20.
   - It returned head `9e1d5c7`. The `## Evidence` section reads only "Measuring the shard counts and the Chromium cache on this PR's runs. Before and after follow." The Summary diagram says `e2e-shard ×3`, but `ci.yml` has `shard: [1, 2, 3, 4]`.
   - The PR shows none of what criterion 16 requires: no critical-path time, no e2e or integration job times per shard count against `50505601426`, no equal test counts, and no reason for N=4 and M=2.
   - The numbers do exist, and they are correct, in ADR 0027's table, which matched the job timestamps to the second. But that ADR is in commit `154ab78`, which is not pushed to the PR yet.

No capture rows: there is no screen.

## Notes

- The paths that matter most have never run under the new workflow: a docs-only PR, a failed or cancelled shard, and a push to `main`. All three were traced in the YAML and in the script's tests. The first push to `main` after merge is the first real proof that the deploy waits for every shard.
- On a docs-only PR, the e2e summary depends on `${{ needs.checks.outputs.docs-only == 'true' }}` rendering as the string `true`. That is GitHub's documented boolean-to-string behaviour, but no run has exercised it yet.
- The summary jobs use `if: always()`. When a newer push cancels a run (`cancel-in-progress`), they still start and fail. That is harmless, because the run is cancelled anyway. `!cancelled()` would avoid the noise.
- The Chromium cache wins by 5.5 s over a sample of only three misses. One hit took 29 s (`50635630005` shard 2), and `main`'s own miss took 26 s. The keep-or-drop decision sits inside the noise.
- The only Playwright cache entry is scoped to `refs/pull/89/merge`. Other PRs will miss until the first push to `main` after merge saves one there.
- The plan's "543 on 2026-12-20" in criterion 9 and External behavior is stale. Both `main`'s base and this head list 547, and the shards sum to 547. The criterion holds; the number in the plan is out of date.
- On a docs-only PR, test shard 2 checks out and runs `pnpm install` but runs no tests. It costs no minutes on a public repo, but it is an extra job to read.
- At N=4 the `screens-browser` setup runs in one shard only, since the shard sums equal the unsharded count. At other N it could run in two shards and add one to the sum. A future count comparison should allow for that.
- Every e2e shard pulls the screenshot image (17 to 20 s), but only the shard holding the screenshot tests uses it. The ADR names this as FRY-74.
- Commits `154ab78` and `e2096d4` (ADR, conventions doc, comment-only `ci.yml` edits) are not on PR #89 yet. The PR head is `9e1d5c7`.
