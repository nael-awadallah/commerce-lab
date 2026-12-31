import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/** The `tx` that `db.transaction()` passes to its callback. */
export type Transaction = Parameters<
  Parameters<NodePgDatabase['transaction']>[0]
>[0];
