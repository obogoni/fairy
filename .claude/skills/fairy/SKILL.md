---
name: fairy
description: Fairy's layer over the general skills. Load before planning, building or reviewing Fairy code. Says which installed skill applies to the work, what in it Fairy does not use, and what to do with tech debt found outside the task.
---

# Fairy

Fairy's own rules are [docs/conventions/](../../../docs/conventions/) and the [ADRs](../../../docs/adr/README.md). Where a skill below disagrees with them, the convention wins. Why these skills, and how to update them: [ADR 0016](../../../docs/adr/0016-tlc-skills-with-a-thin-fairy-layer.md).

## Which skill, when

- `accessibility` - a screen, form or control is added or changed. Mind the phone width, where most use happens.
- `react-best-practices` - React code is written or reviewed. Fairy is a single-page app built with Vite ([ADR 0001](../../../docs/adr/0001-react-spa-with-json-api.md)): skip the `server-` rules and any rule that needs Next.js or server rendering (`next/dynamic`, server components, server actions, `after()`). Server data goes through TanStack Query, not SWR.
- `security-best-practices` - code that handles input, sessions, secrets or patient data. For the API read the Express reference (NestJS runs on Express); for the client, the React one. Tenant isolation is [data-access.md](../../../docs/conventions/data-access.md), and edge headers are [cloudflare.md](../../../docs/conventions/cloudflare.md).
- `coupling-analysis` - a change crosses feature modules, or someone asks where the debt is. Fairy is one NestJS app; the modules are the folders under `src/server/features/` and `src/client/features/`.

## Tech debt

Debt found outside the task's scope is never fixed in passing.

1. Draft each item as a `gardening` or `risk` ticket in the format of [docs/ai/tickets.md](../../../docs/ai/tickets.md): a Problem with its evidence (files, lines), Options when there is a real choice, and Done when.
2. Rank the drafts, most costly first, and list them to the human with a one-line reason each.
3. Open only the drafts the human picks, in the Linear team `FRY` through its MCP server, with the ticket's label.

When nothing is found, say so in one line and draft nothing.
