# Web client review fixes verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 58f4934
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `tests/repo/client-layout.test.ts` `lint refuses a slice importing another slice and allows common and its own files` | yes for the cases named, but the rule it proves leaves `../../features/<b>/` open (finding 1) |
| C2 | `tests/repo/client-layout.test.ts` `lint refuses common importing a slice` | yes |
| C3 | `pnpm lint` | yes |
| C4 | `tests/repo/client-layout.test.ts` `the conventions state the slice rule and where query options live` | yes |
| C5 | `[desktop] appointment.spec.ts` `the booking dialog sits over the agenda page` | partly - asserts `inert` and the agenda's text, not `aria-hidden`; "the form's state does not reach it" has no test (it holds by the route tree in `main.tsx`) |
| C6 | `[desktop] changes-editar.spec.ts` `Mover and Corrigir open the form filled with the stored values`; `the close button returns to the appointment and sends nothing` | yes |
| C7 | `src/client/features/agenda/rules.test.ts` `nowIn and todayIn build one formatter per time zone` | yes - spies `Intl.DateTimeFormat` after `resetModules` and asserts exactly 4 builds for 14 calls |
| C8 | `grep` for `<Loader`, `<Failure`, "Não foi possível carregar" outside `reads.tsx` and `parts.tsx` | yes |
| C9 | `agenda-reads.spec.ts` (phone and desktop), `changes-cancelar.spec.ts` `Cancelados loads with the tooth...` | yes |
| C10 | `[phone] workplace.spec.ts` `Ajustes says when it is loading and when it could not load` | yes |
| C11 | `src/client/common/queries.test.ts` `the agenda's reads refetch on mount, on visibility and offline, ...` | yes - all three options on four factories, absent on two, keys equal to the cache keys |
| C12 | `grep -rn "queryFn" src/client/features` | yes |
| C13 | `tests/repo/client-layout.test.ts` `the conventions state the slice rule and where query options live` | yes |
| C14 | `src/client/common/appointments.test.ts` `outcomeOf maps each failure of a save to its outcome` | yes - every branch named, with `toEqual` on the whole outcome |
| C15 | `src/client/common/api.test.ts` `a call with a timeout rejects with the abort when no answer comes` | yes for no headers; it does not cover a body that stalls after the headers, which no longer times out (finding 2) |
| C16 | `src/client/common/single-flight.test.ts` `singleFlight runs one job at a time and the next after it settles` | yes |
| C17 | `src/client/common/tab-storage.test.ts` `readStored returns a valid value and removes an unparsable or failing one` | yes |
| C18 | `src/client/common/tab-storage.test.ts` `forgetTab removes every fairy key and keeps the others` | yes |
| C19 | `grep -rn "createWorkplace" src/client --include=*.tsx` | yes |
| C20 | `[phone] workplace.spec.ts` four tests; `[phone] sessions.spec.ts` `Sair de todos os aparelhos signs out every device` | yes |
| C21 | `grep` count of `href={links.tel}` and no `dot--small` in `sheets.tsx` | yes |
| C22 | `agenda-hoje.spec.ts`, `agenda-consulta.spec.ts`, `appointment.spec.ts` `an overlap shows every collision and saves nothing` | yes |
| C23 | `src/client/features/agenda/rules.test.ts` `weekSteps leads seven days back and ahead`; `agenda-semana.spec.ts`; `agenda-desktop.spec.ts` | yes |
| C24 | `grep -rnE "from 'zod'" src/shared src/client` | yes |
| C25 | `vite build` output and chunk size under 470,000 bytes | yes |
| C26 | integration: `errors: validation errors list paths and codes...` and four route tests | yes - and a throwaway diff of every shared request schema, classic (5d4691c) against mini (HEAD), over 36 bodies gave identical `path:code` lists |
| C27 | `pnpm vitest run --project unit src/shared` | yes |
| C28 | `src/client/common/api.test.ts` `a call whose body stalls after the headers rejects with the abort at the timeout` | yes - headers resolve at once and `json()` rejects only on abort, so a timer cleared at the headers (the 58f4934 shape) leaves it pending at 15 s and the test fails; asserts pending at 14,999 ms and an `AbortError`, not an `ApiError`, at 15,000 |
| C29 | `[desktop] changes-editar.spec.ts` `on the desktop a form that cannot load shows Tentar de novo in view, with no agenda behind` | yes - `toBeInViewport()` on "Tentar de novo" and `.booking__backdrop` count 0 while the day read answers 503 (both fail if the backdrop is drawn before the form); after Tentar de novo, asserts `aria-hidden="true"` and `inert` on the backdrop |
| C30 | `tests/repo/client-layout.test.ts` `lint refuses a slice reaching another slice through features/` | yes - `../../features/appointment/api.js` passed lint at 58f4934 (verified then), so the first assertion fails without the new pattern on `features/` |
| C31 | `src/client/common/single-flight.test.ts` `singleFlight passes a job's rejection to its caller` (and the changed C16 test `singleFlight runs one job at a time and the next after it settles`) | yes - `rejects.toThrow('unexpected')` fails if the guard swallows the rejection (the 58f4934 `catch`); its second line only shows the call resolves, not that the job ran, but C16's test now asserts both the rejection and that the next job runs (`ran` ends with 'after a rejection') |
| C32 | `tests/repo/client-layout.test.ts` `ADR 0017 records the slice rule and zod/mini, indexed and linked from the conventions` | yes - fails if the ADR file, its heading, either decision, its alternatives section, the README index row or the link in `layout-and-style.md` is missing |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| A save or read whose response stalls after its headers no longer times out: the save button stays disabled and the form shows "saving" forever, and a read shows the loader forever instead of failing. Before the refactor the 15 s timer covered the body too | `call()` now clears its timer in its own `finally`, when the headers arrive (`src/client/common/api.ts`); `read()`, `saveBooking` and `changeAppointment` read `response.json()` after that. Throwaway unit test: a `fetch` that sends 201 headers and a body that never ends (and errors on abort) - at 5d4691c `read('/settings')` rejects and `saveBooking` gives `not-confirmed` at 15 s (2 passed); at HEAD both are still pending after 60 s (2 failed) | Keep the timer over the body: have `call` take the JSON reading inside its `try` (e.g. a `callJson` that returns the parsed body), or clear the timer only after the caller has read the body; add a C15 case with a stalled body | `7e5245f` - `callWithin` times the whole answer, body included; C28 |
| On the desktop, a form whose own reads fail or load shows "Carregando…" / "Não foi possível carregar" + "Tentar de novo" below the fold, under the inert agenda: the dentist sees an agenda she cannot use and no way out on screen. Before, the form's `LoadState` was drawn alone, with no backdrop | `AgendaBehind` (`src/client/features/agenda/agenda-page.tsx`) now draws `.booking__backdrop` (in flow, `display: block`, the agenda `.page` at `min-height: 100dvh`) before the `<Outlet />`, so `BookingPage`/`EditPage`'s `LoadState` comes after it. Throwaway desktop e2e: `/consulta/<id>/editar?dia=2026-12-01` with that day's read answered 503 - viewport 1280x720, backdrop box `y 0 h 720`, "Tentar de novo" at `y 1071`; `toBeInViewport()` fails (ratio 0). No e2e covers a failed form read on the desktop | Draw the backdrop only once the form is ready (e.g. the pages tell the layout, or `LoadState` renders in `.booking__layer` over the backdrop), and add a desktop e2e that a failed form read shows "Tentar de novo" in view | `7e5245f` - `AgendaBehind` draws the agenda only once `FormShell` says it is on screen (`useShowBackdrop`); C29 |
| The slice rule's lint leaves a path open: a slice can import another slice through `../../features/<b>/` and lint passes | `eslint.config.mjs` refuses only `^\.\./(?!\.\./)` under `src/client/features/**`. Throwaway: ESLint on `src/client/features/agenda/rules.ts` with `import { saveBooking } from '../../features/appointment/api.js'` reports no `no-restricted-imports`. Door 1 ("No client slice imports another") is not enforced for that spelling | Add a second pattern on `src/client/features/**`, e.g. a regex on `features/` at the start or after a slash (a slice names its own files with `./`), and a C1 case for it | `7e5245f` - second pattern on `features/` at the start or after a slash on `src/client/features/**`; C30 |
| C5's test holds a looser value than AC 4: it asserts `inert` and the agenda's text, not that the backdrop is hidden from assistive technology | `tests/e2e/appointment.spec.ts:393-398` checks `toHaveAttribute('inert', '')` only; `aria-hidden="true"` is in the code but nothing fails if it goes | Assert `aria-hidden="true"` on `.booking__backdrop` in the same test | `7e5245f` - the booking dialog test asserts `aria-hidden="true"` (C5), and C29 asserts it on the edit form |
