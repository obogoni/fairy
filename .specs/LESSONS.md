# LESSONS - auto-maintained by scripts/lessons.py

> Machine-owned. Do NOT hand-edit. Changes are overwritten on the next `lessons.py` write.
> Canonical state lives in `.specs/lessons.json`. Edit lessons only via the script.
> promote_threshold=2 distinct features · window_days=45 · quarantine_threshold=2

## Confirmed (load these at Plan/Checks)

Corroborated across multiple features. Safe to apply as guidance.

_none_

## Candidates (under observation - do NOT load as guidance yet)

Seen once or not yet corroborated. Tracked, not trusted.

### L-001 - Check role creation for every SQL spelling: CREATE ROLE, CREATE USER (login by default), CREATE GROUP, and ALTER ROLE/USER ... LOGIN.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `migrations` · harmful: 0
- features: hello-world-skeleton
- evidence: C35 tests/repo/migrations-roles.test.ts (migrations)
- last seen: 2026-11-24T21:08:48Z

### L-002 - Name the test in every run proof line; a file path alone matches any passing test in that file.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: hello-world-skeleton
- evidence: C4 proof line in checks.md (e2e)
- last seen: 2026-11-24T21:08:48Z

### L-003 - Log a header value only after validating its format, and use every header the logger reads as a canary carrier.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `logging` · harmful: 0
- features: hello-world-skeleton
- evidence: src/server/logging/request-line.ts ip field (logging)
- last seen: 2026-11-24T21:08:48Z

### L-004 - Prove a per-request logging rule on every serving path: API routes, static files served before the framework, and the SPA fallback.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `logging` · harmful: 0
- features: hello-world-skeleton
- evidence: C21 src/server/logging/logging.int.test.ts (logging)
- last seen: 2026-11-24T21:08:48Z

### L-005 - Guard files that must never change with git diff --diff-filter=a (everything but additions), not a list of change types.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ci` · harmful: 0
- features: hello-world-skeleton
- evidence: scripts/check-migrations-untouched.sh diff-filter (ci)
- last seen: 2026-11-24T21:08:48Z

### L-006 - Set search_path with pg_temp last on every security definer function, and revoke TEMP from app roles, so a temporary table cannot shadow a real one.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `migrations` · harmful: 0
- features: tenant
- evidence: db/migrations/0002_tenant_sign_in.sql (Verifier finding 1) (migrations)
- last seen: 2026-12-01T22:20:24Z

### L-007 - Prove a race by holding one transaction open at the database while the second call runs, not by firing HTTP requests in parallel.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `concurrency` · harmful: 0
- features: tenant
- evidence: C6 sign-in.int.test.ts (Verifier finding 2) (concurrency)
- last seen: 2026-12-01T22:20:24Z

### L-008 - Give every failure case a criterion names its own example in the test, even when the library already rejects it.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `auth` · harmful: 0
- features: tenant
- evidence: C10 sign-in.int.test.ts (Verifier finding 3) (auth)
- last seen: 2026-12-01T22:20:24Z

### L-009 - Normalise user-typed names to Unicode NFC and strip format characters before comparing or storing them.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `validation` · harmful: 0
- features: workplace
- evidence: Verifier finding 1, workplace.int.test.ts C36 (validation)
- last seen: 2026-12-02T00:24:53Z

### L-010 - Pin the collation of a case-insensitive index and assert it in a schema test; the test database's locale can hide a missing one.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `migrations` · harmful: 0
- features: workplace
- evidence: Verifier finding 7, schema.int.test.ts C38 (migrations)
- last seen: 2026-12-02T00:24:53Z

### L-011 - Scope an error-message assertion to the field it belongs to, not the whole page.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: workplace
- evidence: Verifier finding 3, workplace.spec.ts C20 (e2e)
- last seen: 2026-12-02T00:24:53Z

### L-012 - Prove an API claim through the API, not by reading the table behind it.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `api` · harmful: 0
- features: workplace
- evidence: Verifier finding 4, workplace.int.test.ts C28 (api)
- last seen: 2026-12-02T00:24:53Z

