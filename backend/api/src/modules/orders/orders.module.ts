import { Module } from '@nestjs/common';
import { FraudCheckModule } from '../fraud-check/fraud-check.module';
import { CheckoutController } from './checkout.controller';
import { CheckoutService } from './checkout.service';
import { AntiFraudService } from './anti-fraud.service';
import { OrdersRepository } from './orders.repository';
import { MetaPurchaseService } from './meta-purchase.service';
import { OrdersService } from './orders.service';
import { OrdersAdminController } from './orders-admin.controller';
import { CustomerOrdersController } from './customer-orders.controller';
import { CustomerOrdersService } from './customer-orders.service';
import { CustomerAddressesController } from './customer-addresses.controller';
import { CustomerAddressesService } from './customer-addresses.service';
import { WishlistController } from './wishlist.controller';
import { WishlistAdminController } from './wishlist-admin.controller';
import { WishlistAdminService } from './wishlist-admin.service';
import { WishlistService } from './wishlist.service';

@Module({
  imports: [FraudCheckModule],
  controllers: [
    CheckoutController,
    OrdersAdminController,
    CustomerOrdersController,
    CustomerAddressesController,
    WishlistController,
    WishlistAdminController,
  ],
  providers: [
    CheckoutService,
    AntiFraudService,
    OrdersRepository,
    OrdersService,
    CustomerOrdersService,
    CustomerAddressesService,
    WishlistService,
    WishlistAdminService,
    MetaPurchaseService,
  ],
  exports: [CheckoutService, OrdersRepository, AntiFraudService, OrdersService],
})
export class OrdersModule {}
