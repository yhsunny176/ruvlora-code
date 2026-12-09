import { Module } from '@nestjs/common';
import { FraudCheckModule } from '../fraud-check/fraud-check.module';
import { CheckoutController } from './checkout.controller';
import { CheckoutService } from './checkout.service';
import { AntiFraudService } from './anti-fraud.service';
import { OrdersRepository } from './orders.repository';
import { OrdersService } from './orders.service';
import { OrdersAdminController } from './orders-admin.controller';
import { CustomerOrdersController } from './customer-orders.controller';
import { CustomerOrdersService } from './customer-orders.service';

@Module({
  imports: [FraudCheckModule],
  controllers: [CheckoutController, OrdersAdminController, CustomerOrdersController],
  providers: [
    CheckoutService,
    AntiFraudService,
    OrdersRepository,
    OrdersService,
    CustomerOrdersService,
  ],
  exports: [CheckoutService, OrdersRepository, AntiFraudService, OrdersService],
})
export class OrdersModule {}
