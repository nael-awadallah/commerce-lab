# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

CommerceLab is a learning lab: a small e-commerce backend used to reproduce real production problems (race conditions, slow queries, failures under load), measure them, fix them, and document the decision. The before/after evidence is part of the deliverable, not just the fix:

- `docs/learning-log.md`: one row per concept, with the problem, the measurement before, the fix and the measurement after.
- `docs/adr/`: one ADR per technical choice, copied from `000-template.md`.

## Layout

There is no root `package.json` or pnpm workspace. The only app is `apps/api` (NestJS 12), and every pnpm command runs from there. `apps/api/AGENTS.md` (imported by `apps/api/CLAUDE.md`) holds the NestJS conventions: ESM imports ending in `.js`, Vitest rather than Jest, and which first-party `@nestjs/*` package to use for each need. Read it before adding a dependency.

## Commands

From the repo root, `docker compose up -d` starts PostgreSQL 17 and Redis 7. From `apps/api`:

```bash
cp .env.example .env            # first time only; start:dev needs it
pnpm install
pnpm start:dev                  # watch mode, http://localhost:3000
pnpm lint                       # oxlint, type-aware (not ESLint)
pnpm test                       # unit tests: **/*.spec.ts
pnpm test:e2e                   # e2e tests: **/*.e2e-spec.ts, separate Vitest config
pnpm build                      # compile to dist/

pnpm vitest run src/app.controller.spec.ts -t "Hello World"                       # single unit test
pnpm vitest run --config ./vitest.config.e2e.ts test/app.e2e-spec.ts              # single e2e file
```

CI (`.github/workflows/ci.yml`) runs lint, unit tests, e2e tests and build. It starts PostgreSQL 17 as a service on port 5433, like Compose; there is no Redis service yet.

## Current state and gotchas

- The API has `GET /products` (`src/products/`) and `POST /orders` (`src/orders/`), next to the Nest starter (`AppController` / `AppService`). PostgreSQL and Redis run in Compose. Nothing uses Redis yet and no Redis client is installed.
- `apps/api/src/database/` registers Drizzle through the official `@nestjs/drizzle`; inject it with `@InjectDrizzle()`. Pool settings live in `pool.config.ts`. Connections open lazily, so the app starts even when PostgreSQL is down. Inside `db.transaction()`, use only `tx`: using `db` there takes a second connection and can deadlock the pool.
- Tables are declared in `apps/api/src/database/schema.ts`. After a change run `pnpm db:generate`, read the SQL it writes to `apps/api/drizzle/`, commit it, then run `pnpm db:migrate`. Never edit a migration that has already been applied; generate a new one. Do not use `drizzle-kit push`: it changes the database without a migration file.
- `apps/api/experiments/` holds standalone measurement scripts (not built, linted or run in CI). `pnpm exp:pool [max] [timeoutMs]` reproduces pool exhaustion. `pnpm exp:oversell [buyers] [stock] [rounds]` builds the API, sends simultaneous purchases to it and counts the units sold; it writes to the database in `.env` and deletes its own rows.
- `apps/api/.env` is loaded only by Node's `--env-file` flag in the `start*` scripts; `ConfigModule` has `ignoreEnvFile: true` so there is a single loader. `start`, `start:dev` and `start:debug` fail if the file is missing (copy `.env.example`); `start:prod` treats it as optional. Real environment variables win over the file.
- Every environment variable is declared in `apps/api/src/config/env.schema.ts` (Zod), and the app refuses to start when validation fails. Read values through `ConfigService<Env, true>`, not `process.env`. Vitest does not load `.env`: e2e defaults live in `vitest.config.e2e.ts`.
- `pnpm test:e2e` needs PostgreSQL running. `test/support/global-setup.ts` creates `commerce_lab_test` and applies the migrations; it refuses any database whose name does not end in `_test`, because the tests truncate tables. Global pipes are registered in `AppModule` (`APP_PIPE`), not `main.ts`, so the tests get them too.
- PostgreSQL is published on host port **5433**, not 5432. Redis uses the default 6379.
- `@nestjs/observe` was removed on purpose. The bundled NestJS skills in `apps/api/.claude/skills` still recommend it; do not add it back unless asked.
