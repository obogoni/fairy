# 0024. Screenshot tests in the Playwright Docker browser

- **Status:** Accepted
- **Date:** 2026-12-17
- **Decided by:** obogoni, in FRY-73 (spike) and its plan, `.specs/features/screen-check/plan.md`
- **Builds on:** D4, D10, [ADR 0012](0012-public-repository.md), [ADR 0023](0023-tlc-spec-lean-replaces-tlc-spec-driven.md)

## Context

The spec-lean review compares a new screen with its Claude Design capture once, when the feature closes. After that nothing checks the screen again: a later change, such as `desktop.css` restyling agenda's `.now-card`, can move an approved screen and pass every gate. Agents write most of Fairy's UI and need a pass/fail check that says "this screen changed", with a diff they can act on. A pure restyle such as FRY-71 has no drawing to compare against, so "zero screenshot diffs" is its only proof that nothing moved.

Playwright's `toHaveScreenshot()` compares a page with a committed picture. Browsers render differently by operating system, browser build and host (fonts, anti-aliasing), so a picture is only comparable with one taken in the same environment.

## Decision

- **One browser takes every picture**: the Chromium in `mcr.microsoft.com/playwright:v<installed @playwright/test>-noble`, locally and in CI. The setup project `screens-browser` starts it as `fairy-screens-<version>`, running `playwright run-server` on the host network on a port derived from the version, and reuses it when it is already up. The tests drive it through `connectOptions.wsEndpoint`. The tag follows the installed version, so upgrading Playwright changes the browser and the baselines in the same pull request. Without Docker the run fails; it never skips.
- **In pt-BR** ([FRY-77](https://linear.app/obogoni/issue/FRY-77)): the container starts with `LANG=pt_BR.UTF-8` and `LANGUAGE=pt_BR:pt`, so a time field reads "15:00" as in the dentist's browser, not "03:00 PM". Chromium on Linux takes that from its process's environment: a page's `locale`, `--lang` and `env` in the run-server's launch options all left it in 12-hour form (probe, 2026-12-17). A container of the right version without that environment is replaced, not reused.
- **Baselines are taken locally** with `pnpm screens:update` and committed with the change. The pull request shows each changed PNG in GitHub's image diff. CI never writes one (`updateSnapshots: 'none'`).
- **Layout**: `tests/screens/<screen>.spec.ts`, baselines in `tests/screens/__screens__/<name>-<project>.png`, no platform suffix, outside Prettier. Projects `screens-phone` (390 × 844) and `screens-desktop` (1440 × 900), both at scale 2, the size of the design exports. The existing `phone` and `desktop` e2e projects keep the host browser.
- **Strictness**: `maxDiffPixels: 0` with Playwright's per-pixel `threshold` of 0.2. Animations are off and the caret hidden (Playwright's defaults); each test pins the clock and seeds invented data (D4: the repository is public).
- **An aria snapshot beside each picture**: the page's `ariaSnapshot()` with every UUID replaced by `<id>`, kept as `<name>-aria-<project>.yml`. It says in words which text or control changed. Playwright's own `toMatchAriaSnapshot` was not used because it would store each link's appointment id, which changes every run.
- **On failure** Gate 8 uploads `test-results/`, which holds `-expected`, `-actual` and `-diff` images per failed project.

## Alternatives considered

- **The host's browser, with a tolerance.** No Docker, but a baseline taken on a laptop may not match GitHub's runner, and a tolerance loose enough to absorb that can let a 2 px move pass.
- **Baselines written by a CI job that commits them.** Same pixels as the check, but nothing can be checked locally, and every redesign adds a bot commit.
- **A hosted service** (Argos, Chromatic, Percy). Review UI included, but a paid third party for one developer, against the budget tenet.
- **Pictures in the existing e2e projects.** Their sizes (Pixel 7, 1280 × 720) are not the sizes the screens are drawn at, and they would need the Docker browser for every behaviour test.
- **Aria snapshots only.** Independent of rendering, but blind to colour, spacing and alignment, which is what a restyle moves.

## Evidence (2026-12-17, PR #73)

| What | Result |
| --- | --- |
| Same picture twice, locally | `pnpm screens --repeat-each=5`: 10 of 10 passed, each with new appointment ids |
| Local baselines on GitHub's runner | [run 50097823713](https://github.com/obogoni/fairy/actions/runs/50097823713): both pass |
| `.now-card` `gap` 6 → 8 px | [run 50099698563](https://github.com/obogoni/fairy/actions/runs/50099698563): both fail, phone 43,400 px and desktop 33,264 px different, the same counts as locally; `test-results` artifact holds the three images per project |
| Its revert, and three reruns with no change | run 50101841644: [attempt 1](https://github.com/obogoni/fairy/actions/runs/50101841644/job/154478063436), [2](https://github.com/obogoni/fairy/actions/runs/50101841644/job/154482240021), [3](https://github.com/obogoni/fairy/actions/runs/50101841644/job/154485810409), [4](https://github.com/obogoni/fairy/actions/runs/50101841644/job/154490211832): all pass |
| Without Docker | the setup fails naming Docker; "2 did not run", exit 1 |
| Two worktrees starting at once | one container, both runs green |

## Consequences

- **Repository size**: 127 KB (phone) and 203 KB (desktop) of PNG, plus 2 KB of aria YAML each, for one screen. About 40 screen states at this rate is about 13 MB, rewritten in history each time a screen is deliberately changed.
- **CI time**: Gate 8 pulls the image (about 1.0 GB compressed) in 19 s, and the two pictures add about 4 s (setup 2.7 s, then 1.4 s each in parallel). The job took 4m43s.
- **Locally**, `pnpm e2e` now needs Docker, which it already needed for Postgres. The image is 3.7 GB unpacked, and the container stays running until `docker rm -f fairy-screens-<version>`.
- **A Playwright upgrade** regenerates every baseline in the same pull request.
- **Follow-up**: [FRY-75](https://linear.app/obogoni/issue/FRY-75) pictures the other screens of `docs/design/README.md` before the Tailwind move (FRY-71). [FRY-74](https://linear.app/obogoni/issue/FRY-74) has the spec-lean review commit a new screen's baselines when it closes, and decide from the 19 s above whether CI should pull the image only for pull requests that can change a screen, or use a Chromium-only image of our own.
