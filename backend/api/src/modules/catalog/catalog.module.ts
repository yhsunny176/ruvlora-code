import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { ProductsAdminController } from './products-admin.controller';
import { BrandsController } from './brands.controller';
import { NotesController } from './notes.controller';

@Module({
  controllers: [ProductsController, ProductsAdminController, BrandsController, NotesController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class CatalogModule {}
