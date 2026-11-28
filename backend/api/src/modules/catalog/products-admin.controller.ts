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
  ParseUUIDPipe,
} from '@nestjs/common';
import { ProductsService, type AdminProductQueryFilters } from './products.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ProductInformationCreateSchema,
  ProductInformationUpdateSchema,
  type ProductInformationCreate,
  type ProductInformationUpdate,
} from '@ruvlora/shared';

@Controller('admin/products')
@UseGuards(AuthGuard, RolesGuard)
@Roles('owner', 'manager', 'staff')
export class ProductsAdminController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  async listProducts(@Query() query: AdminProductQueryFilters) {
    return this.productsService.listAdminProducts(query);
  }

  @Get(':id')
  async getProductById(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.getAdminProductById(id);
  }

  @Post()
  @Roles('owner', 'manager')
  async createProductInformation(
    @Body(new ZodValidationPipe(ProductInformationCreateSchema)) dto: ProductInformationCreate,
  ) {
    return this.productsService.createAdminProductInformation(dto);
  }

  @Patch(':id')
  @Roles('owner', 'manager')
  async updateProductInformation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ProductInformationUpdateSchema)) dto: ProductInformationUpdate,
  ) {
    return this.productsService.updateAdminProductInformation(id, dto);
  }

  @Delete(':id')
  @Roles('owner', 'manager')
  async deleteProduct(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.deleteAdminProduct(id);
  }
}
