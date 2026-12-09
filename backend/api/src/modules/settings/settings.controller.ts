import {
  BadRequestException,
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
  Req,
  UseGuards,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  DeliveryZonesService,
  CreateDeliveryZoneDtoSchema,
  UpdateDeliveryZoneDtoSchema,
  type CreateDeliveryZoneDto,
  type UpdateDeliveryZoneDto,
} from './delivery-zones.service';
import { SettingsService, UpsertSettingDtoSchema, type UpsertSettingDto } from './settings.service';
import {
  RedirectsService,
  CreateRedirectDtoSchema,
  UpdateRedirectDtoSchema,
  type CreateRedirectDto,
  type UpdateRedirectDto,
} from './redirects.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Public, Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { clientIp } from '../../common/client-ip';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

@Controller('settings')
export class SettingsController {
  constructor(
    private readonly deliveryZonesService: DeliveryZonesService,
    private readonly settingsService: SettingsService,
    private readonly redirectsService: RedirectsService,
  ) {}

  // --- Public Storefront Endpoints ---

  @Get('delivery-zones')
  @Public()
  async getActiveDeliveryZones() {
    return this.deliveryZonesService.getActiveZones();
  }

  @Get('public')
  @Public()
  async getPublicSettings() {
    return this.settingsService.getPublicSettings();
  }

  @Get('redirects/resolve')
  @Public()
  async resolveRedirect(@Query('path') path: string) {
    if (!path || !path.trim()) {
      throw new BadRequestException('Query parameter "path" is required');
    }
    return this.redirectsService.resolveRedirect(path);
  }

  // --- Admin Delivery Zones Endpoints ---

  @Get('admin/delivery-zones')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager', 'staff')
  async listAllDeliveryZones() {
    return this.deliveryZonesService.listAllZones();
  }

  @Post('admin/delivery-zones')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager')
  async createDeliveryZone(
    @Body(new ZodValidationPipe(CreateDeliveryZoneDtoSchema))
    dto: CreateDeliveryZoneDto,
  ) {
    return this.deliveryZonesService.createZone(dto);
  }

  @Patch('admin/delivery-zones/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager')
  async updateDeliveryZone(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateDeliveryZoneDtoSchema))
    dto: UpdateDeliveryZoneDto,
  ) {
    return this.deliveryZonesService.updateZone(id, dto);
  }

  // --- Admin Site Settings Endpoints ---

  @Get('admin')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager')
  async getAllSettings() {
    return this.settingsService.getAllSettings();
  }

  @Put('admin/:key')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager')
  async upsertSetting(
    @Param('key') key: string,
    @Body(new ZodValidationPipe(UpsertSettingDtoSchema))
    dto: UpsertSettingDto,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.settingsService.upsertSetting(key, dto.value, req.user, clientIp(req));
  }

  // --- Admin 301 Redirects Endpoints ---

  @Get('admin/redirects')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager', 'staff')
  async listRedirects(@Query('search') search?: string) {
    return this.redirectsService.listRedirects(search);
  }

  @Post('admin/redirects')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager')
  async createRedirect(
    @Body(new ZodValidationPipe(CreateRedirectDtoSchema))
    dto: CreateRedirectDto,
  ) {
    return this.redirectsService.createRedirect(dto);
  }

  @Patch('admin/redirects/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager')
  async updateRedirect(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateRedirectDtoSchema))
    dto: UpdateRedirectDto,
  ) {
    return this.redirectsService.updateRedirect(id, dto);
  }

  @Delete('admin/redirects/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager')
  async deleteRedirect(@Param('id', ParseUUIDPipe) id: string) {
    return this.redirectsService.deleteRedirect(id);
  }
}
