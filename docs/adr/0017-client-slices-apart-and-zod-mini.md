# 0017. Client slices kept apart by lint, and `zod/mini` in shared schemas

- **Status:** Accepted
- **Date:** 2026-12-05
- **Decided by:** obogoni (project owner), in #50 and PR #51
- **Builds on:** ADR 0001

## Context

Four slices (#6 to #9) built the client in under a week. The review in #50 found its slices importing each other in cycles: agenda and appointment 17 times both ways, and tenant and workplace reaching into both. Pieces more than one slice used (sheets, `LoadState`, formatting, paths, query keys) lived inside one of them. The next slices (#41 to #45) build on agenda and appointment.

The same review measured the client bundle at one 513.8 kB chunk (155.4 kB gzip), over Vite's 500 kB warning. zod was 82.9 kB of it, reaching the client through the schemas in `src/shared/`. The app's own code was 69.6 kB, so splitting routes would save little.

## Decision

- **No client slice imports another.** A slice imports `client/common/` and its own files; `common/` imports no slice; only `main.tsx` puts slices together, through its routes. What two slices use moves to `common/`. ESLint's `no-restricted-imports` enforces both directions in `eslint.config.mjs`, for `../<slice>/` and for any path through `features/`.
- **`src/shared/` imports `zod/mini`**, not `zod`. The schemas keep their rules, error paths and codes; the server's `ZodValidationPipe` takes any zod schema, and server-only code keeps `zod`.

## Alternatives considered

- **Merge agenda and appointment into one slice.** They have changed together in every slice so far, and it would need fewer moves. But the slice would grow with every assistant slice, and tenant and workplace would still reach into it.
- **Write the slice rule in the conventions, without lint.** Cheapest, but nothing would stop the next slice from adding a cycle.
- **Keep `zod` and split routes with `lazy()`.** Saves part of the 70 kB of app code, not the 83 kB of zod.
- **Keep `zod` and raise Vite's chunk-size warning.** No code change, and the warning stops hiding real growth; the bundle stays the same.

## Consequences

- The client chunk went from 513.8 kB to 451.1 kB (155.4 to 138.7 kB gzip), measured in #51.
- Shared schemas are written in `zod/mini`'s functional style (`z.optional(x)`, `.check(z.minLength(1))`, `z.extend(a, b)`), which reads differently from the server's own `zod` code.
- `client/common/` grows: each resource's API calls and `queryOptions` factories, and the components several slices draw, live there ([framework.md](../conventions/framework.md)).
- A slice that needs another slice's screen asks `main.tsx` to compose them through routes, as the agenda behind the booking and edit forms does (`AgendaBehind`).
