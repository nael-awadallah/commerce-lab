import type { INestApplication } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import {
  inventory,
  orderItems,
  orders,
  products,
} from '../src/database/schema.js';

describe('POST /orders (e2e)', () => {
  let app: INestApplication<App>;
  let db: NodePgDatabase;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    db = app.get(getDrizzleToken(), { strict: false });
  });

  beforeEach(() =>
    db.execute(sql`truncate ${products}, ${orders} restart identity cascade`),
  );

  afterAll(() => app.close());

  const seedProduct = async (stock: number, priceCents = 250) => {
    await db.insert(products).values({ name: 'Mug', priceCents });
    await db.insert(inventory).values({ productId: 1, stock });
  };

  const buy = (quantity: unknown, productId: unknown = 1) =>
    request(app.getHttpServer()).post('/orders').send({ productId, quantity });

  const stock = async () => (await db.select().from(inventory))[0].stock;

  it('creates the order and takes the quantity from stock', async () => {
    await seedProduct(10);

    const response = await buy(3).expect(201);

    expect(response.body).toMatchObject({ id: 1, totalCents: 750 });
    expect(await db.select().from(orderItems)).toEqual([
      { orderId: 1, productId: 1, quantity: 3, unitPriceCents: 250 },
    ]);
    expect(await stock()).toBe(7);
  });

  it('sells the last units', async () => {
    await seedProduct(3);

    await buy(3).expect(201);

    expect(await stock()).toBe(0);
  });

  it('answers 409 and changes nothing when stock is too low', async () => {
    await seedProduct(2);

    await buy(3).expect(409);

    expect(await stock()).toBe(2);
    expect(await db.$count(orders)).toBe(0);
  });

  it('answers 409 for a product without an inventory row', async () => {
    await db.insert(products).values({ name: 'Mug', priceCents: 250 });

    await buy(1).expect(409);
  });

  it('answers 404 for an unknown product', async () => {
    await buy(1, 99).expect(404);
  });

  it('gives the stock back when a later step fails', async () => {
    // The total does not fit in an integer column, so inserting the order fails.
    await seedProduct(10, 2_000_000_000);

    await buy(2).expect(500);

    expect(await stock()).toBe(10);
  });

  it.each([0, -1, 1.5, 101, '1', undefined])(
    'rejects quantity %s',
    async (quantity) => {
      await buy(quantity).expect(400);
    },
  );
});
