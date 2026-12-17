# Project

Fairy is a dentist business management app.

## Tenets

- Fairy is from Brazil, so app UI text should be in PT-BR. Code, docs and tickets are in English.
- Fairy's commercial name is Siso.
- Fairy is a cloud native multitenant solution.
- Fairy follows a "deploy first" approach, every feature slice should be deployable from day one.
- Fairy is on a budget, cost should always be considered for deployment decisions and third party integrations.

## Workflow

- Use tickets to track work. Tickets live in the Linear team Fairy (key `FRY`). Every PR closes its ticket if it has one, with `Closes FRY-<n>` in its description.
- Before creating or triaging a ticket, read [docs/ai/tickets.md](docs/ai/tickets.md).
- Keep `slice` tickets thin, when a discovery session breaks work down and again when /dev plans one. Each ticket ends in something the dentist can use, and aims at 10 to 20 criteria and at most a handful of screen states to match. A ticket that would be bigger is split into more tickets. A rule is built in the slice that needs it, never in a slice of its own such as "the API holds the rules".
- Before planning, building or reviewing, load /fairy: it says which installed skill applies and what to do with tech debt.
- Implement in a worktree by default: `pnpm worktree add <branch>` from the main checkout, then work there.
- After implementation, once the review's fix pass is committed and the repo's test, build and lint commands pass, push the branch and open the PR without asking.
- Use /pr for opening PRs.
- Right after a PR with application code is published, run /the-judge on it in a fresh subagent, which posts its review on the PR. Then stop: the human reads the review and decides what happens to each finding.
- A decision with real alternatives gets an ADR in [docs/adr/](docs/adr/README.md). The convention it shapes links the ADR.
- Before any UI work, read [docs/design/README.md](docs/design/README.md): it says which drawing of each screen is current, and every screen is drawn for both phone and desktop.

## Conventions

Every spec and implementation follows these. The reasons are in the linked ADRs.

- [Repo layout and code style](docs/conventions/layout-and-style.md)
- [Framework and request format](docs/conventions/framework.md)
- [Data access and tenant context](docs/conventions/data-access.md)
- [Identifiers and migrations](docs/conventions/migrations-and-ids.md)
- [Tests and CI gates](docs/conventions/tests-and-ci.md)
- [Environments and secrets](docs/conventions/environments-and-secrets.md)
- [Logging](docs/conventions/logging.md)
- [Observability: metrics, dashboards and alerts](docs/conventions/observability.md)
- [Server and deploys](docs/conventions/server.md)
- [Cloudflare](docs/conventions/cloudflare.md)
- [Worktrees](docs/conventions/worktrees.md)
