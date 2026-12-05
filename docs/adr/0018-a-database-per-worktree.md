# 0018. A database per worktree, made by `pnpm worktree`

- **Status:** Accepted
- **Date:** 2026-12-05
- **Decided by:** obogoni (project owner), in #53

## Context

Working on two branches at once, or letting an agent build one while the owner works on another, needs a second checkout. A bare `git worktree add` gives one that collides with the first: it has no `.env` (gitignored), its `pnpm dev` wants ports 3000 and 5173, `docker compose` run from its folder starts a second Postgres on 5432, it migrates the same `fairy` database, and its `pnpm e2e` binds port 3100 and drops `fairy_e2e` while the other run is using it.

## Decision

`pnpm worktree add <branch>` makes `../fairy-<slug>` with a slot from 1 to 9 that offsets its three ports, its own dev and end-to-end databases on the shared compose Postgres, and `COMPOSE_PROJECT_NAME=fairy`. `pnpm worktree remove <branch>` drops the databases with the folder. Vite and Playwright read their ports, and Playwright its database, from `.env`, with the old values as defaults, so the main checkout and CI are unchanged.

## Alternatives considered

- **Share the `fairy` dev database across worktrees.** Simpler, with no database to create or drop. But a branch with a migration changes the schema under every other checkout, and Fairy's slices add migrations often.
- **Claude Code's `.worktreeinclude`.** It copies `.env` into worktrees Claude Code creates, and nothing else: the ports, the database and end to end still collide, and worktrees made by hand get nothing.
- **A compose project per worktree.** Full isolation, but one Postgres and one mock issuer per checkout, each on its own ports, for no gain once databases are separate.

## Consequences

- Nine worktrees at most, besides the main checkout.
- Every checkout on `localhost` shares session cookies, because browsers key them by host and not by port ([worktrees.md](../conventions/worktrees.md)).
- A worktree's database is migrated when it is made; later migrations pulled into it are run by hand.
