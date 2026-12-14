# Dev skills verification

verified_sha: af9320acad493123927dd6d47a5ae03cd34e0dee
**Verdict**: PASS
**Proofs**: `proofs.md` at af9320a
**Verifier**: independent sub-agent (author != verifier)

## Findings

None - check-tlc-skills.sh at 790fa0e exits 0 with six "identical" lines; an added file in tlc-discover and a one-line edit in accessibility each make it exit 1 (both restored); `git diff --name-status main..af9320a -- .specs` adds only dev-skills files; no tlc-plan/tlc-implement folder, lock key or personal copy in ~/.claude/skills; `lessons.py list --root .` exits 0.

## Notes

- `.claude/skills/fairy/SKILL.md` ("Which skill, when") still lists only the four web skills and links only ADR 0016. AGENTS.md says /fairy "says which installed skill applies" before planning or building, but it names neither `/dev` nor `/discover`. No criterion requires it.
- `diff -x __pycache__` skips any file or folder with that name anywhere in a copy, so a hand edit inside a `__pycache__` folder would pass the check. It is ignored by git, and the catalog ships none. This does not break N2 in practice.
- The spec's Independent Test grep (`docs AGENTS.md .claude/skills`) finds only ADR 0016 and 0022, as stated. Outside that scope, `.specs/STATE.md` AD-026 still names `/tlc-plan` and `/tlc-implement`. It is a dated decision record, not a how-to.
- SKL-02's test checks `agents`, `method` and `global` but not `contentHash`. The lock's hash matches `.skill-meta.json` (69bd7c97...).
