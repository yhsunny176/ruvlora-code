import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  AdminCmsPageCreateSchema,
  AdminCmsPageUpdateSchema,
  type AdminCmsPageCreate,
  type AdminCmsPageUpdate,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { Public, Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { PagesService } from './pages.service';

/** Content pages: every admin route needs `pages.manage`. */
@Controller('admin/pages')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
@Can('pages.manage')
export class PagesController {
  constructor(private readonly pagesService: PagesService) {}

  @Get()
  async list() {
    return this.pagesService.list();
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return this.pagesService.get(id);
  }

  @Post()
  async create(@Body(new ZodValidationPipe(AdminCmsPageCreateSchema)) body: AdminCmsPageCreate) {
    return this.pagesService.create(body);
  }

  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCmsPageUpdateSchema)) body: AdminCmsPageUpdate,
  ) {
    return this.pagesService.update(id, body);
  }

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.pagesService.remove(id);
  }
}

/** Storefront: one published page by slug. */
@Controller('pages')
export class PagesPublicController {
  constructor(private readonly pagesService: PagesService) {}

  @Get(':slug')
  @Public()
  async getPublished(@Param('slug') slug: string) {
    return this.pagesService.getPublished(slug);
  }
}
