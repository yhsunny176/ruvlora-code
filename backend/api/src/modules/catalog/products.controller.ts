import { Controller, Get, Post, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ProductsService } from './products.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, Public } from '../auth/roles.decorator';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ProductSchema,
  PublicProductListQuerySchema,
  type Product,
  type PublicProductListQuery,
} from '@ruvlora/shared';

@Controller('catalog/products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @Public()
  async getProducts(
    @Query(new ZodValidationPipe(PublicProductListQuerySchema)) query: PublicProductListQuery,
  ) {
    return this.productsService.listProducts(query);
  }

  @Get(':slug')
  @Public()
  async getProductBySlug(@Param('slug') slug: string) {
    return this.productsService.getProductBySlug(slug);
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
  @Roles('owner', 'manager', 'staff')
  @Can('products.publish') // legacy create: no draft mode, saves live by default
  async createProduct(@Body(new ZodValidationPipe(ProductSchema)) dto: Product) {
    return this.productsService.createProduct(dto);
  }
}
