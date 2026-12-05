# Skills verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 88faf9a
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `tests/repo/skills.test.ts` `the four TLC skills are installed` | yes - `existsSync` on each of the four `SKILL.md` |
| C2 | `tests/repo/skills.test.ts` `the lock holds the four as local copies for Claude Code` | yes - `toMatchObject` holds the array exactly, plus `copy` and `false` |
| C3 | `scripts/check-tlc-skills.sh 4d424cb0eb119e758f2749cb91f0d6c968cc76af` | yes - an edited line in `coupling-analysis/SKILL.md` made it exit 1. It also fails on a `__pycache__` folder, which AC 3 says to ignore. That makes it stricter than the criterion, and none of the four ships a `.py` file, so it is not a finding |
| C4 | `tests/repo/skills.test.ts` `no other catalog skill is installed` | yes - table-driven over all 6 |
| C5 | `tests/repo/skills.test.ts` `fairy is named and its description is at most 60 words` | yes |
| C6 | `tests/repo/skills.test.ts` `fairy is at most 400 words, with no code block, alone in its folder` and `the word limit passes 400 words and fails 401` | no - the fence check only matches backticks, so a `~~~` fenced block passes (tried at `HEAD`) |
| C7 | `tests/repo/skills.test.ts` `every relative link in fairy resolves` | no - a link that resolves outside the repo (`../../../../`) passes (tried at `HEAD`); AC 7 says "a file in the repo" |
| C8 | `tests/repo/skills.test.ts` `fairy says when to load each TLC skill` | yes - asserts a `- \`name\` - ` line per skill, not that the line says when; the shape is all a text test can hold |
| C9 | `tests/repo/skills.test.ts` `fairy skips the Next.js rules and links ADR 0001` | yes |
| C10 | `tests/repo/skills.test.ts` `fairy defers to the conventions` | yes |
| C11 | `tests/repo/skills.test.ts` `fairy drafts debt as tickets and opens only those picked` | yes - every phrase is looked for under `## Tech debt` |
| C12 | `tests/repo/skills.test.ts` `the coupling dry run ends with ranked drafts and opens nothing` | no - it holds the drafts, the labels, Problem, Done when and the unchanged count (20 before and after; 20 open now too). It asserts nothing about ranking, and the `Draft <n>` numbers are the author's normalisation (`dry-runs.md:3`) |
| C14 | `tests/repo/skills.test.ts` `AGENTS.md loads /fairy from the Workflow` and the `git diff d9da9c3~1 d9da9c3` count | yes - no later commit on the branch touches `AGENTS.md` other than the human's `55f5881` |
| C15 | `tests/repo/skills.test.ts` `ADR 0016 records the options, the commit and the cost` | no - `about \d+ words` accepts any number. The ADR's own figure is off: it gives `fairy` 38 words, and the description is 40 |
| C16 | `git diff --exit-code d93318f HEAD -- .claude/skills/tlc-plan ...` | yes - the range diff is empty for all five |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| A `~~~` fenced code block in `fairy` passes C6 | `tests/repo/skills.test.ts:110` - `not.toContain('```')`; appending `~~~sh ... ~~~` to `fairy/SKILL.md` left the test green at `HEAD` | assert no line opens a fence: `not.toMatch(/^\s*(```\|~~~)/m)` | `015d25c` - C6 now fails on an appended `~~~sh` block |
| ADR 0016's always-on cost is unchecked and slightly wrong | `skills.test.ts:195` accepts any number. The ADR says "about 50 for each TLC skill and 38 for `fairy`". Counted with the test's own `words()`: accessibility 46, react 50, security 50, coupling 56, fairy 40 (242 in all) | fix the ADR to 40. The test should total the five descriptions and match the ADR's figure within a stated tolerance | `015d25c` - ADR says 40; C15 totals the five descriptions (within 10 words) and matches fairy's figure exactly; 38 now fails |
| C12 does not hold "ranked" | `skills.test.ts:162-175` checks drafts, labels, Problem and Done when. AC 12 says "a ranked list", and nothing asserts an order or the "most costly first" line (`dry-runs.md:27`) | assert that the C12 answer states its order (for example `most costly first`) before the first draft | `015d25c` - C12 asserts `most costly first` and drafts numbered 1..n in order; a swapped number fails |
| A link outside the repo passes C7 | `skills.test.ts:124` only runs `existsSync`. Changing the ADRs link to `../../../../` left the test green at `HEAD` | also assert that the resolved path starts with the repo root | `015d25c` - C7 asserts every target is under the repo root; `../../../../` fails |
