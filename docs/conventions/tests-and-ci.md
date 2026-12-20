# Tests and CI gates

Why: D2, D4, D10, [ADR 0002](../adr/0002-nestjs-for-the-api.md), [ADR 0019](../adr/0019-skip-heavy-ci-gates-on-docs-only-pull-requests.md), [ADR 0027](../adr/0027-ci-gates-in-shards-behind-summary-jobs.md).

## Levels

| Level | Runner | Touches | Lives in |
|---|---|---|---|
| Unit | Vitest | no I/O | `*.test.ts` next to the code |
| Integration | Vitest | real Postgres and the mock OIDC issuer in Docker, migrated from scratch; the Nest app via `Test.createTestingModule` and `supertest`; files one at a time (they share one database and compare whole tables) | `*.int.test.ts` next to the code |
| End to end | Playwright | the built app, real Postgres and the mock OIDC issuer | `tests/e2e/` |
| Screenshot | Playwright, with the browser in Docker | the built app, as end to end; pictures and an aria tree compared with committed baselines | `tests/screens/`, baselines in `tests/screens/__screens__/` |

- Vitest compiles with `unplugin-swc` (esbuild drops the decorator metadata Nest needs), following Nest's SWC recipe.
- Never mock the database. Override only providers outside our control, such as Google.
- **Isolation (D2).** Tests run as `fairy_app` with two tenants. For every tenant-owned table, tenant A cannot read, update, delete or reference tenant B's rows, with or without a `where tenant_id`. Each new table extends this.
- **Widths (D10).** Every e2e test runs in two Playwright projects: `devices['Pixel 7']` and `Desktop Chrome`.
- **Screenshots ([ADR 0024](../adr/0024-screenshot-tests-in-the-playwright-docker-browser.md)).** Taken only by the Chromium in `mcr.microsoft.com/playwright:v<installed @playwright/test>-noble`, at the sizes the screens are drawn at (390 × 844 and 1440 × 900, scale 2), with the clock and the data fixed. Any differing pixel fails (`maxDiffPixels: 0`). The `screens-browser` setup project starts the container `fairy-screens-<version>` and leaves it running; without Docker the run fails. `pnpm screens` runs only these; after a deliberate change to a screen, `pnpm screens:update` rewrites its baselines and the pull request shows the new PNG. CI never writes a baseline, and uploads `test-results/` (expected, actual and diff images) when Gate 8 fails. Generated ids are masked in the aria snapshot.
- **Locators ([AD-050](../../.specs/STATE.md)).** An e2e test finds an element by role, label or text, as a person perceives it: `getByRole`, `getByLabel`, `getByText`. A decorative element with none of them (`aria-hidden`, no text) carries a `data-testid` named after it (`workplace-dot`, `assistant-mark`). Never a class, an element type (`locator('span')`) or a position in the markup: a test checks what the screen shows, not how it is built.
- **Test data (D4).** Fake and generated. No real patient name or phone in fixtures, seeds or snapshots.

## CI gates

`main` is protected: no direct pushes, and every pull request must pass all of these before merge:

1. `pnpm install --frozen-lockfile`
2. Prettier check, ESLint and Stylelint
3. `tsc --noEmit`
4. No file under `db/migrations/` that exists on `main` is modified or deleted
5. Unit and integration tests, with Postgres as a service container
6. `pnpm db:migrate`, `pnpm db:pull`, then `git diff --exit-code src/server/db/generated`
7. Client and server build
8. Playwright against the build, at both widths, and the screenshot tests

Gates 5 and 8 run in shards ([ADR 0027](../adr/0027-ci-gates-in-shards-behind-summary-jobs.md)). The integration files split over 2 `test-shard` runners and the Playwright files over 4 `e2e-shard` runners, each with its own Postgres and mock issuer. The unit tests and gate 6 run once, in the first test shard, and every e2e shard starts only after every test shard and the build pass. The required names `Unit and integration tests, schema in sync` and `End to end, phone and desktop` belong to summary jobs, which pass only when every shard did (`scripts/ci-shards-passed.sh`). A shard's `--shard` argument comes from `strategy.job-index` and `strategy.job-total`, never a literal, so changing a matrix's size is the whole change. A failed e2e shard uploads its `test-results/` as `test-results-shard-<n>`.

The assistant eval runs beside them. When a pull request changes `src/server/features/assistant/`, `src/shared/assistant.ts`, `src/shared/appointment.ts`, `src/shared/local-date.ts` or `scripts/eval-assistant.mts`, the `Assistant eval` job runs `pnpm eval:assistant` in the `staging` environment with its key: 54 invented cases against the real model (40 bookings, and 14 moves and cancels against fixed appointments), which must pass at 90% with no date question answered by a proposal. `scripts/assistant-eval-scope.sh` decides it; any other pull request passes the job without calling Anthropic. The eval spends tokens, so it is not run on pushes to `main`.

## Docs-only pull requests

A pull request is docs-only when every file it changes is a `*.md` file anywhere, or is under `docs/`, `.design/` or `.specs/` ([ADR 0019](../adr/0019-skip-heavy-ci-gates-on-docs-only-pull-requests.md)). `scripts/ci-scope.sh` decides it. A docs-only pull request runs gates 1 to 4 and the unit tests, which read docs, and skips the integration tests, gate 6, gate 7 and gate 8. The skipped jobs report as skipped, which the required checks accept.

Any other pull request, docs included or not, and every push to `main`, runs all eight gates. Integration and end-to-end tests never read a docs-only path; a test that needs a doc is a unit test under `tests/repo/`. A new folder of docs is not docs-only until it is added to the script and here.
