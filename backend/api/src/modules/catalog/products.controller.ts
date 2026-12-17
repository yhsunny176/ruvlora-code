import { Controller, Get, Param, Query } from '@nestjs/common';
import { ProductsService } from './products.service';
import { Public } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { PublicProductListQuerySchema, type PublicProductListQuery } from '@ruvlora/shared';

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
}
