import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { envSchema } from './config/env.schema.js';
import { DatabaseModule } from './database/database.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { ProductsModule } from './products/products.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // The start scripts already load .env through Node's --env-file flag.
      ignoreEnvFile: true,
      validationSchema: envSchema,
    }),
    DatabaseModule,
    OrdersModule,
    ProductsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Registered here, not in main.ts, so e2e tests validate requests too.
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}
