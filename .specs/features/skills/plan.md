# Skills for tech debt and web best practices

**Approved**: 2026-12-05 - user: "Okay, go ahead and build it."

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

The repo's skills (`.claude/skills/`: `pr`, `the-judge`, `tlc-discover`, `tlc-plan`, `tlc-implement`) cover planning, building, PRs and review. None of them covers two things every session runs into:

- **Tech debt.** Coupling and structure problems are found during builds and reviews and are either fixed on the spot, outside the task's scope, or lost. There is no shared way to find them, weigh them and turn them into a `gardening` or `risk` ticket.
- **Web best practices.** Accessibility, React performance and security live only in the model's general knowledge, so plans, builds and `/the-judge` apply them differently every time, and nothing tells an agent where Fairy's conventions depart from the general advice (a Vite SPA, not Next.js; NestJS; tenant context per transaction).

Evidence: issue #38. It gives no incident, only the gap.

When this ships, an agent planning, building or reviewing Fairy loads one thin `fairy` skill that points it to the right TLC skill and to `docs/conventions/`. Debt it finds outside the task becomes drafted tickets the human picks from, never a drive-by fix. Every session pays for four more one-line skill descriptions and nothing else.

## Shape

This reuses Tech Leads Club's published skills, installed with their installer the way `tlc-*` and `the-judge` already are (`.agents/.skill-lock.json`), and `docs/conventions/`, `docs/ai/tickets.md` and the ADRs as the Fairy-specific source; the only Fairy text written is one short skill and one line in `AGENTS.md`. The rules that can be checked (which skills exist, their size, links and lock entries) run in a repo test under `tests/repo/`, which the unit project already runs; what the skill makes an agent do is proved by a recorded dry run.

1. A session starts -> Claude Code (exists) - loads `AGENTS.md`, whose Workflow line says to load `/fairy` before planning, building or reviewing, and the name and description of every skill in `.claude/skills/`
2. The agent plans, builds or reviews -> `fairy` skill (new) - says which TLC skill applies to the work at hand, what in it Fairy does not use, and that `docs/conventions/` wins a disagreement
3. The agent loads `accessibility`, `react-best-practices`, `security-best-practices` or `coupling-analysis` (door 1) - applies it to the change or the area
4. Debt found outside the task -> `fairy` skill (new) - drafts each item as a `gardening` or `risk` ticket in the format of `docs/ai/tickets.md`, ranked, and lists the drafts to the human
5. out: the human picks; only the picked drafts are opened as GitHub issues with `gh issue create`

```mermaid
flowchart LR
    A["1. Claude Code (exists): AGENTS.md + skill descriptions"] --> B["2. fairy skill"]
    B --> C["3. TLC skills (door 1): accessibility, react-best-practices, security-best-practices, coupling-analysis"]
    C -->|finding in scope| D["fixed in the task (exists)"]
    C -->|debt outside scope| E["4. fairy skill (new): drafts, ranked"]
    E --> F["5. GitHub issues (exists): picked drafts"]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | nothing - no product term changes |
| stored data | nothing - no table or file the app reads |
| readers | every agent session: `AGENTS.md` gains one Workflow line; `.claude/skills/` gains five skills; `.agents/.skill-lock.json` gains four entries |

Data: none - this changes the harness only; nothing the app stores is touched.

## Surface

None - nothing consumed outside. The `fairy` skill is invoked as `/fairy` inside a session; it has no route.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Four TLC skills become part of the harness | `npx @tech-leads-club/agent-skills install -s accessibility react-best-practices security-best-practices coupling-analysis -a claude-code`, copy mode, local; files land unedited in `.claude/skills/<name>/` and each gets an entry in `.agents/.skill-lock.json` | Writing our own web and tech-debt skills: more text to keep in step with general web practice, and more always-on context, for what TLC already maintains. Editing the copies: `agent-skills update` overwrites them, so Fairy's differences live in `fairy` instead |
| 2. The ADR that records it | `docs/adr/0016-tlc-skills-with-a-thin-fairy-layer.md`, indexed in `docs/adr/README.md` | No ADR: the choice had three real options (#38 "Options"), so `AGENTS.md` asks for one |

- Nothing else in this change is hard to reverse

## Criteria

### S1: The TLC skills are installed as published (P1)

An agent in a Fairy session can load the four TLC skills, unedited.

**Acceptance Criteria**

1. The repo SHALL hold `.claude/skills/accessibility/SKILL.md`, `.claude/skills/react-best-practices/SKILL.md`, `.claude/skills/security-best-practices/SKILL.md` and `.claude/skills/coupling-analysis/SKILL.md`
2. The repo's `.agents/.skill-lock.json` SHALL hold an entry for each of the four, with `"agents": ["claude-code"]`, `"method": "copy"` and `"global": false`
3. The repo SHALL keep each of the four folders identical (`diff -r` empty, ignoring `.skill-meta.json` and `__pycache__`) to its folder in `tech-leads-club/agent-skills` at the commit the ADR records
   - an edited line in any copied file → the check fails
4. The repo SHALL NOT hold `best-practices`, `web-best-practices`, `core-web-vitals`, `tactical-ddd`, `modular-design-principles` or `domain-analysis` under `.claude/skills/`

### S2: The thin `fairy` skill (P1)

One short skill tells an agent which TLC skill applies and where Fairy differs.

**Acceptance Criteria**

5. The repo SHALL hold `.claude/skills/fairy/SKILL.md` with frontmatter `name: fairy` and a `description` of at most 60 words that names planning, building and reviewing Fairy as its triggers
6. The `fairy` skill SHALL be at most 400 words in total, frontmatter included, hold no fenced code block, and be the only file in `.claude/skills/fairy/`
   - 400 words → passes; 401 words → fails; a `references/` folder → fails
7. The `fairy` skill SHALL link only to files that exist: every relative link in `.claude/skills/fairy/SKILL.md` resolves to a file in the repo
8. The `fairy` skill SHALL name each of `accessibility`, `react-best-practices`, `security-best-practices` and `coupling-analysis` with one line saying when to load it
9. The `fairy` skill SHALL say that `react-best-practices` rules that need Next.js or server rendering do not apply, because Fairy is a React single-page app (ADR 0001), and SHALL link ADR 0001
10. The `fairy` skill SHALL say that where a TLC skill and `docs/conventions/` disagree, the convention wins, and SHALL link `docs/conventions/` rather than restate any convention
11. The `fairy` skill SHALL say that debt found outside the task's scope is never fixed in passing: it is drafted as a `gardening` or `risk` ticket in the format of `docs/ai/tickets.md`, the drafts are listed ranked, and only the ones the human picks are opened
12. WHEN a session is asked "run /fairy and check coupling in `src/server/features`" THEN it SHALL end with a ranked list of drafted tickets, each labelled `gardening` or `risk` with a Problem and a Done when, and the number of open GitHub issues SHALL be unchanged until the human picks
    - proved by the recorded transcript and `gh issue list --state open --json number` before and after

### S3: The workflow points to it, and the choice is recorded (P1)

**Acceptance Criteria**

14. The repo's `AGENTS.md` `## Workflow` SHALL hold one line telling an agent to load `/fairy` before planning, building or reviewing; it is the only line of `AGENTS.md` this feature adds or changes (the human's own edits in `55f5881` are not part of it)
15. The repo SHALL hold `docs/adr/0016-tlc-skills-with-a-thin-fairy-layer.md`, which records the three options of #38, the choice, the TLC commit installed, and the always-on cost (four descriptions plus `fairy`'s), and `docs/adr/README.md` indexes it
16. The repo SHALL keep `tlc-plan`, `tlc-implement`, `the-judge`, `tlc-discover` and `pr` unchanged by this work

