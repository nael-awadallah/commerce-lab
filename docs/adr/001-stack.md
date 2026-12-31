# ADR 001: Backend stack for CommerceLab

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

CommerceLab exists to reproduce production problems (overselling, slow queries, failures under load), measure them, fix them and explain the fix. The stack must therefore make concurrency and query behaviour visible, not hide it.

Constraints: one developer, about 15 hours a week, everything runs on a 16 GB laptop and in free CI. There are no real users, so production scale is not a requirement.

## Options considered

**Framework**

1. **NestJS:** modules, dependency injection and testing utilities are built in, so time goes to the exercises instead of project structure. Costs: more boilerplate, decorators, and more layers between a request and the SQL it runs.
2. **Fastify alone:** smaller, faster and easier to trace. Costs: structure, configuration and test setup are ours to design and maintain.

**Database**

1. **PostgreSQL:** explicit row locks, `SKIP LOCKED`, true serializable isolation, and `EXPLAIN (ANALYZE, BUFFERS)` for measuring queries. Its default level, Read Committed, allows the lost update we want to reproduce. Cost: each connection is a server process, so pool size matters early.
2. **MySQL (InnoDB):** also has row locks and transactions, and could run the overselling exercise. Its default Repeatable Read level and gap locks add behaviour we would have to explain before reaching the main lesson.
3. **MongoDB:** atomic single-document updates would solve simple stock decrements well. Orders, items and inventory are relational, though, and we want foreign keys and constraints enforced by the database.

**Redis**

1. **Add it now:** ready for later cache and queue exercises. Cost: a second service that nothing uses yet.
2. **Add it when an exercise needs it:** less to run, and the need is proven first.

## Decision

Use NestJS with TypeScript in strict mode, and PostgreSQL 17 as the only source of truth.

Redis 7 stays in Docker Compose, but the API does not depend on it until an exercise measures a problem that PostgreSQL alone does not solve well. Stock correctness must never rely on Redis.

## Consequences

- **Easier:** race conditions can be reproduced and fixed with plain SQL, and integration tests can run against the same database version locally and in CI.
- **Harder:** NestJS adds overhead and indirection. Benchmarks must compare approaches inside this app; they say nothing about the fastest possible Node.js server.
- **Risk accepted:** Redis was added before it was needed. It is cheap to keep locally, but it is unused infrastructure today.
- **Limit:** results from one laptop show relative differences between solutions, not production capacity.

**Revisit when:**

- profiling shows the framework, not the database, dominates request time in an exercise;
- an exercise needs something PostgreSQL cannot reproduce;
- no exercise has used Redis by the end of the cache and queue work, in which case we remove it.
