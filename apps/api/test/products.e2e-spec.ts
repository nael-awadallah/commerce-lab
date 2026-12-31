import type { INestApplication } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { products } from '../src/database/schema.js';
import type { ProductPage } from '../src/products/products.repository.js';

describe('GET /products (e2e)', () => {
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
    db.execute(sql`truncate ${products} restart identity cascade`),
  );

  afterAll(() => app.close());

  const seed = (count: number) =>
    db.insert(products).values(
      Array.from({ length: count }, (_, i) => ({
        name: `Product ${i + 1}`,
        priceCents: 100 * (i + 1),
      })),
    );

  const getPage = async (query: Record<string, number> = {}) => {
    const response = await request(app.getHttpServer())
      .get('/products')
      .query(query)
      .expect(200);
    return response.body as ProductPage;
  };

  const ids = (page: ProductPage) => page.items.map((item) => item.id);

  it('returns an empty last page when there are no products', async () => {
    expect(await getPage()).toEqual({ items: [], nextCursor: null });
  });

  it('returns the first page in id order with a cursor to the next one', async () => {
    await seed(5);

    const page = await getPage({ limit: 2 });

    expect(ids(page)).toEqual([1, 2]);
    expect(page.items[0]).toMatchObject({ name: 'Product 1', priceCents: 100 });
    expect(page.nextCursor).toBe(2);
  });

  it('visits every product exactly once', async () => {
    await seed(5);

    const first = await getPage({ limit: 2 });
    const second = await getPage({ limit: 2, cursor: first.nextCursor! });
    const third = await getPage({ limit: 2, cursor: second.nextCursor! });

    expect([first, second, third].flatMap(ids)).toEqual([1, 2, 3, 4, 5]);
    expect(third.nextCursor).toBeNull();
  });

  it('has no next page when the last page is exactly full', async () => {
    await seed(4);

    const page = await getPage({ limit: 2, cursor: 2 });

    expect(ids(page)).toEqual([3, 4]);
    expect(page.nextCursor).toBeNull();
  });

  it('skips nothing when a product already seen is deleted', async () => {
    await seed(5);
    const first = await getPage({ limit: 2 });

    // OFFSET 2 would now start at product 4 and lose product 3.
    await db.delete(products).where(eq(products.id, 1));
    const second = await getPage({ limit: 2, cursor: first.nextCursor! });

    expect(ids(second)).toEqual([3, 4]);
  });

  it('returns 20 products by default', async () => {
    await seed(21);

    expect((await getPage()).items).toHaveLength(20);
  });

  it.each([
    'limit=0',
    'limit=101',
    'limit=abc',
    'cursor=0',
    'cursor=abc',
    'cursor=',
    'cursor=2147483648',
  ])('rejects ?%s', async (query) => {
    await request(app.getHttpServer()).get(`/products?${query}`).expect(400);
  });
});