### L-013 - Test a save failure both as an error response and as a request that never answers.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: workplace
- evidence: Verifier finding 6, workplace.spec.ts C15 (e2e)
- last seen: 2026-12-02T00:24:53Z

### L-014 - Treat a name made only of invisible characters as blank.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `validation` · harmful: 0
- features: workplace
- evidence: Verifier finding 2, workplace.int.test.ts C37 (validation)
- last seen: 2026-12-02T00:24:53Z

### L-015 - Name in each check every test its claim needs, including existing ones.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `checks` · harmful: 0
- features: workplace
- evidence: Verifier finding 5, checks.md C30 (checks)
- last seen: 2026-12-02T00:24:53Z

### L-016 - Pin the browser clock in any e2e test that asserts a dated label; a literal date turns red when the real calendar reaches it.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: appointment
- evidence: C3/C6/C11 tests/e2e/appointment.spec.ts (Verifier finding 1) (e2e)
- last seen: 2026-12-02T03:19:42Z

### L-017 - Strip or refuse control characters such as NUL in typed text before it reaches Postgres, which refuses NUL with a 500.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `validation` · harmful: 0
- features: appointment
- evidence: src/shared/text.ts normaliseTypedName (Verifier finding 2) (validation)
- last seen: 2026-12-02T03:19:43Z

### L-018 - Scope a loading-state assertion to the region that loads; a page-wide role query matches any other loader with the same text.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: appointment
- evidence: C4 tests/e2e/appointment.spec.ts loader (Verifier finding 3) (e2e)
- last seen: 2026-12-02T03:19:43Z

### L-019 - Prove a time-zone rule at an instant where the zone's date differs from the browser's UTC date.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: appointment
- evidence: C1 tests/e2e/appointment.spec.ts (Verifier finding 4) (e2e)
- last seen: 2026-12-02T03:19:43Z

### L-020 - Prove a tie-break order with rows whose insertion and id order are the reverse of the expected order.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `ordering` · harmful: 0
- features: appointment
- evidence: C35 appointment.int.test.ts tie-break (Verifier finding 5) (ordering)
- last seen: 2026-12-02T03:19:43Z

### L-021 - Exercise every control a rule names, not the first one; a double-tap rule over three buttons needs three gestures.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: appointment
- evidence: C16 tests/e2e/appointment.spec.ts double tap (Verifier finding 6) (e2e)
- last seen: 2026-12-02T03:19:43Z

### L-022 - Validate on the client with the same normaliser the server uses, so a value the server reads as blank gets the field's own message.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `validation` · harmful: 0
- features: appointment
- evidence: booking-page.tsx blank-name check (Verifier finding 7) (validation)
- last seen: 2026-12-02T03:19:43Z

### L-023 - Name a proof for every clause of a check's claim; a clause proven elsewhere but not listed goes unchecked.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `schema` · harmful: 0
- features: appointment
- evidence: C37 checks.md proofs (Verifier finding 8) (schema)
- last seen: 2026-12-02T03:19:43Z

### L-024 - While a request is in flight, disable every control that leaves its screen, not only the one that sent it.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ui-state` · harmful: 0
- features: appointment
- evidence: sheets.tsx back buttons while busy (Verifier finding 9) (ui-state)
- last seen: 2026-12-02T03:19:43Z

### L-025 - Run e2e in a browser time zone that is not the tenant's, or a date or time read from the device passes every test.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: agenda
- evidence: verification.md finding 1 (C1, C11, C15) (e2e)
- last seen: 2026-12-04T09:35:29Z

### L-026 - A time bound in a criterion is tested on both sides with a paused clock: just before it nothing happens, just after it does.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: agenda
- evidence: verification.md findings 2-3 (C15, C37) (e2e)
- last seen: 2026-12-04T09:35:29Z

### L-027 - Under a fixed clock 'when it was read' equals 'now': prove a stored time by moving the clock with no new read.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: agenda
- evidence: verification.md finding 4 (C11) (e2e)
- last seen: 2026-12-04T09:35:29Z

### L-028 - When a criterion says 'a view', open every view that has its own loading and failure branch, not only the first.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: agenda
- evidence: verification.md finding 5 (C35, C37) (e2e)
- last seen: 2026-12-04T09:35:29Z

