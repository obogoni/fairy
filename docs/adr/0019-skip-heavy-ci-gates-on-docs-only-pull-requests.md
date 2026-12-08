# 0019. Skip the heavy CI gates on docs-only pull requests

- **Status:** Accepted
- **Date:** 2026-12-08
- **Decided by:** obogoni (project owner), in #48
- **Builds on:** [ADR 0010](0010-blue-green-deploys-pushed-from-ci.md), [ADR 0012](0012-public-repository.md)

## Context

Every pull request ran all eight CI gates, whatever it changed. PR #46, one design doc, waited about 6 minutes. PR #56, the assistant screens (35 `.png`, 34 `.dc.html` and 2 `.md` under `docs/design/` and `.design/`), waited about 5, 3 of them in end to end. A flaky end-to-end test (#47) failed #46 once for a change that could not have caused it. The repo is public, so the minutes are free: the cost is waiting and flakes.

Three things limit what can be skipped:

- The `protect-main` ruleset requires the four CI jobs by name. A workflow skipped by `paths-ignore` never reports them, and the pull request waits forever. A job skipped by its own `if` reports, and counts as passed.
- `tests/repo/` reads docs (`docs/adr/README.md`, `docs/conventions/*.md`, `.design/first-version.md`, `.specs/STATE.md`, skills' `SKILL.md`), so a docs change can break the unit tests.
- `deploy.yml` deploys after a green CI run on a push to `main` ([ADR 0010](0010-blue-green-deploys-pushed-from-ci.md)).

## Decision

A pull request is **docs-only** when every file it changes against its base is a `*.md` file anywhere, or is under `docs/`, `.design/` or `.specs/`. A rename counts its old path too. `.dockerignore` keeps those three folders out of the image, and no build, Vite, Nest or tsconfig input reads them.

`scripts/ci-scope.sh` decides it in the first job, on pull requests only. On a docs-only pull request, CI runs gates 1 to 4 and the unit tests, and skips the integration tests, the schema sync, the build and end to end; the test job starts no Postgres or mock issuer. Every other pull request, and every push to `main`, runs all eight gates, so a deploy still follows a full run.

Integration and end-to-end tests read no file under those paths, so a docs-only pull request cannot break a gate it skips. The one that did, the end-to-end comparison of the served icons with the design's, now compares them with `src/client/public/assets/app/`; a unit test already holds those to the design's files. A test in `tests/repo/ci-scope.test.ts` keeps it so.

## Alternatives considered

- **Markdown-only.** Skip only when every changed file ends in `.md`. Misses design pull requests like #56, which carry pictures and canvas files that nothing builds.
- **"No TypeScript changed."** `package.json`, the lockfile, `db/migrations/`, CSS, the web manifest, the `Dockerfile`, `.claude/` and the workflows all break gates without touching a `.ts` file.
- **Skip every gate on docs-only pull requests.** Fastest, but a doc edit that breaks `tests/repo/` would go unseen until the next code pull request.
- **A path-filter action from the Marketplace.** Same result, plus a third-party action with read access to the repo, for a dozen lines of shell.
- **Leave it.** Five to six minutes, free, and every pull request gated the same way.

## Consequences

- A docs-only pull request takes about 1.5 minutes instead of 5 to 6, and cannot be failed by a flaky end-to-end test.
- A new folder that holds only docs is not docs-only until it is added to `scripts/ci-scope.sh` and to [tests-and-ci.md](../conventions/tests-and-ci.md); until then it runs every gate, which is the safe side.
- A docs-only merge to `main` still runs every gate and deploys an unchanged image.
