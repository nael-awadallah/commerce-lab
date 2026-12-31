import { z } from 'zod';

// Largest value of a PostgreSQL integer; a bigger cursor would be a database error.
const MAX_ID = 2_147_483_647;

export const listProductsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  // id of the last product the client has already seen.
  cursor: z.coerce.number().int().min(1).max(MAX_ID).optional(),
});

export type ListProductsQuery = z.infer<typeof listProductsQuery>;
