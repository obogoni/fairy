# 0016. Tech Leads Club skills, with a thin Fairy layer

- **Status:** Accepted; amended by [0022](0022-tlc-spec-driven-behind-dev-and-discover.md) (`tlc-spec-driven` replaces `tlc-plan` and `tlc-implement`; the pin moves to `790fa0e`)
- **Date:** 2026-12-05
- **Decided by:** obogoni (project owner), in #38
- **Builds on:** ADR 0001

## Context

The repo's skills covered planning, building, PRs and review, but not tech debt or web best practices. Debt found while building was fixed out of scope or lost, and accessibility, React performance and security came from the model's general knowledge, applied differently every session.

Claude Code loads every skill's name and description into every session and the rest of a skill only when it is used, so each skill installed has a cost that never goes away.

## Decision

- Install four skills from [`tech-leads-club/agent-skills`](https://github.com/tech-leads-club/agent-skills) at commit `4d424cb0eb119e758f2749cb91f0d6c968cc76af`, with its installer in copy mode, for Claude Code, in the project: `accessibility`, `react-best-practices`, `security-best-practices` and `coupling-analysis`. They stay unedited; `scripts/check-tlc-skills.sh <commit>` shows they match the catalog.
- Write one thin skill, `fairy` (at most 400 words, no code, no references), that says when each of the four applies, what in them Fairy does not use, and that `docs/conventions/` wins a disagreement. It restates no convention.
- Tech debt found outside the task is drafted as `gardening` or `risk` tickets, ranked, and only the drafts the human picks are opened.
- `AGENTS.md` tells every session to load `/fairy` before planning, building or reviewing. `tlc-plan`, `tlc-implement` and `the-judge` are not edited.

## Alternatives considered

- **Adopt published skills only** (#38's first option). Cheapest, but nothing tells an agent that Fairy is a Vite SPA and not Next.js, or how debt becomes a ticket here.
- **Write our own** (#38's second option). Stays in step with our docs, but means writing and maintaining accessibility, React and security guidance others already maintain, and every skill we write adds to every session.
- **Mix: published skills, a Fairy layer and our own tech-debt skill** (#38's third option). TLC has no tech-debt skill, but its `coupling-analysis` finds the debt, so the only Fairy-specific part, turning findings into tickets, fits in the `fairy` skill.
- **Wire the skills inside `tlc-plan`, `tlc-implement` and `the-judge`.** Harder to skip, but `agent-skills update` overwrites the edits.
- **More TLC skills** (`web-best-practices`, `core-web-vitals`, `tactical-ddd`, `modular-design-principles`, `domain-analysis`). Left out to keep the always-on cost small. `web-best-practices` overlaps `security-best-practices` and the Cloudflare conventions.

## Consequences

- Every session pays for five more descriptions, about 240 words: about 50 for each TLC skill and 40 for `fairy`.
- Updating a TLC skill means running its installer again, then running `scripts/check-tlc-skills.sh` with the new commit and updating the commit here.
- Where a TLC skill is wrong for Fairy, the fix goes in `fairy`, never in the copy.
- `react-best-practices` is mostly about Next.js and server rendering; `fairy` tells agents to skip those rules, and only part of it applies.
