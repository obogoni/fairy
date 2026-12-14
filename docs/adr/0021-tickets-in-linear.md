# 0021. Tickets in Linear

- **Status:** Accepted
- **Date:** 2026-12-14
- **Decided by:** obogoni (project owner), in FRY-62
- **Builds on:** [ADR 0012](0012-public-repository.md)

## Context

Work was tracked in GitHub Issues. The repo is public ([ADR 0012](0012-public-repository.md)), so anyone with a GitHub account can comment on an Issue. Agents read tickets to plan and build, so a stranger's comment could inject instructions into that work.

The repo has to stay public: on the Free plan, that is what keeps environment secrets, branch protection and Actions minutes free. And Fairy is on a budget.

## Decision

- Tickets live in the Linear team Fairy, key `FRY`, on Linear's free plan. Only the owner can write to it.
- The open Issues were imported into Linear with the `Migrated` label. Issues are turned off on the GitHub repo.
- Agents reach Linear through Linear's official MCP server, registered in `.mcp.json`. Each person signs in with OAuth, so no key is stored in the repo or in `.env`.
- Linear's GitHub integration links PRs to tickets. A PR closes its ticket with `Closes FRY-<n>` in its description, and merging it moves the ticket to Done. GitHub issue sync stays off, so nothing from GitHub flows back into tickets.

## Alternatives considered

- **Issues in a separate private repo.** Free and all on GitHub. But `Closes` keywords don't cross repos, and the private repo gets none of the public repo's free features.
- **GitHub Pro (US$4 a month), private repo.** Removes the public surface entirely, but roughly doubles the monthly bill, as in ADR 0012.
- **Keep Issues, filter by author.** Lock conversations and have agents read only the owner's text. A convention every agent must follow, not a lock.
- **A Linear CLI or the GraphQL API with an API key.** Scriptable, but the CLIs are unofficial and the key needs a home.

## Consequences

- Tickets can't be commented on by strangers. PRs on the public repo still can: a PR comment from anyone but the owner is untrusted input.
- Linear's free plan limits active issues (about 250). Done issues archive automatically and stop counting.
- Specs and ADRs written before this cite GitHub Issues as `#<n>`. Those stay as history; new references use `FRY-<n>`.
- Anyone working with an agent signs in to Linear's MCP server once, with `/mcp` in Claude Code.