### L-029 - Cite a capture in a criterion only when it draws a screen of the app; a device mock-up or a spec sheet is reference, proven by test.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `plan` · harmful: 0
- features: agenda
- evidence: validate_verification: captures 40 and 42 (plan)
- last seen: 2026-12-04T09:35:29Z

### L-030 - A test of a periodic re-read starts the clock off the tick and stays paused through the bound, so a longer interval fails it
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e-clock` · harmful: 0
- features: appointment-changes
- evidence: C28 changes-consulta.spec.ts (e2e-clock)
- last seen: 2026-12-04T22:39:49Z

### L-031 - Each timeout claim asserts the still-waiting state just before its bound, not only the state after it
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e-clock` · harmful: 0
- features: appointment-changes
- evidence: C26 changes-cancelar.spec.ts (e2e-clock)
- last seen: 2026-12-04T22:39:49Z

### L-032 - Every entry point that offers a confirm button exercises the confirm path, not only the cancel path
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: appointment-changes
- evidence: C19 changes-cancelar.spec.ts (e2e)
- last seen: 2026-12-04T22:39:49Z

### L-033 - A claim about order on several screens asserts the order on each screen it names
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: appointment-changes
- evidence: C20 agenda-desktop.spec.ts (e2e)
- last seen: 2026-12-04T22:39:49Z

### L-034 - A claim listing several screens asserts every property it names on each of them
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: appointment-changes
- evidence: C36 changes-arquivar.spec.ts (e2e)
- last seen: 2026-12-04T22:39:49Z

### L-035 - Every user-visible error line in a changed component has a criterion and a test
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `client` · harmful: 0
- features: appointment-changes
- evidence: C59 locais-section.tsx (client)
- last seen: 2026-12-04T22:39:53Z

### L-036 - A 'no code block' check must match both backtick and tilde fences at line start, not one fence string.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `tests/repo` · harmful: 0
- features: skills
- evidence: C6 tests/repo/skills.test.ts (tests/repo)
- last seen: 2026-12-05T13:29:52Z

### L-037 - A link check that says 'in the repo' must also assert the resolved path stays under the repo root, not only that it exists.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `tests/repo` · harmful: 0
- features: skills
- evidence: C7 tests/repo/skills.test.ts (tests/repo)
- last seen: 2026-12-05T13:29:52Z

### L-038 - When a criterion says 'ranked', assert the order or its stated basis, not only that the items exist.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `tests/repo` · harmful: 0
- features: skills
- evidence: C12 tests/repo/skills.test.ts (tests/repo)
- last seen: 2026-12-05T13:29:52Z

### L-039 - A number written in prose that the repo can compute (word counts, totals) gets a test that recomputes it, not a regex accepting any digits.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `tests/repo` · harmful: 0
- features: skills
- evidence: C15 docs/adr/0016 (tests/repo)
- last seen: 2026-12-05T13:29:52Z

### L-040 - When moving a fetch timeout into a helper, keep the timer running until the response body is read, and test a body that stalls after the headers.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `client-api` · harmful: 0
- features: web-review
- evidence: src/client/common/api.ts callWithin (Verifier finding 1) (client-api)
- last seen: 2026-12-05T14:38:10Z

### L-041 - When a layout route draws something beside its Outlet, check the child's loading and failure states still render in view at every width.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `client-routes` · harmful: 0
- features: web-review
- evidence: AgendaBehind (Verifier finding 2) (client-routes)
- last seen: 2026-12-05T14:38:10Z

### L-042 - An import-restriction lint rule needs a test for every spelling of the forbidden path, including longer relative routes back into the same folder.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `lint` · harmful: 0
- features: web-review
- evidence: eslint.config.mjs slice rule (Verifier finding 3) (lint)
- last seen: 2026-12-05T14:38:10Z

### L-043 - Assert every attribute a criterion names (inert and aria-hidden), not just the first one.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `e2e` · harmful: 0
- features: web-review
- evidence: C5 appointment.spec.ts (Verifier finding 4) (e2e)
- last seen: 2026-12-05T14:38:10Z

