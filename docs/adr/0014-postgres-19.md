# 0014. Postgres 19

- **Status:** Accepted
- **Date:** 2026-11-30
- **Decided by:** obogoni (project owner), for spike #20
- **Builds on:** ADR 0003

## Context

The hello-world (#19) ran Postgres 17 locally and in CI, as a default to be confirmed when the Neon project was created. When the project was created in spike #20, Neon offered 17, 18 and 19. Fairy holds no data yet. After launch, a major upgrade on Neon means moving the data to a new project, so the first choice is the cheapest one to get right.

Each Postgres major version gets about five years of minor releases. 19 was released on 2026-11-19, eleven days before this decision ([release notes](https://www.postgresql.org/about/news/postgresql-19-released-3449/)).

## Decision

- Neon's production project runs Postgres 19.
- Local (`compose.yaml`) and CI (`.github/workflows/ci.yml`) use the official `postgres:19` image, so tests run on the same major version as production.
- A major upgrade is its own ticket, done the same way in all three places at once.

## Alternatives considered

- **17, as in the hello-world.** Proven in #19, but it reaches end of life about two years before 19 does, which brings the next forced upgrade closer.
- **18.** Out for a year longer than 19, so it's better tested, but it buys a year less support, and nothing in Fairy needs it over 19.

## Consequences

- The latest major version has had the least time in production use. Its early minor releases fix bugs that older versions no longer have. Neon applies minor releases itself.
- Libraries and tools (the `pg` driver, Drizzle, dbmate) are tested against new majors later than against older ones. All gates passed on 19: unit, integration, schema sync and end to end.
- When the image changed to 19, `drizzle-kit pull` wrote the columns of `greetings_tenant_id_id_key` in a different order, now matching the migration. Introspection doesn't guarantee column order, so the same churn may come back after a later upgrade. Regenerate the schema and check the diff against the migration.
