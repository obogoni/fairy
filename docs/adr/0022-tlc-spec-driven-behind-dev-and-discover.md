# 0022. tlc-spec-driven, behind /dev and /discover

- **Status:** Accepted; amended by [0023](0023-tlc-spec-lean-replaces-tlc-spec-driven.md) (`tlc-spec-lean` replaces `tlc-spec-driven` behind `/dev`)
- **Date:** 2026-12-14
- **Decided by:** obogoni (project owner), in FRY-61
- **Amends:** [ADR 0016](0016-tlc-skills-with-a-thin-fairy-layer.md)

## Context

Fairy planned with `tlc-plan` and built with `tlc-implement`, two Tech Leads Club skills. The catalog has replaced them with skills that run the whole loop in one. Staying means no more fixes and a copy that drifts from the catalog.

The catalog offers two replacements. At commit `790fa0e270b08398d381de1d759c1883d7daf810` (2026-12-10):

- `tlc-spec-lean` 3.4.0 has one human-approved plan, a build slice by slice, and one review by a fresh sub-agent. It dropped the proofs, `checks.md`, the Verifier, the screens judge and lessons.
- `tlc-spec-driven` 5.1.0 keeps them. Each requirement has a test named after its ID, `check_proofs.py` runs them and writes `proofs.md`, an independent Verifier probes the diff, and a screens sub-agent judges each screen against its capture.

Agents write most of Fairy's code, and the owner values the screens judge.

The skill names are long to type. The owner asked for `/dev` and `/discover`.

## Decision

- Install `tlc-spec-driven` 5.1.0 from [`tech-leads-club/agent-skills`](https://github.com/tech-leads-club/agent-skills) with its installer, in copy mode, unedited. Remove `tlc-plan` and `tlc-implement`.
- Keep `tlc-discover` 0.10.0 for discovery. It is still in the catalog, and its description now points to `tlc-spec-driven`.
- Pin all six TLC skills to `790fa0e270b08398d381de1d759c1883d7daf810`: `accessibility`, `react-best-practices`, `security-best-practices`, `coupling-analysis`, `tlc-discover` and `tlc-spec-driven`. The four from ADR 0016 are identical at that commit. `scripts/check-tlc-skills.sh` checks all six.
- Add two project skills, `dev` and `discover`, that tell Claude to invoke `tlc-spec-driven` and `tlc-discover` with the arguments given. Both set `disable-model-invocation: true`, so only the user runs them and their descriptions cost no context.

## Alternatives considered

- **`tlc-spec-lean` 3.4.0.** Lighter: one human stop and about half the text. But it gives up the proofs, the Verifier and the screens judge, which is how Fairy trusts agent code today.
- **`addyosmani/agent-skills`.** 24 skills along define, plan, build, verify, review and ship. Good practices, but enforced by prose; nothing fails a build, and no screen is judged against a design.
- **pstack** (`michael-denyer/pstack-claude`). About 70 skills and hooks that route work by one person's style, with strong independent review and formal-verification skills. Much more always-on context, and no screen judged against a design. Its verification skills are inputs for FRY-52.
- **Rename the installed copies to `dev` and `discover`.** Shortest path, but it edits the copies: the check script would need exceptions, and every update brings the old names back.
- **Drop `tlc-discover` and plan discovery with `tlc-spec-driven`.** One skill less, but big or uncertain work loses its design doc step.

## Consequences

- Every session pays for about 40 fewer description words: `tlc-spec-driven`'s 150 replace about 190 for `tlc-plan` and `tlc-implement`. The aliases add none.
- A personal skill in `~/.claude/skills/` wins over a project skill of the same name. Anyone with a personal `tlc-spec-driven` or `tlc-discover` gets theirs, not the pinned one, until they delete it.
- Updating a TLC skill means running its installer again, then `scripts/check-tlc-skills.sh` with the new commit, then updating the commit here.
- Features under `.specs/features/` built before this keep `tlc-plan`'s layout and stay as history. A feature resumed later is specified again with `/dev`. The layouts differ:

| Before (`tlc-plan` and `tlc-implement`) | Now (`tlc-spec-driven`) |
| --- | --- |
| `plan.md`: problem, shape, surface, criteria | `spec.md`: problem, must never, external behavior, answers, criteria each starting with its ID; `design.md` and `tasks.md` only for large features |
| `checks.md`: a check per criterion, each with its proof | A test named after each requirement ID; `## Checks` only for what a test does not prove |
| `proofs.md`, `verification.md`, `screens.md` | The same three files, written the same way |
| `.specs/STATE.md`, `lessons.json`, `LESSONS.md` | Unchanged; `lessons.py` reads the existing store |
