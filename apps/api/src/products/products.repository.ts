import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, gt } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { products } from '../database/schema.js';
import type { ListProductsQuery } from './list-products.query.js';

export type Product = typeof products.$inferSelect;

export interface ProductPage {
  items: Product[];
  /** Pass it back as `cursor` to get the next page; null on the last page. */
  nextCursor: number | null;
}

@Injectable()
export class ProductsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async findPage({ limit, cursor }: ListProductsQuery): Promise<ProductPage> {
    const rows = await this.db
      .select()
      .from(products)
      .where(cursor === undefined ? undefined : gt(products.id, cursor))
      .orderBy(asc(products.id))
      .limit(limit + 1);

    const hasNextPage = rows.length > limit;

    const items = rows.slice(0, limit);

    const nextCursor = hasNextPage ? items[items.length - 1]!.id : null;

    return {
      items,
      nextCursor,
    };
  }
}
