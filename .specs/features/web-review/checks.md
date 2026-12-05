# Web client review fixes checks

Build: `pnpm format:check`; `pnpm lint`; `pnpm typecheck`; `pnpm build`
Run unit: `pnpm vitest run --project unit --reporter=verbose`
Run int: `docker compose up -d --wait db oidc && pnpm vitest run --project integration --reporter=verbose`
Run e2e: `docker compose up -d --wait db oidc && pnpm build && pnpm exec playwright test --reporter=list`
Plan: `.specs/features/web-review/plan.md`

32 checks in 7 slices · 2 one-way doors · 0 open, of which 0 block

Proofs run with Node 26 on `PATH` and Docker available. Nothing on screen changes, so no check takes a picture: the existing e2e suite, at both widths, is the proof that every screen behaves as before, and the checks below name the tests that cover the code each finding moved.

## Checks

### S1 - Slices kept apart

**C1** - ESLint refuses `../appointment/api.js` imported from `src/client/features/agenda/` with `no-restricted-imports`, and passes `../../common/api.js` and `./rules.js` from the same file (AC 1)
Proof: run unit | ✓ tests/repo/client-layout.test.ts > lint refuses a slice importing another slice and allows common and its own files

**C2** - ESLint refuses `../features/agenda/rules.js` imported from `src/client/common/` (AC 2)
Proof: run unit | ✓ tests/repo/client-layout.test.ts > lint refuses common importing a slice

**C3** - The whole repo passes lint with the rule on, so no slice imports another (AC 3)
Proof: `pnpm lint`

**C4** - `layout-and-style.md` states that a slice imports no other slice and that lint enforces it (AC 3)
Proof: run unit | ✓ tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options live

### S2 - Renders

**C5** - On the desktop the booking dialog sits over the agenda page, which is inert and hidden from assistive technology (AC 4)
Proof: run e2e | ✓ [desktop] › appointment.spec.ts › the booking dialog sits over the agenda page

**C6** - On the desktop the edit form shows over the agenda, and closing it returns to the appointment (AC 4)
Proof: run e2e | ✓ [desktop] › changes-editar.spec.ts › Mover and Corrigir open the form filled with the stored values
Proof: run e2e | ✓ [desktop] › changes-editar.spec.ts › the close button returns to the appointment and sends nothing

**C7** - Calling `nowIn` and `todayIn` three times each for `America/Sao_Paulo` and once for `America/Manaus` builds at most one `Intl.DateTimeFormat` per function and zone (AC 5)
Proof: run unit | ✓ nowIn and todayIn build one formatter per time zone

### S3 - Waiting screens

**C8** - No `.tsx` file but `common/reads.tsx` and `agenda/parts.tsx` renders `<Loader`, `<Failure` or "Não foi possível carregar" (AC 6)
Proof: `! grep -rnE "<Loader|<Failure|Não foi possível carregar" src/client --include=*.tsx | grep -v -e "^src/client/common/reads.tsx:" -e "^src/client/features/agenda/parts.tsx:"`

**C9** - The agenda's loader, failure and Tentar de novo behave as before, on both widths (AC 7)
Proof: run e2e | ✓ [phone] › agenda-reads.spec.ts › a failed read shows the failure and nothing of the agenda
Proof: run e2e | ✓ [desktop] › agenda-reads.spec.ts › on the desktop a failed week read fails the whole page
Proof: run e2e | ✓ [phone] › agenda-reads.spec.ts › Tentar de novo shows the loader, reads again and shows the agenda
Proof: run e2e | ✓ [phone] › changes-cancelar.spec.ts › Cancelados loads with the tooth and fails without saying the day is empty

**C10** - Ajustes still says when it is loading and when it could not load (AC 7)
Proof: run e2e | ✓ [phone] › workplace.spec.ts › Ajustes says when it is loading and when it could not load

### S4 - Queries

**C11** - `settingsQuery()`, `allWorkplacesQuery()`, `appointmentsQuery(from, to)` and `cancelledQuery(day)` set `refetchOnMount`, `refetchOnWindowFocus` and `networkMode` to `'always'`; `sessionQuery()` and `workplacesQuery()` set none of the three; each factory's key is the key the cache updates use (AC 8)
Proof: run unit | ✓ the agenda's reads refetch on mount, on visibility and offline, and session and active workplaces keep the defaults

