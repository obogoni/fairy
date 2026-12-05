# Skills checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`
Run unit: `pnpm exec vitest run --project unit tests/repo/skills.test.ts --reporter=verbose`
Plan: `.specs/features/skills/plan.md`

15 checks in 3 slices · 2 one-way doors · 0 open, of which 0 block

## Checks

### S1 - The TLC skills are installed as published

**C1** - `.claude/skills/` holds `accessibility`, `react-best-practices`, `security-best-practices` and `coupling-analysis`, each with a `SKILL.md` (AC 1)
Proof: run unit | ✓ tests/repo/skills.test.ts > the four TLC skills are installed

**C2** - `.agents/.skill-lock.json` has an entry for each of the four with `agents` `["claude-code"]`, `method` `copy` and `global` `false` (AC 2)
Proof: run unit | ✓ tests/repo/skills.test.ts > the lock holds the four as local copies for Claude Code

**C3** - Each of the four folders is identical to `tech-leads-club/agent-skills` at `4d424cb`, ignoring `.skill-meta.json` (AC 3)
Proof: `scripts/check-tlc-skills.sh 4d424cb0eb119e758f2749cb91f0d6c968cc76af`

**C4** - None of `best-practices`, `web-best-practices`, `core-web-vitals`, `tactical-ddd`, `modular-design-principles`, `domain-analysis` is under `.claude/skills/` (AC 4)
Proof: run unit | ✓ tests/repo/skills.test.ts > no other catalog skill is installed

### S2 - The thin fairy skill

**C5** - `fairy/SKILL.md` has `name: fairy` and a description of at most 60 words naming planning, building and reviewing (AC 5)
Proof: run unit | ✓ tests/repo/skills.test.ts > fairy is named and its description is at most 60 words

**C6** - `fairy/SKILL.md` is at most 400 words, frontmatter included, has no fenced code block, and is the only file in its folder; 400 words passes and 401 fails (AC 6)
Proof: run unit | ✓ tests/repo/skills.test.ts > fairy is at most 400 words, with no code block, alone in its folder
Proof: run unit | ✓ tests/repo/skills.test.ts > the word limit passes 400 words and fails 401

**C7** - Every relative link in `fairy/SKILL.md` resolves to a file or folder in the repo (AC 7)
Proof: run unit | ✓ tests/repo/skills.test.ts > every relative link in fairy resolves

**C8** - `fairy` names each of the four TLC skills on its own line saying when to load it (AC 8)
Proof: run unit | ✓ tests/repo/skills.test.ts > fairy says when to load each TLC skill

**C9** - `fairy` says the Next.js and server-rendering rules of `react-best-practices` do not apply and links ADR 0001 (AC 9)
Proof: run unit | ✓ tests/repo/skills.test.ts > fairy skips the Next.js rules and links ADR 0001

**C10** - `fairy` says the convention wins a disagreement and links `docs/conventions/` (AC 10)
Proof: run unit | ✓ tests/repo/skills.test.ts > fairy defers to the conventions

**C11** - `fairy` says debt outside the task is never fixed in passing, is drafted as a `gardening` or `risk` ticket per `docs/ai/tickets.md`, ranked, and only picked drafts are opened (AC 11)
Proof: run unit | ✓ tests/repo/skills.test.ts > fairy drafts debt as tickets and opens only those picked

**C12** - A fresh session asked "run /fairy and check coupling in `src/server/features`" ends with ranked drafts, each `gardening` or `risk` with a Problem and a Done when, and the open-issue count is the same before and after (AC 12)
Proof: run unit | ✓ tests/repo/skills.test.ts > the coupling dry run ends with ranked drafts and opens nothing

### S3 - The workflow points to it, and the choice is recorded

**C14** - `AGENTS.md` `## Workflow` holds one line loading `/fairy` before planning, building or reviewing, and it is the only `AGENTS.md` line this feature's commit adds or changes (AC 14)
Proof: run unit | ✓ tests/repo/skills.test.ts > AGENTS.md loads /fairy from the Workflow
Proof: `test "$(git diff d9da9c3~1 d9da9c3 -- AGENTS.md | grep -vE '^(\+\+\+|---) ' | grep -cE '^[+-]')" = 1`

**C15** - `docs/adr/0016-tlc-skills-with-a-thin-fairy-layer.md` records the three options, the choice, commit `4d424cb` and the always-on cost, and the ADR index lists it (AC 15)
Proof: run unit | ✓ tests/repo/skills.test.ts > ADR 0016 records the options, the commit and the cost

**C16** - `tlc-plan`, `tlc-implement`, `the-judge`, `tlc-discover` and `pr` are unchanged on this branch (AC 16)
Proof: `git diff --exit-code d93318f HEAD -- .claude/skills/tlc-plan .claude/skills/tlc-implement .claude/skills/the-judge .claude/skills/tlc-discover .claude/skills/pr`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| TLC skills installed (4) | `accessibility` C1 C2 C3 · `react-best-practices` C1 C2 C3 · `security-best-practices` C1 C2 C3 · `coupling-analysis` C1 C2 C3 | - |
| catalog skills left out (6) | `best-practices` C4 · `web-best-practices` C4 · `core-web-vitals` C4 · `tactical-ddd` C4 · `modular-design-principles` C4 · `domain-analysis` C4, table-driven over all 6 | - |
| thin limit, AC 6 (4 members) | 400 words C6 · 401 words C6 · fenced block C6 · extra file C6 | - |
| fairy says when to load (4) | `accessibility` C8 · `react-best-practices` C8 · `security-best-practices` C8 · `coupling-analysis` C8 | - |
| debt outcomes (1) | debt found C12 (three runs, `dry-runs.md`) | - |
| Landing doors (2) | door 1 TLC install C1 C2 C3 · door 2 ADR C15 | - |
| untouched installs (5) | `tlc-plan` C16 · `tlc-implement` C16 · `the-judge` C16 · `tlc-discover` C16 · `pr` C16 | - |

## Swept

- validation: C6 - the word limit is the only input bound
- failure modes: C3 - an edited copy fails the upstream diff
- idempotency: n/a - nothing is written twice; reinstalling with the TLC installer overwrites the same files
- authorization: n/a - no route; opening tickets is gated on the human's pick, C11 and C12
- concurrency: n/a - no shared state at run time
- data lifecycle: n/a - nothing stored by the app
- dependency failure: n/a - the skills are copies in the repo; nothing is fetched at run time
- state transitions: n/a - nothing moves through states
- observability: n/a - harness text, no runtime

## Handoff

- **Settled mid-build:** C13 (the no-debt answer) dropped - asked how to prove it after three real areas each found debt, user chose "Drop C13"
- **Dispatched:** dry run C12 (coupling in `src/server/features`) and dry run C13 (coupling in `src/server/features/health`: found one item, so it is kept as an extra run; C13 redispatched on `src/shared/text.ts`, which also found one item; both kept as extra runs; C13 dropped by the user), three fresh sub-agents, all returned at the working tree after `79fab9c`; open issues before: 20; Verifier at `88faf9a`
- **Boundary:** C1-C16 (C13 dropped) closed at `88faf9a`
- **Abandoned:** C14's first git-diff proof (`grep -cE '^[+-][^+-]'`) counted 0, because the added line itself starts with `+-`; replaced by one that drops only the `+++`/`---` headers
