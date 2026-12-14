# Dev skills: tlc-spec-driven behind /dev and /discover Specification

**Approved**: 2026-12-14 - user: "deleted the globals, repin all six, list is fine, approved"

## Problem Statement

Fairy plans and builds with `tlc-plan` and `tlc-implement`. The Tech Leads Club catalog has replaced them with skills that run the whole loop in one. If we stay, they stop getting fixes and drift from the catalog. The owner wants short names: `/dev` to plan and build, `/discover` for discovery. Evidence: FRY-61, and the catalog at `790fa0e270b08398d381de1d759c1883d7daf810` (2026-12-10).

## Goals

- [ ] `/dev` loads `tlc-spec-driven` 5.1.0, and `/discover` loads `tlc-discover` 0.10.0, both identical to the catalog at the pinned commit
- [ ] No doc, label or lock entry names `tlc-plan` or `tlc-implement` as the way to work

## Out of Scope

| Feature | Reason |
| --- | --- |
| Rewriting old `.specs/features/*` into `spec.md` and `tasks.md` | They are history; a feature resumed later is specified again with `/dev` (ADR 0022 says so) |
| Changing `the-judge`, `pr` or the four web skills' content | Untouched by this switch; the four are only re-pinned, and they are identical at the new commit |
| A Fairy-specific gate on top of `tlc-spec-driven` | 5.1.0 keeps the Verifier, proofs and the screens judge |
| addyosmani/agent-skills or pstack skills | Compared on 2026-12-14; not adopted (ADR 0022 records why) |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | `/dev` or `/discover` runs a copy other than the pinned one | SKL-03, SKL-06, SKL-07 |
| N2 | A TLC copy edited by hand passes the check | SKL-04 |
| N3 | A file of an existing feature under `.specs/features/` is deleted or changed | SKL-12 |
| N4 | `tlc-plan` or `tlc-implement` stays loadable from the project | SKL-05 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| A personal skill in `~/.claude/skills/` wins over a project skill of the same name | doc | https://code.claude.com/docs/en/skills#resolve-skills-that-share-a-name: "Enterprise over personal, and personal over project. With `deploy` in both `~/.claude/skills/` and the project's `.claude/skills/`, `/deploy` runs the personal one" |
| `disable-model-invocation: true` keeps a skill's description out of context, and the user can still run it with `/name` | doc | https://code.claude.com/docs/en/skills#control-who-invokes-a-skill, invocation table: "Description not in context, full skill loads when invoked" |
| A user-only skill can tell Claude to invoke another skill with the Skill tool, and `$ARGUMENTS` reaches it | sandbox | 2026-12-14: a scratch project with `zzalias` (`disable-model-invocation: true`, body "Invoke the `zztarget-skill` skill ... $ARGUMENTS") and `zztarget-skill`; `claude -p "/zzalias hello-42"` printed `TARGET-LOADED args=hello-42` |
| The catalog installer copies a skill into `.claude/skills/<name>/` and records it in `.agents/.skill-lock.json` | production | The six skills already installed this way (lock entries with `"method": "copy"`, 2026-11-22 and 2026-12-05) |
| `tlc-spec-driven` 5.1.0's `lessons.py` reads Fairy's `.specs/lessons.json` | sandbox | 2026-12-14: `lessons.py list --root .` exits 0; the store holds 56 `candidate` lessons and no `confirmed` one |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Feature folder name | `.specs/features/dev-skills/` | Names the outcome, not the vendor | y - code settles |
| ADR number | `0022`, amending 0016 | Next free number in `docs/adr/` | y - code settles |

**Open questions:** none - all resolved or logged above.

## Answers

- Q0 skill choice: "ok, lets go with tlc-spec-driven" - SKL-01..03
- Q0 short names: "is it possible to change this names though? ... i wanted something simple like /dev and /discover" - SKL-06, SKL-07
- Q0 alias approach: "go with the alias skills, update the ticket and start" - SKL-06, SKL-07, SKL-11
- Q1 delete the personal `tlc-*` copies in `~/.claude/skills/`, which win over the project's: "deleted the globals" - SKL-08 (C3 runs on this machine with no personal copy)
- Q2 re-pin the four web skills to `790fa0e`: "repin all six" - SKL-03, SKL-11
- Q3 the Must never list: "list is fine" - SKL-03, SKL-04, SKL-05, SKL-06, SKL-07, SKL-12

## User Stories

### P1: Install tlc-spec-driven and retire tlc-plan and tlc-implement ⭐ MVP

**User Story**: As the owner, I want the repo on `tlc-spec-driven` 5.1.0, unedited and checked against the catalog, so that planning and building keep getting the catalog's fixes.

**Why P1**: Every later ticket is planned and built with it.

**Acceptance Criteria**:

1. **SKL-01** The repo SHALL hold `.claude/skills/tlc-spec-driven/SKILL.md` with `version: 5.1.0`
2. **SKL-02** The repo's `.agents/.skill-lock.json` SHALL hold a `tlc-spec-driven` entry with `"agents": ["claude-code"]`, `"method": "copy"` and `"global": false`
3. **SKL-03** WHEN `scripts/check-tlc-skills.sh 790fa0e270b08398d381de1d759c1883d7daf810` runs THEN it SHALL exit 0 after `diff -r` of `accessibility`, `react-best-practices`, `security-best-practices`, `coupling-analysis`, `tlc-discover` and `tlc-spec-driven` against the catalog folders, ignoring `.skill-meta.json` and `__pycache__`
4. **SKL-04** IF a line of any of those six copies differs from the catalog THEN `scripts/check-tlc-skills.sh` SHALL exit non-zero
5. **SKL-05** The repo SHALL NOT hold `tlc-plan` or `tlc-implement` under `.claude/skills/` or as keys in `.agents/.skill-lock.json`

