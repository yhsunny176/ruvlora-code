import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ProductsService, type ProductQueryFilters } from './products.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, Public } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ProductSchema, type Product } from '@ruvlora/shared';

@Controller('catalog/products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @Public()
  async getProducts(@Query() query: ProductQueryFilters) {
    return this.productsService.listProducts(query);
  }

  @Get(':slug')
  @Public()
  async getProductBySlug(@Param('slug') slug: string) {
    return this.productsService.getProductBySlug(slug);
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager')
  async createProduct(@Body(new ZodValidationPipe(ProductSchema)) dto: Product) {
    return this.productsService.createProduct(dto);
  }
}
