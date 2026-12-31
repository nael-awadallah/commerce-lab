import { z } from 'zod';

export const createOrderSchema = z.object({
  productId: z.number().int().min(1).max(2_147_483_647),
  quantity: z.number().int().min(1).max(100),
});

export type CreateOrderDto = z.infer<typeof createOrderSchema>;
