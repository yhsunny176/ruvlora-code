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
import { ProductsService } from './products.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  AdminProductBulkImportSchema,
  type AdminProductBulkImport,
  AdminProductBulkStatusSchema,
  AdminProductListQuerySchema,
  type AdminProductBulkStatus,
  type AdminProductListQuery,
  ProductInformationCreateSchema,
  ProductInformationUpdateSchema,
  ProductWorkspaceSaveSchema,
  type ProductInformationCreate,
  type ProductInformationUpdate,
  type ProductWorkspaceSave,
} from '@ruvlora/shared';

@Controller('admin/products')
@UseGuards(AuthGuard, RolesGuard)
@Roles('owner', 'manager', 'staff')
export class ProductsAdminController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  async listProducts(
    @Query(new ZodValidationPipe(AdminProductListQuerySchema)) query: AdminProductListQuery,
  ) {
    return this.productsService.listAdminProducts(query);
  }

  @Get('stats')
  async getProductStats() {
    return this.productsService.getAdminProductStats();
  }

  @Patch('bulk-status')
  @Roles('owner', 'manager')
  async bulkSetStatus(
    @Body(new ZodValidationPipe(AdminProductBulkStatusSchema)) dto: AdminProductBulkStatus,
  ) {
    return this.productsService.bulkSetAdminProductStatus(dto);
  }

  @Post('bulk-import')
  @Roles('owner', 'manager')
  async bulkImport(
    @Body(new ZodValidationPipe(AdminProductBulkImportSchema)) dto: AdminProductBulkImport,
  ) {
    return this.productsService.bulkImportAdminProducts(dto);
  }

  @Get(':id')
  async getProductById(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.getAdminProductById(id);
  }

  @Post('workspace')
  @Roles('owner', 'manager')
  async createProductWorkspace(
    @Body(new ZodValidationPipe(ProductWorkspaceSaveSchema)) dto: ProductWorkspaceSave,
  ) {
    return this.productsService.saveAdminProductWorkspace(dto);
  }

  @Patch(':id/workspace')
  @Roles('owner', 'manager')
  async updateProductWorkspace(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ProductWorkspaceSaveSchema)) dto: ProductWorkspaceSave,
  ) {
    return this.productsService.saveAdminProductWorkspace(dto, id);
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
