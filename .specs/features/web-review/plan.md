# Web client review fixes (#50)

**Approved**: 2026-12-05 - user: "actually deal with this in this ticket. We open a PR already, fixing everything we find."

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

Issue #50 reviewed `src/client` as a whole (37 files, about 5,000 lines, written by four slices in under a week) with `react-best-practices` and `coupling-analysis`. The review drafted seven findings (D1 to D7); the user chose to fix them all in this ticket instead of opening seven tickets. Evidence, with files and lines, is in the review comment on #50.

- **D1** The four client slices import each other in cycles: agenda and appointment 17 times both ways, tenant into agenda and appointment, workplace into appointment. Pieces several slices use (sheets, `LoadState`, formatting, paths, query keys) live inside one slice.
- **D2** On the desktop the booking and edit forms render the whole agenda as their backdrop, so every keystroke re-renders it. The agenda also rebuilds its workplaces map on every render, and `nowIn` and `todayIn` build a new `Intl.DateTimeFormat` on each call.
- **D3** Loading and failure screens are built in eight places, one an exact copy of `LoadState`; the forms leave the session read out of their failure check.
- **D4** Twelve `useQuery` calls repeat key and fetcher by hand, and the same key is read with different options (the agenda's refresh rule on some screens, the defaults on others).
- **D5** Two identical 25-line save functions, five copies of the double-tap guard, workplace creation written twice, draft storage read twice.
- **D6** Ligar and WhatsApp links are built three times, the place dot and name six ways (the sheets with their own dot), the week arrows twice, and Ajustes inlines the chevron `ChevronMark` draws.
- **D7** The client bundle is one 513.8 kB chunk (155.4 kB gzip), over Vite's 500 kB warning; zod is 83 kB of it, through `src/shared/`.

When this ships the dentist sees the same screens. The client loads about 60 kB less JavaScript, typing in the desktop forms no longer redraws the agenda, and the next slices (#41 to #45) start from slices that lint keeps apart.

## Shape

Reuses the existing screens, routes, CSS classes, API and every e2e test unchanged; nothing on screen changes.

1. `client/common/` (exists) gains what more than one slice uses: `session.ts`, `settings.ts`, `workplaces.ts`, `appointments.ts` (keys, `queryOptions` factories, `storeChanged`, the change call and its outcome mapping), `paths.ts`, `format.ts`, `sheets.tsx` with `PlaceDot`, `reads.tsx` (`stateOf`, `retryAll`, `LoadState`), `use-is-desktop.ts`, `tab-storage.ts`, `single-flight.ts`.
2. ESLint `no-restricted-imports` (new rule, door 1): a file in `client/features/<a>/` may not import `../<b>/`; a file in `client/common/` may not import `features/`.
3. `main.tsx` (exists) composes the slices: the agenda's `AgendaBehind` layout route draws the agenda behind `/agendar` and `/consulta/:id/editar` (D2), and the agenda's `CancelledToastScope` layout route drops the cancel message on leaving a screen.
4. Ajustes moves from `tenant/` to `workplace/`; `use-status-change.ts` moves from `appointment/` to `agenda/`, its only user.
5. `src/shared/` schemas import `zod/mini` (door 2); the server's `ZodValidationPipe` takes a `zod/mini` schema.

```mermaid
flowchart LR
    main["main.tsx (routes)"] --> agenda & appointment & tenant & workplace
    agenda --> common
    appointment --> common
    tenant --> common
    workplace --> common
    common --> shared["src/shared (zod/mini)"]
    server["src/server"] --> shared
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | nothing - no product term changes |
| stored data | nothing in the database; the tab's `sessionStorage` keys (`fairy.booking-draft`, `fairy.edit-draft`, `fairy.last-workplace`) keep their names and shapes |
| readers | every client file's imports; the server's validation pipe; `docs/conventions/layout-and-style.md` and `framework.md` gain the import rule and where query options live |

Data: none - nothing the app stores changes shape.

## Surface

None - no route, request or response changes. `400 validation_error` keeps its `path` and `code` for every request (C26).

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. No client slice imports another | ESLint `no-restricted-imports` with `regex: '^\\.\\./(?!\\.\\.)'` on `src/client/features/**` and `regex: 'features/'` on `src/client/common/**`, written in `layout-and-style.md` | Merging agenda and appointment into one slice: fewer moves, but the slice keeps growing with every assistant slice. A documented rule without lint: nothing enforces it |
| 2. `src/shared/` uses `zod/mini` | every shared schema imports `* as z from 'zod/mini'`; server-only code keeps `zod` | Splitting routes with `lazy()`: the app code is 70 kB, so it saves little; raising the warning limit hides growth |

- Nothing else in this change is hard to reverse

## Criteria

### S1: Slices kept apart (P1)

1. WHEN a file in `src/client/features/<a>/` imports from `../<b>/` THEN `pnpm lint` SHALL fail with `no-restricted-imports`; `../../common/` and `./` imports SHALL pass
2. WHEN a file in `src/client/common/` imports from `features/` THEN `pnpm lint` SHALL fail
3. The client SHALL pass `pnpm lint` with the rule on, and `layout-and-style.md` SHALL state it

### S2: Renders (P1)

4. WHILE Nova consulta or Editar consulta is open on the desktop the agenda SHALL show behind the dialog, inert and hidden from assistive technology, drawn by a layout route the form's state does not reach
5. `nowIn` and `todayIn` SHALL build one `Intl.DateTimeFormat` per time zone, however many times they are called

### S3: Waiting screens (P2)

6. Every loading or failed read SHALL be drawn by `LoadState` (common) or `AgendaWaiting` (agenda) - no other file renders `<Loader`, `<Failure` or "Não foi possível carregar"
7. The loader, the failure and Tentar de novo SHALL behave as today (existing e2e)

### S4: Queries (P2)

8. The settings, every-workplace, appointment-range and cancelled reads SHALL refetch on mount and on visibility and run offline (`'always'` three times) wherever they are used; the session and active-workplace reads SHALL keep the defaults
9. No file under `src/client/features/` SHALL write a `queryFn`; `framework.md` SHALL say where query options live

### S5: Plumbing (P2)

10. A failed save or change SHALL map to its outcome by one function: no `ApiError` → `not-confirmed`; `401` → `signed-out`; `409 overlap` → `overlap` with its collisions (none when the body does not parse); `5xx` → `not-confirmed`; any other `4xx` → `refused`
11. A call with a timeout SHALL reject with the abort, never an `ApiError`, when no answer comes in time
12. A second job started while one is running SHALL do nothing; after the first settles, resolved or rejected, the next one SHALL run
13. A stored value SHALL come back when it parses and passes its guard; unparsable or failing, it SHALL be removed and read as nothing; storage that throws SHALL read as nothing
14. Signing out SHALL remove every `fairy.` key of the tab's storage and leave the others
15. Workplace creation SHALL be written once, used by Primeiro uso and Ajustes

### S6: Shared rows (P3)

16. Ligar and WhatsApp SHALL be built by one component; the sheets SHALL draw the place with `PlaceDot`
17. The week arrows SHALL lead 7 days back and ahead from one function: Monday `2026-11-30` → `/semana?de=2026-11-23` and `/semana?de=2026-12-07`

### S7: Bundle (P2)

18. No file under `src/shared/` or `src/client/` SHALL import `zod`; the built client chunk SHALL be under 470,000 bytes and Vite SHALL print no chunk-size warning
19. Every request the API validates SHALL answer as today (existing integration tests)

## Out of scope

| Excluded | Why |
| --- | --- |
| Hoje's order on phone and desktop (D6, last bullet) | the two differ on purpose: only the phone folds "Mais cedo"; one list would need a branch per layout |
| An accessibility pass | #50's proposal left it out; it gets its own ticket if wanted |
| Route-level `lazy()` | measured: the app code is 70 kB of 514 kB |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Which option each draft takes | the proposal of each draft in the #50 review | the user asked to fix everything found, without choosing otherwise | y |
| The forms' settings and workplace reads | take the agenda's refresh rule | one set of options per key (D4); a dead connection then fails instead of showing older data, as on the agenda | y |

**Open questions:** none - all resolved or logged above.

## Sources

- #50 and its review comment - the seven findings with files and lines
- `docs/conventions/layout-and-style.md` - `common/` holds what more than one slice uses
- TanStack Query v5 `queryOptions`; zod 4 `zod/mini`
