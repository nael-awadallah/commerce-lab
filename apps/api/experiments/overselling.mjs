// Do 50 simultaneous buyers get more units than we have? Runs the built API in
// this process, on its own product, and deletes what it created at the end.
//
//   pnpm exp:oversell [buyers] [stock] [rounds]     defaults: 50 10 5
import { getDrizzleToken } from '@nestjs/drizzle';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/app.module.js';

const [buyers = 50, stock = 10, rounds = 5] = process.argv.slice(2).map(Number);

const app = await NestFactory.create(AppModule, { logger: false });
await app.listen(0, '127.0.0.1');
const url = `http://127.0.0.1:${app.getHttpServer().address().port}/orders`;
const pool = app.get(getDrizzleToken(), { strict: false }).$client;
const one = async (text, values) => (await pool.query(text, values)).rows[0];

async function round() {
  const { id } = await one(
    `insert into products (name, price_cents) values ('oversell experiment', 100) returning id`,
  );
  try {
    await pool.query('insert into inventory values ($1, $2)', [id, stock]);

    const latencies = [];
    const statuses = {};
    const started = performance.now();
    await Promise.all(
      Array.from({ length: buyers }, async () => {
        const sent = performance.now();
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ productId: id, quantity: 1 }),
        });
        await response.arrayBuffer();
        latencies.push(performance.now() - sent);
        statuses[response.status] = (statuses[response.status] ?? 0) + 1;
      }),
    );
    const totalMs = Math.round(performance.now() - started);
    latencies.sort((a, b) => a - b);

    const { sold } = await one(
      'select coalesce(sum(quantity), 0)::int as sold from order_items where product_id = $1',
      [id],
    );
    const { stock: left } = await one(
      'select stock from inventory where product_id = $1',
      [id],
    );
    return {
      sold,
      'stock left': left,
      oversold: Math.max(0, sold - stock),
      statuses: JSON.stringify(statuses),
      'total ms': totalMs,
      'median ms': Math.round(latencies[Math.floor(buyers / 2)]),
      'slowest ms': Math.round(latencies.at(-1)),
    };
  } finally {
    await pool.query(
      'delete from orders where id in (select order_id from order_items where product_id = $1)',
      [id],
    );
    await pool.query('delete from inventory where product_id = $1', [id]);
    await pool.query('delete from products where id = $1', [id]);
  }
}

console.log(`${buyers} buyers, 1 unit each, ${stock} in stock\n`);
await round(); // warm-up: opens connections, not reported
const results = [];
for (let i = 0; i < rounds; i++) results.push(await round());
console.table(results);
await app.close();
