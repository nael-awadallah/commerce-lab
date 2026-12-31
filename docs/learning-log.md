# Learning log

One row per concept practiced in CommerceLab. Each row links to the PR or ADR that holds the details.

| Date | Concept | Problem reproduced | Before (measured) | Fix | After (measured) | Link |
| --- | --- | --- | --- | --- | --- | --- |
| 2027-01-01 | Connection pool exhaustion | 10 concurrent transactions on a pool of 10, each running its second query through `db` instead of `tx`, so each holds one connection and waits for another | `pg` default (no timeout): 0 of 10 finished; all still stuck when the script stopped watching after 5 s, with 10 connections `idle in transaction` | Run every query of a transaction through `tx`. As a safety net, `max: 10` and `connectionTimeoutMillis: 2000` | Through `tx`: 10 of 10 in 107 ms. If the bug returns: 10 of 10 fail with a clear error after 2.1 s instead of hanging | [Script](../apps/api/experiments/pool-exhaustion.mjs), [pool config](../apps/api/src/database/pool.config.ts) |
