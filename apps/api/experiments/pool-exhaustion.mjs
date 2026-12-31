// What happens when the connection pool runs out? Creates no tables, writes no data.
//
//   pnpm exp:pool [max] [connectionTimeoutMillis]     defaults: 10 0 (same as pg)
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

const max = Number(process.argv[2] ?? 10);
const connectionTimeoutMillis = Number(process.argv[3] ?? 0);
const WATCHDOG_MS = 5000;
const APP = 'pool-experiment';

const connectionString = process.env.DATABASE_URL;
const newPool = () =>
  new pg.Pool({
    connectionString,
    max,
    connectionTimeoutMillis,
    application_name: APP,
  });

/** Opens every connection up front, so later timings show waiting, not connecting. */
async function warmUp(pool) {
  const started = performance.now();
  const clients = await Promise.all(
    Array.from({ length: max }, () => pool.connect()),
  );
  for (const client of clients) client.release();
  return Math.round(performance.now() - started);
}

const rootMessage = (error) => {
  while (error.cause) error = error.cause;
  return error.message;
};

/** Runs `count` tasks together and reports outcomes, even if they never settle. */
async function measure(count, task) {
  const started = performance.now();
  const times = [];
  const errors = {};
  let ok = 0;
  let watchdog;
  const all = Promise.all(
    Array.from({ length: count }, async (_, i) => {
      try {
        await task(i);
        ok++;
      } catch (error) {
        const message = rootMessage(error);
        errors[message] = (errors[message] ?? 0) + 1;
      }
      times.push(Math.round(performance.now() - started));
    }),
  );
  await Promise.race([
    all,
    new Promise((resolve) => (watchdog = setTimeout(resolve, WATCHDOG_MS))),
  ]);
  clearTimeout(watchdog);
  return {
    ok,
    failed: times.length - ok,
    stuck: count - times.length,
    firstMs: times[0] ?? null,
    lastMs: times.at(-1) ?? null,
    errors,
  };
}

console.log(
  `pool max=${max}, connectionTimeoutMillis=${connectionTimeoutMillis}\n`,
);

{
  const pool = newPool();
  console.log(`opening ${max} connections: ${await warmUp(pool)} ms\n`);
  const db = drizzle(pool);
  const result = await measure(50, () => db.execute(sql`select pg_sleep(0.1)`));
  console.log('1) 50 requests, one 100 ms query each');
  console.log(result, '\n');
  await pool.end();
}

// One transaction per pool slot; each needs a second query before it can commit.
async function nested(title, pickConnection) {
  const pool = newPool();
  await warmUp(pool);
  const db = drizzle(pool);
  // Separate connection, so we can still look while the pool is exhausted.
  const observer = new pg.Client({ connectionString });
  await observer.connect();
  let states;
  const look = setTimeout(async () => {
    const { rows } = await observer.query(
      'select state, count(*)::int from pg_stat_activity where application_name = $1 group by state',
      [APP],
    );
    states = { waitingInNode: pool.waitingCount, postgres: rows };
  }, 300);

  const result = await measure(max, () =>
    db.transaction(async (tx) => {
      await tx.execute(sql`select pg_sleep(0.1)`);
      await pickConnection(db, tx).execute(sql`select 1`);
    }),
  );
  clearTimeout(look);
  console.log(title);
  console.log(result);
  if (states) console.log('after 300 ms:', JSON.stringify(states));
  console.log();
  await observer.end();
  if (result.stuck === 0) await pool.end();
}

await nested(
  `2) ${max} transactions, second query through tx`,
  (_db, tx) => tx,
);
await nested(
  `3) ${max} transactions, second query through db (the bug)`,
  (db) => db,
);

// Stuck transactions never return their connections, so pool.end() would hang too.
process.exit(0);
