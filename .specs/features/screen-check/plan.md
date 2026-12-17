# Screen check

**Approved**: 2026-12-17 - user: "Okay, you can start. I approve."
**Settled mid-build:** after the-judge flagged that `isDesktop()` knew only the `desktop` project - user: "Fix the finding"
**Review:** sent at d066583
**Fix pass:** done - no changes needed: the review confirmed no finding; its notes are listed in the report
**Break the plan:** round 1 - critical: 0, high: 4 - H1 the aria snapshot would hold the server-made appointment id in each link's `/url`, so it fails every run: criterion 13 added, External behavior row amended; H2 `.now-card` padding is overridden on desktop by `.desk__today .now-card` (`desktop.css:16`), so the 2 px proof moved to `.now-card` `gap` (6 → 8 px), which both layouts use (criterion 6); H3 identical pixels were shown only on one machine: criterion 14 reruns Gate 8 three times on GitHub's runners and the ADR records it; H4 a shared, never-stopped run-server could serve another Playwright version or lose a port race between worktrees: criteria 1 and 15 now say a run only ever uses the container of its own installed version and that two worktrees starting at once end with one container

## Problem

The spec-lean review compares a new screen against its Claude Design capture once, when the feature closes. After that, nothing checks the screen again. A later change can move an approved screen and still pass every check: `src/client/features/agenda/desktop.css` restyles agenda's `.now-card` (defined in `agenda.css:86`), and no later review re-checks Hoje. `tests/` holds no screenshot test today (`grep -rn toHaveScreenshot tests` finds nothing).

Agents write most of Fairy's UI, so the person who pays is the dentist, who opens a screen that drifted from its design without anyone having decided it should. FRY-71 (moving the client to Tailwind) pays too: a pure restyle has no drawing to compare against, so "zero screenshot diffs" is the only proof that nothing moved.

