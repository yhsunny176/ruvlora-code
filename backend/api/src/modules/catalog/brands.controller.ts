import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthScope, Roles, Public } from '../auth/roles.decorator';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BrandSchema, type Brand, type PublicBrand } from '@ruvlora/shared';
import { BrandsService } from './brands.service';

const BrandUpdateSchema = BrandSchema.partial();

@Controller('catalog/brands')
export class BrandsController {
  constructor(private readonly brands: BrandsService) {}

  @Get()
  @Public()
  getBrands() {
    return this.brands.listActive();
  }

  /** Storefront brand list: active brands that have at least one published product. */
  @Get('published')
  @Public()
  getPublishedBrands(): Promise<PublicBrand[]> {
    return this.brands.listPublished();
  }

  @Get('admin')
  @UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Can('products.view')
  listAdminBrands() {
    return this.brands.listAdmin();
  }

  @Get(':slug')
  @Public()
  getBrandBySlug(@Param('slug') slug: string) {
    return this.brands.getBySlug(slug);
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Can('brands.edit')
  createBrand(@Body(new ZodValidationPipe(BrandSchema)) dto: Brand) {
    return this.brands.create(dto);
  }

  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Can('brands.edit')
  updateBrand(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(BrandUpdateSchema)) dto: Partial<Brand>,
  ) {
    return this.brands.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Can('brands.edit')
  deleteBrand(@Param('id', ParseUUIDPipe) id: string) {
    return this.brands.delete(id);
  }
}
