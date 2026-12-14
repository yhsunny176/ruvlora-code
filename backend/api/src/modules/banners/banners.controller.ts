import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AdminBannerActiveSchema,
  AdminBannerCreateSchema,
  AdminBannerReorderSchema,
  AdminBannerUpdateSchema,
  PublicBannerQuerySchema,
  type AdminBannerActive,
  type AdminBannerCreate,
  type AdminBannerReorder,
  type AdminBannerUpdate,
  type PublicBannerQuery,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { Public, Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BannersService } from './banners.service';

/** Banners: every admin route needs `banners.manage`. */
@Controller('admin/banners')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
@Can('banners.manage')
export class BannersController {
  constructor(private readonly bannersService: BannersService) {}

  @Get()
  async list() {
    return this.bannersService.list();
  }

  @Post()
  async create(@Body(new ZodValidationPipe(AdminBannerCreateSchema)) body: AdminBannerCreate) {
    return this.bannersService.create(body);
  }

  // Declared before ':id' routes so "reorder" is never read as an id.
  @Put('reorder')
  async reorder(@Body(new ZodValidationPipe(AdminBannerReorderSchema)) body: AdminBannerReorder) {
    return this.bannersService.reorder(body);
  }

  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminBannerUpdateSchema)) body: AdminBannerUpdate,
  ) {
    return this.bannersService.update(id, body);
  }

  @Patch(':id/active')
  async setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminBannerActiveSchema)) body: AdminBannerActive,
  ) {
    return this.bannersService.setActive(id, body.isActive);
  }

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.bannersService.remove(id);
  }
}

/** Storefront: live banners for one slot (`?location=hero|promotion`). */
@Controller('banners')
export class BannersPublicController {
  constructor(private readonly bannersService: BannersService) {}

  @Get()
  @Public()
  async listLive(@Query(new ZodValidationPipe(PublicBannerQuerySchema)) query: PublicBannerQuery) {
    return this.bannersService.listLive(query.location);
  }
}
