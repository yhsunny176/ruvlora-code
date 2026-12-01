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
  UseGuards,
} from '@nestjs/common';
import {
  AdminCouponActiveSchema,
  AdminCouponCreateSchema,
  AdminCouponUpdateSchema,
  type AdminCouponActive,
  type AdminCouponCreate,
  type AdminCouponUpdate,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CouponsService } from './coupons.service';

/** Coupon management; any admin role (owner decision 2026-11-30: no new role limits). */
@Controller('admin/coupons')
@UseGuards(AuthGuard, RolesGuard)
@Roles('owner', 'manager', 'staff')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Get()
  async list() {
    return this.couponsService.list();
  }

  @Post()
  async create(@Body(new ZodValidationPipe(AdminCouponCreateSchema)) body: AdminCouponCreate) {
    return this.couponsService.create(body);
  }

  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCouponUpdateSchema)) body: AdminCouponUpdate,
  ) {
    return this.couponsService.update(id, body);
  }

  @Patch(':id/active')
  async setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCouponActiveSchema)) body: AdminCouponActive,
  ) {
    return this.couponsService.setActive(id, body.isActive);
  }

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.couponsService.remove(id);
  }
}
