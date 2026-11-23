import { Module } from '@nestjs/common';
import { CheckoutController } from './checkout.controller';
import { CheckoutService } from './checkout.service';
import { AntiFraudService } from './anti-fraud.service';
import { OrdersRepository } from './orders.repository';

@Module({
  controllers: [CheckoutController],
  providers: [CheckoutService, AntiFraudService, OrdersRepository],
  exports: [CheckoutService, OrdersRepository, AntiFraudService],
})
export class OrdersModule {}
