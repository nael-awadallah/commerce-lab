import type { PoolConfig } from 'pg';

export function buildPoolConfig(connectionString: string): PoolConfig {
  return {
    connectionString,
    // Shared by every request in this process; the server allows 100 in total.
    max: 10,
    // Covers opening a connection (~300 ms locally) plus waiting for a free one.
    connectionTimeoutMillis: 2000,
  };
}
