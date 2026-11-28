import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { ProductsAdminController } from './products-admin.controller';
import { BrandsController } from './brands.controller';

@Module({
  controllers: [ProductsController, ProductsAdminController, BrandsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class CatalogModule {}
