verified_sha: d06658311d6a0a286d0d35fb666dc15777e0384a

# Review: screen check (FRY-73)

**Verdict:** does what the request and the plan ask. No finding: the probes found nothing wrong, and there is no `differs` row. There are notes below, the main ones being a door-1 alternative missing from the ADR and the ADR commit not yet being on the PR.

Scope: `ad63bba..d066583` plus the uncommitted `plan.md` edit (the `**Review:**` line only).

## How it was checked

- Read the request, every quoted reply in `## Answers`, each criterion, each `## Must never` row and the full diff.
- `pnpm build`, then `pnpm screens --repeat-each=5` on port 3106 against `fairy_e2e_wt_spike_fry_73_screenshot_tests`, using the shared `fairy-screens-1.65.1` container. 11 passed: the setup plus 5 phone and 5 desktop runs, each with new appointment ids.
- Opened both committed baselines. `file` gives 780×1688 and 2880×1800 (criterion 4).
- CI, read with `gh`:
  - run 50097823713 on 2c104a6: success.
  - run 50099698563 on 06a238b, the gap 6 → 8 px commit: failure. `[screens-phone] ✘` and `[screens-desktop] ✘`, and a `test-results` artifact of 876,330 bytes.
  - run 50101841644 on 79ddcc7, the revert: attempts 1 to 4 all success, with both screenshot tests ✓.
- FRY-74 in Linear: exists, labelled `gardening`, in Backlog. It covers the other screens, has the spec-lean close commit the baselines, and lists the image-pull options to choose from.

## Captures

None. `.specs/features/screen-check/captures/` does not exist. The plan's `## Differences from the source` says there is no binding capture: the pictures are of the running app. So there are no capture inventory tables.

Instead, the running app was compared with the committed baselines through `pnpm screens`: 10 of 10 matched pixel for pixel (`maxDiffPixels: 0`) and matched the aria text. Looking at the baselines by eye:
- Phone: Agora (Carlos Lima, 10:00 – 11:00), DEPOIS with Juliana, Marcos and Beatriz, and "Mais cedo: 08:30 Ana Souza · Ver".
- Desktop: the week 30 nov – 5 dez, with the Hoje panel (Agora card, "DEPOIS, HOJE") and Ana muted in Seg 30.

## Probes

Each probe ran from the scratch directory `/tmp/fry73-review-scratch`. No repository file or app data was changed. Playwright wrote into the gitignored `test-results/`.

1. **Must never 3: in CI, a missing baseline must fail and must not be written.**
   - Input: `CI=1 pnpm exec playwright test --config /tmp/fry73-review-scratch/ci-missing.config.ts --project screens-phone`. That config is the repo's config with `snapshotPathTemplate` pointed at an empty `/tmp/fry73-review-scratch/snap/`.
   - Returned: `Error: A snapshot doesn't exist at /tmp/fry73-review-scratch/snap/hoje-screens-phone.png`, 1 failed, exit 1, and `snap/` still empty. Holds.
2. **Must never 5 and criterion 10: without Docker, the screenshot projects must not be skipped silently.**
   - Input: `pnpm screens`, with a stub `docker` that exits 1 ("Cannot connect to the Docker daemon") first on `PATH`.
   - Returned: `[screens-browser]` failed with "Screenshot tests take their pictures in Docker, and Docker is not running. Start Docker and run again.", exit 1. Holds.

Must never 2 (a 2 px move passing) was already shown in CI by run 50099698563, so it was not probed again.

## Findings

None.

## Notes

- **Criterion 16:** the ADR's `## Alternatives considered` leaves out door 1's first rejected alternative: Playwright's default `{testFilePath}-snapshots/...-{platform}` path. The Layout bullet says "no platform suffix" but not why the default was rejected.
- **The ADR commit is not on the PR yet:** PR #73's head is 79ddcc7. The ADR, README and docs commit d066583 is local only, so CI has not run on HEAD (it only changes docs).
- **Criterion 3 names the later appointment "Próxima",** but Hoje shows no such label: the screen draws it under "DEPOIS" (phone) and "DEPOIS, HOJE" (desktop). The state is there; only the plan's word differs from the app's.
- **Criterion 3 lists "Mais cedo" as a state,** but the desktop Hoje panel has no "Mais cedo" row. Ana appears muted in the week column. This is how the app already behaves, not something this change did.
- **Criterion 11 says "names and phones invented in the test file",** but they come from `monday()` in `tests/e2e/agenda-support.ts`, which the test imports. They are invented, so D4 holds; only the wording of the criterion is missed.
- **Ports are derived from the version modulo 900, so far-apart versions can share one:** 1.36.0 and 1.94.2 both map to 39313, the same as 1.65.1. Versions a patch apart never collide. On a collision the new container cannot bind and the setup fails ("stopped before it answered"). Playwright's own version check should also refuse the other server, so the wrong version should not serve the run. Not probed.
- **Every container start runs `npx -y playwright@<version> run-server` inside the image,** which needs the npm registry. CI measured 8.3 s for this setup step.
- **The aria snapshot masks only UUIDs.** Nothing else in it varied over 10 local runs and 4 CI attempts, and the trailing empty `- paragraph` is stable.
- **Criterion 15 (two worktrees starting at once) was not re-run here.** The code covers that race: the second `docker run` gets "is already in use" and reuses the first container. The ADR records that it passed.
- **Criterion 5 says "the same global setup", but it is a setup project (`screens-browser`), not a `globalSetup`.** The effect is the same, and it lets `--project phone` run without Docker.
- **The phone project spreads `devices['Pixel 7']`,** so it keeps `isMobile`, touch and the Android user agent, at the design's 390×844, scale 2. That is fine; it is noted because it is not a plain viewport.
