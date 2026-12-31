import { Controller, Get, Query } from '@nestjs/common';
import {
  type ListProductsQuery,
  listProductsQuery,
} from './list-products.query.js';
import { type ProductPage, ProductsRepository } from './products.repository.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsRepository) {}

  @Get()
  list(
    @Query({ schema: listProductsQuery }) query: ListProductsQuery,
  ): Promise<ProductPage> {
    return this.products.findPage(query);
  }
}
