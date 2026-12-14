import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { appConfig } from './config/app.config';
import { HealthModule } from './modules/health/health.module';
import { AppThrottlerModule } from './modules/throttler/throttler.module';
import { ThrottlerBehindProxyGuard } from './modules/throttler/throttler-behind-proxy.guard';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import { AuthModule } from './modules/auth/auth.module';
import { MediaModule } from './modules/media/media.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { OrdersModule } from './modules/orders/orders.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { SettingsModule } from './modules/settings/settings.module';
import { AdminUsersModule } from './modules/admin-users/admin-users.module';
import { CouponsModule } from './modules/coupons/coupons.module';
import { BannersModule } from './modules/banners/banners.module';
import { PagesModule } from './modules/content/pages.module';
import { ReportsModule } from './modules/reports/reports.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { CustomersModule } from './modules/customers/customers.module';
import { ReviewsModule } from './modules/reviews/reviews.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      load: [appConfig],
    }),
    AppThrottlerModule,
    AuthModule,
    MediaModule,
    CatalogModule,
    OrdersModule,
    InventoryModule,
    SettingsModule,
    AdminUsersModule,
    CouponsModule,
    BannersModule,
    PagesModule,
    ReportsModule,
    DashboardModule,
    CustomersModule,
    ReviewsModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerBehindProxyGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalHttpExceptionFilter,
    },
  ],
})
export class AppModule {}
