import { buildPoolConfig } from './pool.config.js';

const url = 'postgres://user:pass@localhost:5433/db';

// PostgreSQL's default max_connections, shared by every client of the server.
const SERVER_MAX_CONNECTIONS = 100;

describe('buildPoolConfig', () => {
  it('connects to the given URL', () => {
    expect(buildPoolConfig(url).connectionString).toBe(url);
  });

  it('sets a pool size that leaves room for a second instance', () => {
    const { max } = buildPoolConfig(url);

    expect(max).toBeGreaterThanOrEqual(2);
    expect(max).toBeLessThan(SERVER_MAX_CONNECTIONS / 2);
  });

  it('never waits forever for a connection', () => {
    // pg treats 0 and undefined as "no timeout".
    expect(buildPoolConfig(url).connectionTimeoutMillis).toBeGreaterThan(0);
  });
});