**C12** - No file under `src/client/features/` writes a `queryFn` (AC 9)
Proof: `! grep -rn "queryFn" src/client/features`

**C13** - `framework.md` says each resource's `queryOptions` factory lives in `client/common/` and screens never write a `queryFn` (AC 9)
Proof: run unit | ✓ tests/repo/client-layout.test.ts > the conventions state the slice rule and where query options live

### S5 - Plumbing

**C14** - `outcomeOf` maps a `TypeError` to `not-confirmed`, `401` to `signed-out`, `409 overlap` with two collisions to `overlap` with both, `409 overlap` with an unparsable body to `overlap` with none, `500` and `503` to `not-confirmed`, and `404`, `409 not_scheduled` and `400` to `refused` (AC 10)
Proof: run unit | ✓ outcomeOf maps each failure of a save to its outcome

**C15** - A call with a 15-second timeout whose fetch never answers rejects with the abort, not an `ApiError`, at 15 seconds and not before (AC 11)
Proof: run unit | ✓ a call with a timeout rejects with the abort when no answer comes

**C16** - `singleFlight`: a second job while the first is pending never runs; after the first resolves the next runs; after one rejects the next runs too (AC 12)
Proof: run unit | ✓ singleFlight runs one job at a time and the next after it settles

**C17** - `readStored` returns a stored value that parses and passes its guard; an unparsable value and one failing the guard are removed and read as `undefined`; storage that throws reads as `undefined` (AC 13)
Proof: run unit | ✓ readStored returns a valid value and removes an unparsable or failing one

**C18** - `forgetTab` removes `fairy.booking-draft`, `fairy.edit-draft` and `fairy.last-workplace` and keeps `other.key` (AC 14)
Proof: run unit | ✓ forgetTab removes every fairy key and keeps the others

**C19** - No screen calls `createWorkplace` itself: it is called only from the workplace slice's `.ts` files (AC 15)
Proof: `! grep -rn "createWorkplace" src/client --include=*.tsx`

**C20** - Primeiro uso and Ajustes still add workplaces, refuse a taken name, and send once on a double tap (AC 15)
Proof: run e2e | ✓ [phone] › workplace.spec.ts › Continuar saves the first workplace and opens the week
Proof: run e2e | ✓ [phone] › workplace.spec.ts › a resent first workplace answered 409 still opens the week
Proof: run e2e | ✓ [phone] › workplace.spec.ts › a double tap on Continuar sends once
Proof: run e2e | ✓ [phone] › workplace.spec.ts › Adicionar with a taken name says so
Proof: run e2e | ✓ [phone] › sessions.spec.ts › Sair de todos os aparelhos signs out every device

### S6 - Shared rows

**C21** - `href={links.tel}` is written once in the client, and the sheets draw no `dot--small` of their own (AC 16)
Proof: `test "$(grep -rho 'href={links.tel}' src/client | wc -l)" -eq 1 && ! grep -n "dot--small" src/client/common/sheets.tsx`

**C22** - Hoje's rows, its card and the appointment screen still offer Ligar and WhatsApp, and an overlap sheet still names the place (AC 16)
Proof: run e2e | ✓ [phone] › agenda-hoje.spec.ts › Hoje shows the card in progress, Depois and Mais cedo
Proof: run e2e | ✓ [phone] › agenda-consulta.spec.ts › the appointment screen shows the place, the patient, the time and the phone
Proof: run e2e | ✓ [phone] › appointment.spec.ts › an overlap shows every collision and saves nothing

**C23** - `weekSteps('2026-11-30')` leads to `/semana?de=2026-11-23` and `/semana?de=2026-12-07`, and both widths' arrows use it (AC 17)
Proof: run unit | ✓ weekSteps leads seven days back and ahead
Proof: run e2e | ✓ [phone] › agenda-semana.spec.ts › the week arrows move seven days and de opens its week
Proof: run e2e | ✓ [desktop] › agenda-desktop.spec.ts › the switch keeps Semana selected and Hoje returns to this week

### S7 - Bundle

**C24** - No file under `src/shared/` or `src/client/` imports `zod` (AC 18)
Proof: `! grep -rnE "from 'zod'" src/shared src/client`

