import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import type { TestProject } from 'vitest/node';

/** Creates the test database if needed and applies the committed migrations. */
export default async function setup(project: TestProject) {
  const { DATABASE_URL } = project.config.env;
  if (!DATABASE_URL) throw new Error('DATABASE_URL is not set for e2e tests');
  const url = new URL(DATABASE_URL);
  const name = url.pathname.slice(1);

  // The tests delete rows, so never let them near the development database.
  if (!/^\w+_test$/.test(name)) {
    throw new Error(`e2e tests need a database ending in _test, got "${name}"`);
  }

  const adminUrl = new URL(url);
  adminUrl.pathname = '/postgres';
  const admin = new pg.Client({ connectionString: adminUrl.href });
  await admin.connect();
  try {
    const { rowCount } = await admin.query(
      'select 1 from pg_database where datname = $1',
      [name],
    );
    if (!rowCount) await admin.query(`create database "${name}"`);
  } finally {
    await admin.end();
  }

  const db = drizzle(url.href);
  try {
    await migrate(db, { migrationsFolder: './drizzle' });
  } finally {
    await db.$client.end();
  }
}
