# 0023. tlc-spec-lean replaces tlc-spec-driven behind /dev

- **Status:** Accepted, as a trial
- **Date:** 2026-12-16
- **Decided by:** obogoni (project owner)
- **Amends:** [ADR 0022](0022-tlc-spec-driven-behind-dev-and-discover.md)

## Context

ADR 0022 put `tlc-spec-driven` 5.1.0 behind `/dev` for its proofs, its Verifier and its screens judge, and turned down `tlc-spec-lean` 3.4.0 because it "dropped the screens judge".

Lean dropped the separate screens sub-agent, not the screen check. At the same commit, `790fa0e270b08398d381de1d759c1883d7daf810`, lean's one review is a fresh sub-agent that opens the running app at each capture's size, brings it to each captured state and inventories the capture row by row, `same` or `differs`. Every `differs` row is a finding, fixed in the one fix pass or asked of the user. The builder also puts each captured state beside its capture while building.

What lean gives up is the scaffolding around that: `check_proofs.py` and `proofs.md`, the Verifier's probes of each test, `*.running.png` kept as evidence, a second screens round, and lessons. Fairy is a small, new repo with no legacy code, which is what lean is for. The owner wants to try it.

## Decision

- Install `tlc-spec-lean` 3.4.0 from [`tech-leads-club/agent-skills`](https://github.com/tech-leads-club/agent-skills), in copy mode, unedited, at the same pin, `790fa0e270b08398d381de1d759c1883d7daf810`. Remove `tlc-spec-driven`.
- `/dev` invokes `tlc-spec-lean`. `/discover` and `tlc-discover` stay; its description already points to `tlc-spec-lean`.
- `scripts/check-tlc-skills.sh` checks `tlc-spec-lean` in place of `tlc-spec-driven`.
- A PR is opened once the review's fix pass is committed and the repo's test, build and lint commands pass, not once the Verifier finishes.
- This is a trial. If lean's review lets screens through that differ from their capture, the fallback is a Fairy screens skill that runs a dedicated judge after the review, before going back to `tlc-spec-driven`.

## Alternatives considered

- **Stay on `tlc-spec-driven`.** Keeps the proofs, the Verifier and two screens rounds, at about two and a half times the text (about 20,000 words against 8,000) and more sub-agent time per feature.
- **Lean plus a Fairy screens skill from the start.** A dedicated sub-agent per feature that only judges screens. It would repeat the inventory lean's review already makes, so it waits for evidence that the review misses things.

## Consequences

- Every session pays for about 40 fewer description words: lean's 110 replace `tlc-spec-driven`'s 150.
- The human stops once, at the plan. There is no separate task approval.
- No pictures are kept. A screen's evidence is the `same` and `differs` rows in `review.md`; `docs/design/README.md` says so.
- Features under `.specs/features/` built before this stay as history. A feature resumed later is planned again with `/dev`. The layouts differ:

| Before (`tlc-spec-driven`) | Now (`tlc-spec-lean`) |
| --- | --- |
| `spec.md`, and `design.md` and `tasks.md` for large features | One `plan.md`: problem, must never, external behavior, shape, surface, doors, criteria, slices, answers and the approval |
| `proofs.md`, `verification.md`, `screens.md` | One `review.md`: the reviewer's verdict, findings and one inventory table per capture |
| `captures/`, with `*.running.png` beside each capture | `captures/`, binding sources only |
| `.specs/STATE.md`, `lessons.json`, `LESSONS.md` | `STATE.md` and its `AD-NNN` decisions carry on; the lessons files are no longer read and stay as history |
