# Architecture decision records

An ADR records one decision: the context it was made in, the options weighed, what was chosen and what it costs. ADRs are never rewritten. When a decision changes, a new ADR supersedes the old one, and the old one's status says so.

Conventions in `docs/conventions/` say what to do. ADRs say why.

## When to write one

When a decision had real alternatives and someone might ask "why not X?" later. Defaults with no contest, such as Prettier's settings, don't need one.

Product and architecture decisions D1 to D10 live in [the first version's design](../../.design/first-version.md#key-decisions). ADRs here cite them and don't repeat them.

## Template

```markdown
# NNNN. Title

- **Status:** Accepted | Superseded by NNNN
- **Date:** YYYY-MM-DD
- **Decided by:** who, and where (ticket, PR)
- **Builds on:** D-numbers or ADRs

## Context
## Decision
## Alternatives considered
## Consequences
```

## Index

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-react-spa-with-json-api.md) | React single-page app with a JSON API | Accepted |
| [0002](0002-nestjs-for-the-api.md) | NestJS for the API | Accepted |
| [0003](0003-drizzle-database-first-with-dbmate.md) | Drizzle, database first, migrations with dbmate | Accepted |
| [0004](0004-explicit-tenant-context-per-transaction.md) | Explicit tenant context per transaction | Accepted |
| [0005](0005-expand-contract-migrations.md) | Expand/contract migrations | Accepted |
| [0006](0006-no-staging-environment.md) | No staging environment | Accepted |
| [0007](0007-secrets-in-github.md) | Secrets in GitHub | Accepted |
| [0008](0008-grafana-cloud-for-observability.md) | Grafana Cloud for observability | Accepted |
| [0009](0009-docker-and-ansible-on-the-vm.md) | Docker and Ansible on the VM | Accepted; Ansible's trigger superseded by 0015 |
| [0010](0010-blue-green-deploys-pushed-from-ci.md) | Blue-green deploys pushed from CI | Accepted |
| [0011](0011-terraform-for-cloudflare.md) | Terraform for Cloudflare | Accepted; domain superseded by 0013, bootstrapping by 0015 |
| [0012](0012-public-repository.md) | Public repository, all rights reserved | Accepted |
| [0013](0013-personal-domain-for-now.md) | A personal domain until Fairy has a commercial name | Accepted |
| [0014](0014-postgres-19.md) | Postgres 19 | Accepted |
| [0015](0015-terraform-creates-the-vm.md) | Terraform creates the VM and hands it the Tunnel token | Accepted |
| [0016](0016-tlc-skills-with-a-thin-fairy-layer.md) | Tech Leads Club skills, with a thin Fairy layer | Accepted; amended by 0022 |
| [0017](0017-client-slices-apart-and-zod-mini.md) | Client slices kept apart by lint, and `zod/mini` in shared schemas | Accepted |
| [0018](0018-a-database-per-worktree.md) | A database per worktree, made by `pnpm worktree` | Accepted |
| [0019](0019-skip-heavy-ci-gates-on-docs-only-pull-requests.md) | Skip the heavy CI gates on docs-only pull requests | Accepted |
| [0020](0020-anthropic-as-the-assistants-provider.md) | Anthropic as the assistant's provider | Accepted |
| [0021](0021-tickets-in-linear.md) | Tickets in Linear | Accepted |
| [0022](0022-tlc-spec-driven-behind-dev-and-discover.md) | tlc-spec-driven, behind /dev and /discover | Accepted; amended by 0023 |
| [0023](0023-tlc-spec-lean-replaces-tlc-spec-driven.md) | tlc-spec-lean replaces tlc-spec-driven behind /dev | Accepted, as a trial |
| [0024](0024-screenshot-tests-in-the-playwright-docker-browser.md) | Screenshot tests in the Playwright Docker browser | Accepted |
| [0025](0025-tailwind-with-a-siso-only-theme.md) | Tailwind with a Siso-only theme, enforced by lint | Accepted; amended by 0026; migration closed in FRY-87 |
| [0026](0026-legacy-stylesheets-in-a-layer-below-utilities.md) | Legacy stylesheets in a layer below utilities | Accepted; retired by FRY-87 |
| [0027](0027-ci-gates-in-shards-behind-summary-jobs.md) | CI gates in shards, behind summary jobs that keep the required names | Accepted |