**Independent Test**: run the check script at the pinned commit; it prints six "identical" lines and exits 0.

---

### P1: /dev and /discover ⭐ MVP

**User Story**: As the owner, I want to type `/dev FRY-45` or `/discover FRY-55`, so that I don't type vendor names.

**Why P1**: The reason the owner asked.

**Acceptance Criteria**:

1. **SKL-06** The repo SHALL hold `.claude/skills/dev/SKILL.md`, alone in its folder, whose frontmatter has `name: dev` and `disable-model-invocation: true`, and whose body tells Claude to invoke the `tlc-spec-driven` skill with `$ARGUMENTS`
2. **SKL-07** The repo SHALL hold `.claude/skills/discover/SKILL.md`, alone in its folder, whose frontmatter has `name: discover` and `disable-model-invocation: true`, and whose body tells Claude to invoke the `tlc-discover` skill with `$ARGUMENTS`
3. **SKL-08** WHEN the owner types `/dev <args>` THEN the session SHALL load `tlc-spec-driven` with `<args>`

**Independent Test**: in a new session in the worktree, `/dev ping` loads `tlc-spec-driven` 5.1.0.

---

### P1: Docs, labels and the record name the new skills ⭐ MVP

**User Story**: As an agent reading the repo, I want the docs to name `/dev` and `/discover`, so that I plan with the installed skill.

**Why P1**: `docs/ai/tickets.md` is read before every ticket.

**Acceptance Criteria**:

1. **SKL-09** The file `docs/ai/tickets.md` SHALL say Discovery runs with `/discover` and a Feature slice is planned and built with `/dev`, and SHALL NOT contain `/tlc-plan`, `/tlc-implement` or `/tlc-discover`
2. **SKL-10** The Linear `discovery` label description SHALL name `/discover`, and the `slice` label description SHALL name `/dev`
3. **SKL-11** The repo SHALL hold `docs/adr/0022-tlc-spec-driven-behind-dev-and-discover.md` with `## Decision`, the commit `790fa0e270b08398d381de1d759c1883d7daf810`, the alternatives `tlc-spec-lean`, `addyosmani/agent-skills`, `pstack` and renaming the copies, and the `.specs/` layout differences (`plan.md` vs `spec.md`, `checks.md` vs tests named after requirement IDs); `docs/adr/README.md` SHALL index it, and ADR 0016's status line SHALL say it is amended by 0022
4. **SKL-12** The change SHALL NOT delete or modify any file under `.specs/features/` other than `.specs/features/dev-skills/`

**Independent Test**: `grep -rn 'tlc-plan\|tlc-implement' docs AGENTS.md .claude/skills` finds only ADR 0016 and 0022.

---

## Sources

- FRY-61 (Linear) - the problem, the decisions and Done when
- ADR 0016 - how TLC skills are installed and checked
- tech-leads-club/agent-skills at `790fa0e` - `tlc-spec-driven` 5.1.0, `tlc-discover` 0.10.0

---

**Run skills**: `pnpm vitest run tests/repo/skills.test.ts --reporter=verbose`
**Build**: `pnpm build; pnpm typecheck; pnpm lint; pnpm format:check; pnpm test`

## Checks

**C1** - The check script passes at the pinned commit, six "identical" lines (SKL-03)
Proof: `scripts/check-tlc-skills.sh 790fa0e270b08398d381de1d759c1883d7daf810`

**C2** - One edited line in `.claude/skills/tlc-spec-driven/SKILL.md` makes the script exit non-zero; the file is restored after (SKL-04)
Proof: `f=.claude/skills/tlc-spec-driven/SKILL.md; cp "$f" "$f.orig"; echo '# edited' >> "$f"; scripts/check-tlc-skills.sh 790fa0e270b08398d381de1d759c1883d7daf810; code=$?; mv "$f.orig" "$f"; test "$code" -ne 0`

**C3** - A new session in the worktree loads `tlc-spec-driven` 5.1.0 from `/dev`, and `tlc-discover` 0.10.0 from `/discover` (SKL-08)
Proof: `claude -p "/dev Do not plan anything. Reply with only the metadata version of the skill you loaded." < /dev/null | grep -F 5.1.0`
Proof: `claude -p "/discover Do not discover anything. Reply with only the metadata version of the skill you loaded." < /dev/null | grep -F 0.10.0`

**C4** - Both Linear labels read back with the new names (SKL-10)
Proof: walk

**C5** - No file of an existing feature changed (SKL-12)
Proof: `test -z "$(git diff --name-status main -- .specs/features ':!.specs/features/dev-skills')"`

## Handoff

**Settled mid-build:** none
**Dispatched:** Verifier at af9320acad493123927dd6d47a5ae03cd34e0dee, returned PASS (no screens sub-agent: no criterion cites a capture)
**Walked:** 2026-12-14, C4: updated both labels with Linear MCP `save_issue_label`, then read them back with `list_issue_labels` for team FRY: `discovery` = "Planning session for a big or uncertain feature, with /discover"; `slice` = "Chunk of big work from discovery, planned and built with /dev".
