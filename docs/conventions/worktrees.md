# Worktrees

Why: [ADR 0018](../adr/0018-a-database-per-worktree.md).

Every implementation happens in a worktree made by the command, never by a bare `git worktree add`, so two branches can be worked on at once, or an agent can build one while you work on another.

```bash
pnpm worktree add <branch>      # ../fairy-<slug>, ready for `pnpm dev`
pnpm worktree remove <branch>   # the folder and its databases; the branch stays
```

`add` uses the branch if it exists, locally or on `origin`, and otherwise branches from `main`. It writes the worktree's `.env` from the main checkout's (or `.env.example`), runs `pnpm install`, creates the worktree's database and migrates it. If any step fails it undoes the others. Two `add`s at once run one after the other, so each gets its own slot. `remove` refuses a worktree with uncommitted changes, as `git worktree remove` does.

## What each worktree gets

The slug is the branch in lowercase, with every run of other characters turned into one `-`, at most 40 characters: `gardening/53-worktrees` is `gardening-53-worktrees`. Each worktree holds a slot from 1 to 9; the main checkout is slot 0.

| | Main checkout | Worktree |
|---|---|---|
| Folder | `fairy` | `../fairy-<slug>` |
| API (`PORT`) | 3000 | `3000 + slot` |
| Vite (`VITE_PORT`, `PUBLIC_URL`) | 5173 | `5173 + slot` |
| End to end (`E2E_PORT`) | 3100 | `3100 + slot` |
| Dev database | `fairy` | `fairy_wt_<slug>` (hyphens become `_`) |
| End-to-end database (`E2E_DATABASE`) | `fairy_e2e` | `fairy_e2e_wt_<slug>` |
| Postgres and the mock issuer | compose project `fairy` | the same, through `COMPOSE_PROJECT_NAME=fairy` |

The slot is written as `WORKTREE_SLOT` in the worktree's `.env`. Integration tests need nothing: each run makes its own database.

## Things to know

- Start compose from any checkout: every `.env` names the project `fairy`, so there is one Postgres and one mock issuer.
- Browsers keep cookies per host, not per port, so the main checkout and every worktree on `localhost` share their session cookies. Signing in on one signs the other out. Use a separate browser profile or a private window for the second.
- A migration in a worktree changes only its own database. After pulling new migrations into a worktree, run `pnpm db:migrate` there.
- `pnpm e2e` builds nothing: run `pnpm build` in the worktree first, as in the main checkout.
