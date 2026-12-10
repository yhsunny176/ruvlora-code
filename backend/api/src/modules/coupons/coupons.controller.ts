import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  AdminCouponActiveSchema,
  AdminCouponCreateSchema,
  AdminCouponUpdateSchema,
  CouponPreviewRequestSchema,
  type CouponPreviewRequest,
  type AdminCouponActive,
  type AdminCouponCreate,
  type AdminCouponUpdate,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { Throttle } from '@nestjs/throttler';
import { Public, Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CouponsService } from './coupons.service';

/** Coupon management: reads need `coupons.view`, changes `coupons.edit`. */
@Controller('admin/coupons')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
@Can('coupons.view')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Get()
  async list() {
    return this.couponsService.list();
  }

  @Can('coupons.edit')
  @Post()
  async create(@Body(new ZodValidationPipe(AdminCouponCreateSchema)) body: AdminCouponCreate) {
    return this.couponsService.create(body);
  }

  @Can('coupons.edit')
  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCouponUpdateSchema)) body: AdminCouponUpdate,
  ) {
    return this.couponsService.update(id, body);
  }

  @Can('coupons.edit')
  @Patch(':id/active')
  async setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCouponActiveSchema)) body: AdminCouponActive,
  ) {
    return this.couponsService.setActive(id, body.isActive);
  }

  @Can('coupons.edit')
  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.couponsService.remove(id);
  }
}

/** Storefront "Apply" on a coupon. Throttled so codes can't be guessed in bulk. */
@Controller('checkout')
export class CouponsPublicController {
  constructor(private readonly couponsService: CouponsService) {}

  @Post('coupon-preview')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 900000 } })
  async preview(
    @Body(new ZodValidationPipe(CouponPreviewRequestSchema)) body: CouponPreviewRequest,
  ) {
    return this.couponsService.preview(body);
  }
}
