import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { orderItems, orders, products, inventory } from '../database/schema.js';
import type { Transaction } from '../database/transaction.js';
import type { CreateOrderDto } from './create-order.dto.js';

export type Order = typeof orders.$inferSelect;

@Injectable()
export class OrdersService {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  create({ productId, quantity }: CreateOrderDto): Promise<Order> {
    return this.db.transaction(async (tx) => {
      const [product] = await tx
        .select({ priceCents: products.priceCents })
        .from(products)
        .where(eq(products.id, productId));
      if (!product) throw new NotFoundException('Product not found');

      await this.takeStock(tx, productId, quantity);

      const [order] = await tx
        .insert(orders)
        .values({ totalCents: product.priceCents * quantity })
        .returning();
      await tx.insert(orderItems).values({
        orderId: order.id,
        productId,
        quantity,
        unitPriceCents: product.priceCents,
      });
      return order;
    });
  }

  /** Removes `quantity` from stock, or throws a 409 when there is not enough. */
  private async takeStock(
    tx: Transaction,
    productId: number,
    quantity: number,
  ): Promise<void> {
    // 1. Read stock
    const [item] = await tx
      .select({ stock: inventory.stock })
      .from(inventory)
      .where(eq(inventory.productId, productId));

    // 2. Check available stock
    if (!item || item.stock < quantity) {
      throw new ConflictException('Insufficient stock');
    }

    // 3. Calculate new stock
    const newStock = item.stock - quantity;

    // 4. Update stock
    await tx
      .update(inventory)
      .set({ stock: newStock })
      .where(eq(inventory.productId, productId));
  }
}