**C25** - The built client chunk is under 470,000 bytes and Vite prints no chunk-size warning (AC 18)
Proof: `out=$(pnpm exec vite build --config vite.config.mts 2>&1) && ! printf '%s' "$out" | grep -q 'larger than 500 kB' && test "$(cat dist/client/assets/index-*.js | wc -c)" -lt 470000`

**C26** - The API answers invalid bodies and queries with the same `validation_error` paths and codes (AC 19)
Proof: run int | ✓ errors: validation errors list paths and codes without values
Proof: run int | ✓ POST /appointments refuses invalid bodies and stores nothing
Proof: run int | ✓ PATCH /appointments/:id refuses invalid bodies and writes nothing
Proof: run int | ✓ PATCH /settings rejects values outside the offered ones and changes nothing
Proof: run int | ✓ POST /workplaces refuses a name of invisible characters only

**C27** - The shared schemas' own rules hold (phone, names, day, range) (AC 19)
Proof: `pnpm vitest run --project unit src/shared`

### Added from the Verifier's findings

**C28** - A call whose headers arrive at once but whose body never ends rejects with the abort, not an `ApiError`, at 15 seconds and not before (AC 11)
Proof: run unit | ✓ a call whose body stalls after the headers rejects with the abort at the timeout

**C29** - On the desktop, an edit form whose day read answers 503 shows "Tentar de novo" in the viewport with no agenda behind it; once it loads, the agenda behind is inert and `aria-hidden="true"` (AC 4, AC 7)
Proof: run e2e | ✓ [desktop] › changes-editar.spec.ts › on the desktop a form that cannot load shows Tentar de novo in view, with no agenda behind

**C30** - ESLint refuses `../../features/appointment/api.js` and `../../../client/features/agenda/rules.js` imported from `src/client/features/agenda/` (AC 1)
Proof: run unit | ✓ tests/repo/client-layout.test.ts > lint refuses a slice reaching another slice through features/

### Added from the Judge's review of #51

**C31** - A job that rejects passes its rejection to the caller of `singleFlight`, and the next job still runs (AC 12)
Proof: run unit | ✓ singleFlight passes a job's rejection to its caller

**C32** - ADR 0017 records the slice rule and `zod/mini` with their alternatives, is in the ADR index, and `layout-and-style.md` links it (AGENTS.md, ADR rule)
Proof: run unit | ✓ tests/repo/client-layout.test.ts > ADR 0017 records the slice rule and zod/mini, indexed and linked from the conventions

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| findings of #50 (7) | D1 C1-C4 · D2 C5-C7 · D3 C8-C10 · D4 C11-C13 · D5 C14-C20 · D6 C21-C23 · D7 C24-C27 | - |
| import directions refused (3) | slice to slice C1 · slice through `features/` C30 · common to slice C2 | - |
| save outcomes (5) | `not-confirmed` C14 · `signed-out` C14 · `overlap` C14 · `refused` C14 · stored: existing e2e C20, C22 | - |
| reads with the refresh rule (4) | settings C11 · every workplace C11 · range C11 · cancelled C11 | - |
| reads with the defaults (2) | session C11 · active workplaces C11 | - |
| tab storage keys (3) | `fairy.booking-draft` C18 · `fairy.edit-draft` C18 · `fairy.last-workplace` C18 | - |
| forms over the agenda on the desktop (3) | Nova consulta C5 · Editar consulta C6 · a form that cannot load C29 | - |
| contact links (3 places) | card C22 · row C22 · appointment screen C22, one source C21 | - |

## Swept

- validation: C26, C27
- failure modes: C14, C15, C28, C9, C29
- idempotency: C16, C20
- authorization: existing - unchanged server guards; C20 sign-out
- concurrency: C16
- data lifecycle: C17, C18
- dependency failure: C15, C28
- state transitions: n/a - no status rule changes
- observability: n/a - no log or metric changes

## Handoff

- **Settled mid-build:** none
- **Dispatched:** Verifier at `58f4934` (no screens sub-agent: no criterion cites a capture)
- **Boundary:** C1-C27 closed at `58f4934`; `check_proofs.py` 47 pass, 0 fail
- **Abandoned:** `memo` around the backdrop agenda: redundant once it is a layout route, which re-renders only on a location change. `last-workplace` as JSON: e2e stores it as a raw id, so it stays raw text
- **Walked:** none - no screen changes; the e2e suite (209 passed, 51 skipped by width) drives every screen at both widths
