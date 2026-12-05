# Framework and request format

Why: [ADR 0001](../adr/0001-react-spa-with-json-api.md), [ADR 0002](../adr/0002-nestjs-for-the-api.md).

## Shape

- One Node process runs NestJS (Express platform). It serves the JSON API and the Vite build from the same origin: `useStaticAssets` serves `/assets/`, and `SpaController`, registered last, answers any other `GET` with `index.html`.
- Client: React, React Router, and TanStack Query in memory only. No persisters, no `localStorage` and no IndexedDB for API data (D4).
- Contracts: Zod schemas in `src/shared/`. The server validates with a `ZodValidationPipe`, and the client uses the same schemas for forms. No `class-validator` DTOs.
- Follow the paths Nest's docs show. Step off them only for a reason recorded in an ADR.

## Nest structure

- One module per slice. A slice exports only what another slice needs.
- Controllers handle HTTP only: parse, call one service method, return. Services hold logic and queries.
- `DbModule` is global and provides Drizzle and `TenantDb` (data-access.md).
- A global `SessionGuard` puts the tenant id on the request. Routes without a session are marked `@Public()` and never touch the database; a route that reads the session when there is one is `@SessionOptional()`. Controllers read the tenant with `@TenantId()`.
- Configuration goes through `@nestjs/config`, validated by Zod at startup, so a missing value stops the app.

## Requests and responses

- Paths are the ones in each slice's contract. Client routes never reuse an API path, and any other `GET` falls back to `index.html`.
- JSON is camelCase, the database is snake_case, and the pulled Drizzle schema maps between them.
- Errors are RFC 9457 problem details with a stable `type` code, from one global exception filter: `validation_error` (400), `bad_request` (any other unhandled 4xx), `unauthorized` (401, no live session), `not_found`, `too_many_requests` (429), `workplace_name_taken` (409, a name the tenant already has), `overlap` (409, a booking that intersects others; nothing was saved, and its `collisions` member lists them), `not_past` (409, "Faltou" before the appointment's start), `not_scheduled` (409, a move or correction of a cancelled or missed appointment), `invalid_transition` (409, a status change the state diagram does not allow), `workplace_archived` (409, a booking or move to an archived workplace), `archive_unconfirmed` (409, an unconfirmed archive; nothing was archived, and its `futureAppointments` member counts the place's future appointments), `service_unavailable`, `internal_error`. The server never sends UI text.
- Patient data never goes in a path or query string, only in bodies (D4).
- Mutations accept only `application/json` (a cross-site form can't send it): a middleware answers `400 bad_request` to any non-GET request whose body isn't JSON. This is the guard that counts: the domain is shared with other sites, which browsers treat as the same site, so `SameSite=Lax` doesn't stop them (ADR 0013).
- The session cookie is named with the `__Host-` prefix and set `Secure; HttpOnly; SameSite=Lax; Path=/` with no `Domain` (the browser refuses it otherwise, so no sibling site can read it).

## Caching (D4)

| Response | `Cache-Control` |
|---|---|
| API, set by a global interceptor | `no-store` |
| Vite hashed assets | `public, max-age=31536000, immutable` |
| `index.html` | `no-cache` |

The installed app's manifest and icons live in `src/client/public/assets/app/` and are served unhashed under `/assets/app/`, with the year-long cache of every file under `/assets/`. A changed icon or manifest therefore takes a new file name (AD-020 in `.specs/STATE.md`).

## Fresh data in the client

- A screen that shows the agenda reads again when it opens and when the page becomes visible again (TanStack Query's `refetchOnMount` and `refetchOnWindowFocus`, both `'always'`). What is on screen stays while the refresh is in flight.
- A failed refresh is never shown as data: when a read fails, or gets no answer in 15 seconds, the screen shows the failure in place of what it had. An agenda older than the last attempt could send the dentist to the wrong place.
- Those reads use `networkMode: 'always'`. TanStack Query's default pauses a read while the browser reports itself offline, which leaves the older data on screen with no failure; a read that runs offline fails, and the failure shows.
- Each resource's read is one `queryOptions` factory in `client/common/<resource>.ts` (`settingsQuery()`, `allWorkplacesQuery()`, `appointmentsQuery(from, to)`), which carries its key, its fetcher and its refresh options. Screens call `useQuery(factory())`, adding only what is theirs (`enabled`, `placeholderData`), and never write a `queryFn`; so one key is always read with one set of options.