### L-044 - A command that removes several things checks every dependency (Postgres) before removing the first, so a failure leaves them together.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `scripts` · harmful: 0
- features: worktrees
- evidence: scripts/worktree.mts (scripts)
- last seen: 2026-12-05T20:48:19Z

### L-045 - Every rollback guard that protects user state (an existing branch) gets a proof that fails without the guard.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `scripts` · harmful: 0
- features: worktrees
- evidence: C16 (scripts)
- last seen: 2026-12-05T20:48:19Z

### L-046 - A proof that a ref lands on a commit uses a commit no other path would produce, never HEAD or main.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: worktrees
- evidence: C17 (tests)
- last seen: 2026-12-05T20:48:19Z

### L-047 - A doc check asserts the sentence that holds the claim, not a keyword another sentence also matches.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `docs` · harmful: 0
- features: worktrees
- evidence: C12 (docs)
- last seen: 2026-12-05T20:48:19Z

### L-048 - Env precedence treats an empty value as unset; ?? lets an empty shell var win.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `config` · harmful: 0
- features: worktrees
- evidence: scripts/worktree-env.ts (config)
- last seen: 2026-12-05T20:48:19Z

### L-049 - A pg.Client held open across long steps gets an 'error' listener; an idle connection Postgres drops otherwise kills the process.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `scripts` · harmful: 0
- features: worktrees
- evidence: scripts/worktree.mts (scripts)
- last seen: 2026-12-07T11:16:01Z

### L-050 - Before letting CI skip a gate for some paths, grep every test that gate runs for those paths: a skipped gate must read none of them.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ci` · harmful: 0
- features: ci-scope
- evidence: tests/e2e/install.spec.ts:47 (ci)
- last seen: 2026-12-08T01:23:41Z

### L-051 - A claim about the order of gates needs the order of steps inside each job asserted, not only the order between jobs.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `ci` · harmful: 0
- features: ci-scope
- evidence: C12 (ci)
- last seen: 2026-12-08T01:23:41Z

### L-052 - A guard that greps source for a path must also match the path built from pieces, such as join('docs', ...), not only the literal with a slash.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `tests` · harmful: 0
- features: ci-scope
- evidence: C15 (tests)
- last seen: 2026-12-08T01:23:41Z

### L-053 - Assert a live region announces the same message twice in a row, not only a change of message
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `client-a11y` · harmful: 0
- features: message-box
- evidence: verification.md finding 1; C41 (client-a11y)
- last seen: 2026-12-08T20:42:52Z

### L-054 - Prove a retry resends the failed request mid-conversation, not only the opening one
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `client` · harmful: 0
- features: message-box
- evidence: verification.md finding 2; C33 (client)
- last seen: 2026-12-08T20:42:53Z

### L-055 - Compare every capture of a control's states before fixing when its help text shows
- signal: `spec_deviation` · recurrence: 1 feature(s) · scope: `client-screens` · harmful: 0
- features: message-box
- evidence: verification.md finding 3; captures 21, 22 (client-screens)
- last seen: 2026-12-08T20:42:53Z

### L-056 - Check background regions across captures for contradictions before freezing a criterion
- signal: `spec_deviation` · recurrence: 1 feature(s) · scope: `client-screens` · harmful: 0
- features: message-box
- evidence: verification.md finding 4; captures 23, 27 (client-screens)
- last seen: 2026-12-08T20:42:53Z

### L-057 - When a new proposal kind reuses the booking checks, apply every rule that reads the dentist's own words (AD-028, AD-032) to it too, and test that the model's guess is dropped.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `assistant` · harmful: 0
- features: move-and-cancel
- evidence: MC-06, src/server/features/assistant/turn.ts fromTheirWords (assistant)
- last seen: 2026-12-15T19:21:38Z

### L-058 - A form that takes a hand-off must open the tab's draft as left when the draft came from the same proposal, as Nova consulta's startForm does; test Ver conversa then Abrir consulta after typing.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `client` · harmful: 0
- features: move-and-cancel
- evidence: MC-29, src/client/features/appointment/edit-page.tsx (client)
- last seen: 2026-12-15T19:21:38Z

## Quarantined (failed when applied - ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
