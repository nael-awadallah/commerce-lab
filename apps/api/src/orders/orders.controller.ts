import { Body, Controller, Post } from '@nestjs/common';
import { type CreateOrderDto, createOrderSchema } from './create-order.dto.js';
import { type Order, OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  create(
    @Body({ schema: createOrderSchema }) dto: CreateOrderDto,
  ): Promise<Order> {
    return this.orders.create(dto);
  }
}
