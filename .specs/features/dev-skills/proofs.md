# dev-skills proofs

**HEAD**: a76e6cc
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 23 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `scripts/check-tlc-skills.sh 790fa0e270b08398d381de1d759c1883d7daf810` | pass |
| C2 | `f=.claude/skills/tlc-spec-driven/SKILL.md; cp "$f" "$f.orig"; echo '# edited' >> "$f"; scripts/check-tlc-skill` | pass |
| C3 | `claude -p "/dev Do not plan anything. Reply with only the metadata version of the skill you loaded." < /dev/nu` | pass |
| C3 | `claude -p "/discover Do not discover anything. Reply with only the metadata version of the skill you loaded." ` | pass |
| C4 | `walk` | pass (Walked) |
| C5 | `test -z "$(git diff --name-status main -- .specs/features ':!.specs/features/dev-skills')"` | pass |
| SKL-01 | `run skills` | pass |
| SKL-02 | `run skills` | pass |
| SKL-03 | `check C1` | pass |
| SKL-04 | `check C2` | pass |
| SKL-05 | `run skills` | pass |
| SKL-06 | `run skills` | pass |
| SKL-07 | `run skills` | pass |
| SKL-08 | `check C3` | pass |
| SKL-09 | `run skills` | pass |
| SKL-10 | `check C4` | pass |
| SKL-11 | `run skills` | pass |
| SKL-12 | `check C5` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |
| Build | `pnpm format:check` | pass |
| Build | `pnpm test` | pass |

## Output

`Run skills` - exit 0

```
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > fairy says when to load each TLC skill 1ms
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > fairy skips the Next.js rules and links ADR 0001 0ms
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > fairy defers to the conventions 0ms
 ✓ |unit| tests/repo/skills.test.ts > the fairy skill > fairy drafts debt as tickets and opens only those picked 1ms
 ✓ |unit| tests/repo/skills.test.ts > the dry runs > the coupling dry run ends with ranked drafts and opens nothing 3ms
 ✓ |unit| tests/repo/skills.test.ts > the workflow and the record > AGENTS.md loads /fairy from the Workflow 1ms
 ✓ |unit| tests/repo/skills.test.ts > the workflow and the record > ADR 0016 records the options, the commit and the cost 2ms
 ✓ |unit| tests/repo/skills.test.ts > the docs name /dev and /discover > SKL-09 tickets.md sends discovery to /discover and slices to /dev 1ms
 ✓ |unit| tests/repo/skills.test.ts > the docs name /dev and /discover > SKL-11 ADR 0022 records the switch, the pin, the alternatives and the layouts 1ms
 ✓ |unit| tests/repo/skills.test.ts > the docs name /dev and /discover > SKL-11 the aliases link ADR 0022 1ms

 Test Files  1 passed (1)
      Tests  22 passed (22)
   Start at  15:36:27
   Duration  288ms (tests 45%, import 31%, transform 13%, worker 10%)
```

`scripts/check-tlc-skills.sh 790fa0e270b08398d381de1d759c1883d7daf810` - exit 0

```
accessibility identical to 790fa0e270b08398d381de1d759c1883d7daf810
react-best-practices identical to 790fa0e270b08398d381de1d759c1883d7daf810
security-best-practices identical to 790fa0e270b08398d381de1d759c1883d7daf810
coupling-analysis identical to 790fa0e270b08398d381de1d759c1883d7daf810
tlc-discover identical to 790fa0e270b08398d381de1d759c1883d7daf810
tlc-spec-driven identical to 790fa0e270b08398d381de1d759c1883d7daf810
```

`f=.claude/skills/tlc-spec-driven/SKILL.md; cp "$f" "$f.orig"; echo '# edited' >> "$f"; scripts/check-tlc-skill` - exit 0

```
accessibility identical to 790fa0e270b08398d381de1d759c1883d7daf810
react-best-practices identical to 790fa0e270b08398d381de1d759c1883d7daf810
security-best-practices identical to 790fa0e270b08398d381de1d759c1883d7daf810
coupling-analysis identical to 790fa0e270b08398d381de1d759c1883d7daf810
tlc-discover identical to 790fa0e270b08398d381de1d759c1883d7daf810
diff -r -x .skill-meta.json -x __pycache__ /tmp/tmp.hZAAVwTQ4H/packages/skills-catalog/skills/(development)/tlc-spec-driven/SKILL.md .claude/skills/tlc-spec-driven/SKILL.md
175a176
> # edited
Only in .claude/skills/tlc-spec-driven: SKILL.md.orig
```

`claude -p "/dev Do not plan anything. Reply with only the metadata version of the skill you loaded." < /dev/nu` - exit 0

```
5.1.0
Warning: this sign-in ends between 2026-12-17 and 2026-12-20 (in 3 days at the earliest). Renewing it does not move those dates. Run claude auth login before then, or use claude setup-token for unattended jobs.
```

`claude -p "/discover Do not discover anything. Reply with only the metadata version of the skill you loaded." ` - exit 0

```
0.10.0
Warning: this sign-in ends between 2026-12-17 and 2026-12-20 (in 3 days at the earliest). Renewing it does not move those dates. Run claude auth login before then, or use claude setup-token for unattended jobs.
```

`test -z "$(git diff --name-status main -- .specs/features ':!.specs/features/dev-skills')"` - exit 0

```
(no output)
```