## Out of scope

| Excluded | Why |
| --- | --- |
| `web-best-practices`, `core-web-vitals`, `perf-web-optimization` | user picked three web skills; `web-best-practices` overlaps `security-best-practices` and `docs/conventions/cloudflare.md` |
| `tactical-ddd`, `modular-design-principles`, `domain-analysis` | user picked `coupling-analysis` only, to keep always-on context small |
| A full tech-debt sweep of the codebase | the dry run in criterion 12 proves the flow on one area; sweeps are their own sessions |
| Editing the TLC skills or `tlc-*`/`the-judge` to call `fairy` | user chose the `AGENTS.md` line; edits are lost on `agent-skills update` |
| A proof of the no-debt answer (was AC 13) | user chose "Drop C13" mid-build: three dry runs on real areas each found debt, so no real area shows that case |
| Updating the existing `tlc-*` and `the-judge` installs to TLC's latest | separate gardening; mixing it in hides what this change installs |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Which published web skills come in | TLC's `accessibility`, `react-best-practices` and `security-best-practices`, plus one thin Fairy skill that points to `docs/conventions/` | user: "I want to use the TLS skills [...] I like the idea of having a thin fairy skill also that points to our conventions [...] the skill needs to be really thin"; picked these three of the four offered | y |
| Which published skill covers tech debt | TLC's `coupling-analysis` | user: "I think they had something about modularity or coupling between code [...] domain modeling"; picked `coupling-analysis` of the four offered | y |
| What happens to debt found | drafted `gardening` or `risk` tickets, ranked; only those the human picks are opened | user chose "Draft, human picks" | y |
| How the workflow calls the skills | one Workflow line in `AGENTS.md`; the TLC skills stay unedited | user chose "AGENTS.md line"; edits to TLC installs are lost on update | y |
| The Fairy skill's name | `fairy`, invoked as `/fairy` | short to type; the repo is Fairy | n |
| How thin is thin | `SKILL.md` at most 400 words, description at most 60, no code blocks, no `references/` | user: "the skill needs to be really thin [...] I don't want to bloat context window"; 400 words is about a third of the smallest TLC web skill installed | n |
| Skill text language | English | `AGENTS.md`: code, docs and tickets are in English | n |

**Open questions:** none - all resolved or logged above.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| #38 Done when: "`/tlc-plan`, `/tlc-implement` or `/the-judge` say when to use the new skills" | `AGENTS.md` says to load `/fairy`, and `fairy` says when each TLC skill applies; the three skills are not edited | y - AD-026 |
| #38 Done when: a tech-debt skill that "opens `gardening` or `risk` tickets" | `coupling-analysis` finds the debt; `fairy` drafts the tickets and opens only those the human picks | y - AD-026 |

## Sources

- Issue #38 "Gardening: skills for tech debt and web development best practices" - binding - the problem, the options and the Done when
- `tech-leads-club/agent-skills` at `4d424cb` (2026-12-01), MIT - binding - the skills installed and their content
- `docs/ai/tickets.md` - binding - the ticket types and format the drafts follow
