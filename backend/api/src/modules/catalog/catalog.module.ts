import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { ProductsAdminController } from './products-admin.controller';
import { BrandsController } from './brands.controller';
import { BrandsService } from './brands.service';

@Module({
  controllers: [ProductsController, ProductsAdminController, BrandsController],
  providers: [ProductsService, BrandsService],
  exports: [ProductsService],
})
export class CatalogModule {}
