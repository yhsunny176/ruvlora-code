import { Controller, Get, Post, Query, Body, Req, UseGuards } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  InventoryService,
  AdjustInventoryDtoSchema,
  type AdjustInventoryDto,
} from './inventory.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { AdminInventoryQuerySchema, type AdminInventoryQuery } from '@ruvlora/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

@Controller('admin/inventory')
@UseGuards(AuthGuard, RolesGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  /** Variant stock with low/out levels; defaults to low + out. */
  @Get()
  @Roles('owner', 'manager', 'staff')
  async listStock(
    @Query(new ZodValidationPipe(AdminInventoryQuerySchema)) query: AdminInventoryQuery,
  ) {
    return this.inventoryService.listStock(query);
  }

  @Get('logs')
  @Roles('owner', 'manager', 'staff')
  async listLogs(
    @Query('variantId') variantId?: string,
    @Query('changeType') changeType?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.inventoryService.listLogs({
      variantId,
      changeType,
      page,
      limit,
    });
  }

  @Post('adjust')
  @Roles('owner', 'manager')
  async adjustStock(
    @Body(new ZodValidationPipe(AdjustInventoryDtoSchema))
    dto: AdjustInventoryDto,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.inventoryService.adjustStock(dto, req.user.id);
  }
}
