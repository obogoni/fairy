# skills proofs

**HEAD**: 7b5f886
**Tree**: clean
**Shell**: /bin/sh
**Result**: 20 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ tests/repo/skills.test.ts > the four TLC skills are installed` | pass |
| C2 | `run unit / ✓ tests/repo/skills.test.ts > the lock holds the four as local copies for Claude Code` | pass |
| C3 | `scripts/check-tlc-skills.sh 4d424cb0eb119e758f2749cb91f0d6c968cc76af` | pass |
| C4 | `run unit / ✓ tests/repo/skills.test.ts > no other catalog skill is installed` | pass |
| C5 | `run unit / ✓ tests/repo/skills.test.ts > fairy is named and its description is at most 60 words` | pass |
| C6 | `run unit / ✓ tests/repo/skills.test.ts > fairy is at most 400 words, with no code block, alone in its folder` | pass |
| C6 | `run unit / ✓ tests/repo/skills.test.ts > the word limit passes 400 words and fails 401` | pass |
| C7 | `run unit / ✓ tests/repo/skills.test.ts > every relative link in fairy resolves` | pass |
| C8 | `run unit / ✓ tests/repo/skills.test.ts > fairy says when to load each TLC skill` | pass |
| C9 | `run unit / ✓ tests/repo/skills.test.ts > fairy skips the Next.js rules and links ADR 0001` | pass |
| C10 | `run unit / ✓ tests/repo/skills.test.ts > fairy defers to the conventions` | pass |
| C11 | `run unit / ✓ tests/repo/skills.test.ts > fairy drafts debt as tickets and opens only those picked` | pass |
| C12 | `run unit / ✓ tests/repo/skills.test.ts > the coupling dry run ends with ranked drafts and opens nothing` | pass |
| C14 | `run unit / ✓ tests/repo/skills.test.ts > AGENTS.md loads /fairy from the Workflow` | pass |
| C14 | `test "$(git diff d9da9c3~1 d9da9c3 -- AGENTS.md / grep -vE '^(\+\+\+/---) ' / grep -cE '^[+-]')" = 1` | pass |
| C15 | `run unit / ✓ tests/repo/skills.test.ts > ADR 0016 records the options, the commit and the cost` | pass |
| C16 | `git diff --exit-code d93318f HEAD -- .claude/skills/tlc-plan .claude/skills/tlc-implement .claude/skills/the-j` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm typecheck` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > fairy is at most 400 words, with no code block, alone in its folder 0ms
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > the word limit passes 400 words and fails 401 0ms
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > every relative link in fairy resolves 0ms
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > fairy says when to load each TLC skill 0ms
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > fairy skips the Next.js rules and links ADR 0001 0ms
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > fairy defers to the conventions 0ms
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > fairy drafts debt as tickets and opens only those picked 0ms
 ✓ |unit| tests/repo/skills.test.ts > the dry runs > the coupling dry run ends with ranked drafts and opens nothing 1ms
 ✓ |unit| tests/repo/skills.test.ts > the workflow and the record > AGENTS.md loads /fairy from the Workflow 1ms
 ✓ |unit| tests/repo/skills.test.ts > the workflow and the record > ADR 0016 records the options, the commit and the cost 1ms

 Test Files  1 passed (1)
      Tests  14 passed (14)
   Start at  10:29:25
   Duration  123ms (import 42%, tests 29%, worker 15%, transform 14%)
```

`scripts/check-tlc-skills.sh 4d424cb0eb119e758f2749cb91f0d6c968cc76af` - exit 0

```
accessibility identical to 4d424cb0eb119e758f2749cb91f0d6c968cc76af
react-best-practices identical to 4d424cb0eb119e758f2749cb91f0d6c968cc76af
security-best-practices identical to 4d424cb0eb119e758f2749cb91f0d6c968cc76af
coupling-analysis identical to 4d424cb0eb119e758f2749cb91f0d6c968cc76af
```

`test "$(git diff d9da9c3~1 d9da9c3 -- AGENTS.md / grep -vE '^(\+\+\+/---) ' / grep -cE '^[+-]')" = 1` - exit 0

```
(no output)
```

`git diff --exit-code d93318f HEAD -- .claude/skills/tlc-plan .claude/skills/tlc-implement .claude/skills/the-j` - exit 0

```
(no output)
```
