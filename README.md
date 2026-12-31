# CommerceLab

A hands-on lab for production backend engineering. It is a small e-commerce backend used to reproduce real problems (race conditions, slow queries, failures under load), measure them, fix them, and document each decision.

## Stack

- **API:** NestJS (TypeScript, strict mode)
- **Database:** PostgreSQL 17
- **Cache / queues:** Redis 7
- **Tooling:** pnpm, Vitest, oxlint, Docker Compose, GitHub Actions

## Getting started

Requirements: Node.js 22+, pnpm, Docker.

```bash
docker compose up -d            # start PostgreSQL and Redis
cd apps/api
cp .env.example .env
pnpm install
pnpm start:dev                  # http://localhost:3000
```

## Scripts (in `apps/api`)

| Command | What it does |
| --- | --- |
| `pnpm start:dev` | Run the API with watch mode |
| `pnpm lint` | Lint with oxlint |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:e2e` | End-to-end tests |
| `pnpm build` | Compile to `dist/` |

## Project structure

```
apps/api/        NestJS API
docs/adr/        Architecture Decision Records
docs/learning-log.md   Problems reproduced, measured and fixed
docker-compose.yml     Local PostgreSQL + Redis
```

## Decisions

See [`docs/adr`](docs/adr) for why each technical choice was made.