When this ships, a change that moves the Hoje screen by 2 px, on the phone or the desktop, fails CI with an expected, an actual and a diff image an agent can download; the approach to cover every other screen is recorded in an ADR, and a follow-up ticket holds that work.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A screenshot test fails on a pull request that changed nothing on screen (a flaky gate blocks every PR) | Pictures are taken only by the Chromium in the pinned Playwright Docker image; the clock, the data and the viewport are fixed; animations off and caret hidden (`toHaveScreenshot` defaults) | 1, 2, 3, 9, 13, 14, 15 |
| A screen moves and the check passes | `maxDiffPixels: 0` with Playwright's per-pixel `threshold` 0.2; a 2 px change proven to fail in CI | 6 |
| CI writes its own baseline, so a missing or changed picture passes | `updateSnapshots: 'none'` when `CI` is set; a missing baseline fails | 7 |
| A real patient's name or phone ends up in a committed picture in this public repo (D4, ADR 0012) | The test seeds only invented names through the e2e helpers; no other data source is reachable by the e2e server | 11 |
| The screenshot tests are skipped silently, so "zero diffs" means nothing | No `skip` path: without Docker the run fails with a message naming Docker | 10 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| A browser from `mcr.microsoft.com/playwright:v1.65.1-noble` started with `playwright run-server` is driven from the host's `@playwright/test` 1.65.1 through `chromium.connect(wsEndpoint)` | sandbox | 2026-12-17: `docker run --network host ... npx -y playwright@1.65.1 run-server --port 3999`, connected from the repo's node_modules; Chromium 159.0.8154.6 answered |
| With `--network host` that browser reaches a server on the host's `localhost` | sandbox | 2026-12-17: from the container's browser, `GET http://localhost:8090/google/.well-known/openid-configuration` (the compose mock issuer) returned 200 |
| The same page screenshot from that browser is byte-identical run to run | sandbox | 2026-12-17: two runs of a 390×200 page with text and a rounded box gave the same SHA-1 `4d44bc7aab85` |
| Screenshots differ between operating systems, browser builds and hosts (fonts, rendering), so baselines must come from the environment that compares them; Playwright suggests its Docker image for that | doc | [Visual comparisons](https://playwright.dev/docs/test-snapshots), section on consistent screenshots; [Docker](https://playwright.dev/docs/docker) |
| The run-server's Playwright version must match the client's | doc | [Docker, remote connection](https://playwright.dev/docs/docker#remote-connection) |
| `toHaveScreenshot` disables CSS animations (`animations` defaults to `"disabled"`), hides the caret (`caret` defaults to `"hide"`), and waits until two consecutive screenshots are the same before comparing | doc | the installed 1.65.1 typings, `playwright/types/test.d.ts:256`, `:262`, `:10735` |
| `threshold` decides which pixels count as different; `maxDiffPixels` is unset by default, so any differing pixel fails | doc | `playwright/types/test.d.ts:240-244` |
| The default `updateSnapshots` (`'default'`) writes a missing baseline but fails the test, and never rewrites a differing one; `'none'` writes nothing | doc | `playwright/types/test.d.ts:2020-2032` |
| On failure Playwright writes `-expected.png`, `-actual.png` and `-diff.png` into `test-results/` | doc | [Visual comparisons](https://playwright.dev/docs/test-snapshots) |
| GitHub shows a changed PNG in a pull request's Files tab as an image diff (2-up, swipe, onion skin) | doc | [Rendering and diffing images](https://docs.github.com/en/repositories/working-with-files/using-files/working-with-non-code-files#rendering-and-diffing-images) |
| GitHub's `ubuntu-latest` runners have Docker and can pull public images from `mcr.microsoft.com`; the e2e job already runs Postgres and the mock issuer as containers | doc | [GitHub-hosted runners, Ubuntu image software](https://github.com/actions/runner-images); `.github/workflows/ci.yml` `e2e.services` |
| `toMatchAriaSnapshot` compares the page's accessibility tree as YAML and is independent of rendering | doc | [Aria snapshots](https://playwright.dev/docs/aria-snapshots), and the break round's run of `ariaSnapshot()` on playwright-core 1.65.1 (2026-12-17): a link renders its `/url`, so an id in a URL lands in the snapshot |

## Shape

This reuses the e2e stack as it is - the built app, `scripts/e2e-server.mjs`, the seeded tenant helpers in `tests/e2e/support.ts`, Gate 8 in CI - and adds two Playwright projects whose browser is the Docker one instead of the host's. The rules that change an outcome are the Playwright config (which projects, sizes, threshold, update mode) and the image-tag helper; the tag helper has a unit test under `tests/repo/`, and the config is proven by the screenshot tests passing and by the 2 px change failing in CI.

1. `pnpm e2e` (exists) -> Playwright config (exists) - adds projects `screens-phone` (390×844, scale 2) and `screens-desktop` (1440×900, scale 2) matching `tests/screens/*.spec.ts` (door 1); the existing `phone` and `desktop` projects are unchanged
2. `screens-browser` setup project, `tests/screens/browser.setup.ts` (new) - a dependency of both screenshot projects only, so `--project phone` needs no Docker; starts `mcr.microsoft.com/playwright:v<installed @playwright/test version>-noble` running `run-server` on the host network if no container of that tag is already up (door 2); fails naming Docker if it cannot
3. `tests/screens/hoje.spec.ts` (new) - pins the clock, signs a dentist in and seeds appointments with `tests/e2e/support.ts` (exists), opens `/`, and asserts `toHaveScreenshot('hoje.png')`, and the page's `ariaSnapshot()` with every UUID replaced by `<id>` (`tests/screens/aria.ts`) against a text snapshot with `toMatchSnapshot('hoje.aria.yml')`: `toMatchAriaSnapshot` would store the ids
4. out: pass, or fail with expected, actual and diff PNGs in `test-results/`; CI's e2e job (exists) uploads `test-results/` when it fails

```mermaid
flowchart LR
    A["1. pnpm e2e / Gate 8 (exists)"] --> B["Playwright config (exists)"]
    B --> C["phone, desktop projects (exists) - host Chromium"]
    B --> D["2. screens-browser, tests/screens/browser.setup.ts (new) - Docker run-server (door 2)"]
    D --> E["1. screens-phone, screens-desktop - tests/screens/*.spec.ts (door 1)"]
    E --> H["3. tests/screens/hoje.spec.ts (new)"]
    H --> I["tests/e2e/support.ts (exists)"]
    I --> F["e2e server + Postgres + mock issuer (exists)"]
    H --> G["4. out: pass, or expected/actual/diff in test-results"]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | none |
| stored data | nothing to migrate; the e2e database is seeded per test as today |
| readers | CI's e2e job runs two more projects and uploads `test-results/` on failure; `docs/conventions/tests-and-ci.md` and `.specs/STATE.md` `## Testing` gain the screenshot level |
| shared code | `playwright.config.ts` gains three projects, `snapshotPathTemplate`, `updateSnapshots` (`none` in CI, `missing` locally) and the `toHaveScreenshot` defaults - callers: `pnpm e2e`, CI Gate 8, `scripts/worktree.mts` port settings (read only, unchanged). `tests/e2e/support.ts` is imported, not changed |

Data: none - only the per-test e2e database, as today.

States: none - nothing moves through states.

## Surface

None - nothing consumed outside. New package scripts: `pnpm screens` (runs only the two screenshot projects) and `pnpm screens:update` (rewrites their baselines in the Docker browser).

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Where screenshot tests and their baselines live, and their names - every later screen copies it | `tests/screens/<screen>.spec.ts`; `snapshotPathTemplate: '{testDir}/screens/__screens__/{arg}-{projectName}{ext}'`, so `tests/screens/__screens__/hoje-screens-phone.png` and `hoje-aria-screens-phone.yml`; no platform suffix; the folder is in `.prettierignore` | Playwright's default `{testFilePath}-snapshots/{arg}-{projectName}-{platform}{ext}`: the platform suffix is always `linux` here and only adds noise; screenshots inside the existing `phone`/`desktop` projects: their sizes (Pixel 7, 1280×720) are not the design's 390×844 and 1440×900 |
| 2. The browser that takes every picture is the official Playwright Docker image at the installed `@playwright/test` version, locally and in CI | `mcr.microsoft.com/playwright:v${version}-noble`, `run-server` on the host network, `connectOptions.wsEndpoint` | Host Chromium: pictures depend on the machine (doc above), so a baseline taken on a laptop may fail on GitHub's runner; baselines generated by a CI job that commits them: no local check, and a bot commit per redesign; a hosted service (Argos, Chromatic, Percy): a paid third party for one developer, against the budget tenet |

- Pictures at device scale 2, the scale of the design exports, so a baseline can be laid beside its drawing. Reversible: regenerate.
- Nothing else in this change is hard to reverse.

## Criteria

### S1: Hoje fails CI when it moves 2 px (P1)

The Hoje screen at phone and desktop size is pictured in the Docker browser, the pictures are committed, and CI fails with a diff when either moves.

**Acceptance Criteria**

1. WHEN `pnpm e2e` or `pnpm screens` runs on a machine with Docker THEN the system SHALL run the `screens-phone` (390×844, scale 2) and `screens-desktop` (1440×900, scale 2) projects with a browser from `mcr.microsoft.com/playwright:v<installed @playwright/test version>-noble`, starting the container itself when none of that exact tag is running and reusing it when one is; a container of any other Playwright version, even a patch apart, SHALL never serve the run
2. The image tag SHALL be the version in `node_modules/@playwright/test/package.json`, so upgrading Playwright changes the browser and the baselines together
   - installed 1.65.1 → `v1.65.1-noble`; a `^1.66.0` range in `package.json` with 1.65.1 installed → still `v1.65.1-noble`
3. WHEN `tests/screens/hoje.spec.ts` runs THEN the system SHALL picture `/` for a signed-in dentist with the clock pinned and the same invented appointments every run - one under way ("Agora"), one later today ("Próxima"), one ended ("Mais cedo") - compared with the committed baseline `hoje` of each project, under `tests/screens/__screens__/`
4. The committed phone baseline SHALL be 780×1688 pixels and the desktop one 2880×1800, the size of the design exports
5. WHEN Gate 8 runs on the pull request THEN its e2e job SHALL pull and start the same `mcr.microsoft.com/playwright:v<installed version>-noble` image through the same global setup, and both screenshot tests SHALL pass on GitHub's runner against the baselines taken locally
6. IF the Hoje screen differs from its baseline by any pixel beyond Playwright's per-pixel `threshold` 0.2 THEN the test SHALL fail (`maxDiffPixels: 0`)
   - a commit that changes `.now-card` `gap` from 6 px to 8 px in `agenda.css` (both layouts use it; `desktop.css:16` overrides only its padding) → both tests fail in CI; reverting it → both pass. The failing run is linked in the ADR
7. IF a baseline is missing or differs while `CI` is set THEN the system SHALL fail and SHALL NOT write a baseline (`updateSnapshots: 'none'`)
8. WHEN the e2e job fails in CI THEN it SHALL upload `test-results/` as an artifact holding the expected, actual and diff images of `hoje` for each failed project
9. WHEN `pnpm screens --repeat-each=5` runs locally THEN all 10 runs SHALL pass
10. IF Docker is not running or the image cannot be pulled THEN `pnpm e2e` and `pnpm screens` SHALL fail before any test with a message that names Docker, never skip the screenshot projects
11. The Hoje test SHALL seed only names and phones invented in the test file (D4)
12. WHEN `pnpm screens:update` runs THEN the system SHALL rewrite the baselines in the Docker browser, and the pull request SHALL show the changed PNG
13. WHEN the Hoje test compares its aria snapshot THEN the system SHALL pass on two runs whose seeded appointments get different ids, so no generated id or other per-run value is compared
14. WHEN the spike's pull request is green THEN Gate 8 SHALL be rerun three times on GitHub's runners with no change, all green, and the ADR SHALL list the four run links
15. WHEN two worktrees start the screenshot projects at the same moment THEN both SHALL run against one container of their version, and neither SHALL fail for a name or port already taken

### S2: The approach is recorded and the rest is ticketed (P1)

The next screens can be covered without re-deciding anything.

**Acceptance Criteria**

16. The system SHALL record the approach in `docs/adr/0024-screenshot-tests-in-the-playwright-docker-browser.md` with the alternatives rejected in door 2 and door 1, the aria-snapshot answer (Q2), the measured cost - bytes of the two PNGs, the seconds Gate 8 spends pulling the image (about 1.0 GB compressed for amd64, measured with `docker manifest inspect -v` on 2026-12-17) and the seconds the two projects add - and the link to the failing 2 px run
17. `docs/conventions/tests-and-ci.md` SHALL list screenshot tests as a level (runner, what they touch, where they live, `pnpm screens:update`), Gate 8 SHALL name them, and `.specs/STATE.md` `## Testing` SHALL gain their row
18. WHEN S1 is merged THEN a `FRY` ticket SHALL exist that covers the other screens of `docs/design/README.md`'s index changes how the spec-lean review closes so the reviewer commits the baselines (Q4), and chooses, from criterion 16's numbers, how CI avoids pulling the image on every run: only on pull requests that can change a screen, or a Chromium-only image of our own

## Out of scope

| Excluded | Why |
| --- | --- |
| Screens other than Hoje | The ticket asks for one screen; the follow-up ticket (18) covers the rest |
| Comparing the app with the Claude Design PNGs | The drawing is not the app (sample data, browser rendering); the baseline is the app as approved, which the follow-up's reviewer will commit |
| Changing the spec-lean review skill | The follow-up ticket's work |
| Firefox and WebKit pictures | The e2e suite is Chromium only (D10) |
| Cutting the image pull in CI (scope script, own Chromium-only image, cache) | Decided in the follow-up from the pull time this spike measures (Q5) |
| Running the existing `phone`/`desktop` e2e projects in the Docker browser | They assert behaviour, not pixels; moving them costs CI time for nothing |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Where baselines come from (Q1) | Taken locally with `pnpm screens:update` in the pinned Docker browser, committed by whoever changes the screen | Same pixels on any Linux host and in CI; the PR shows the PNG change | y |
| Aria snapshot beside the picture (Q2) | Yes, one `toMatchAriaSnapshot` per screen | Says in words which text or control changed, which an agent acts on faster than a diff image; independent of rendering | y |
| Which screen (Q3) | Hoje (`/`) with an Agora, a Próxima and an ended appointment | The ticket's own example: `.now-card` is restyled by `desktop.css` | y |
| The 2 px proof and reruns (Q4) | Pushed on this PR: one commit with the `.now-card` gap at 8 px, the failing run linked, then its revert; Gate 8 rerun three times | CI runs only on pull requests and `main`; a throwaway PR is noise | y |
| Follow-up ticket (Q4) | Opened in `FRY` at the end of the build, labelled `gardening` | Done when asks for it | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 where baselines come from: "Docker browser, local (Recommended)" - criteria 1, 2, 12 / door 2 / Assumptions
- Q2 aria snapshot beside the picture: "Yes, one per screen (Recommended)" - criteria 13, 16 / Assumptions
- Q3 which screen: "Hoje (Recommended)" - criteria 3, 6 / Assumptions
- On the Docker image: "About the Docker image, this Docker image will also be available on the CI." - criterion 5 / door 2
- Q5 the 1 GB image pull on every CI run: "Pull, measure, decide (Recommended)" - criteria 16, 18 / Out of scope
- Q4 what must never happen, and the 2 px push, reruns and follow-up ticket: "List is right, go ahead (Recommended)" - Must never rows 1-5; criteria 6, 14, 18 / Assumptions

## Differences from the source

None - no binding capture: the ticket is the source, and the pictures are of the running app.

## Sources

- [FRY-73](https://linear.app/obogoni/issue/FRY-73/spike-check-in-ci-that-each-approved-screen-still-looks-as-designed) - binding - the problem, the questions, Done when
- `docs/design/README.md` - binding - the phone 390 × 844 and desktop 1440 × 900 sizes
- [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots), [Docker](https://playwright.dev/docs/docker) - the behaviour relied on
