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
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import {
  AdminInventoryLogQuerySchema,
  AdminInventoryQuerySchema,
  type AdminInventoryLogQuery,
  type AdminInventoryQuery,
} from '@ruvlora/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

@Controller('admin/inventory')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
// Reads need inventory.view; adjust overrides it (handler wins).
@Can('inventory.view')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  /** Variant stock with low/out levels; defaults to low + out. */
  @Get()
  async listStock(
    @Query(new ZodValidationPipe(AdminInventoryQuerySchema)) query: AdminInventoryQuery,
  ) {
    return this.inventoryService.listStock(query);
  }

  /** Stock audit log with order/admin references; filters by variant, type, days and search. */
  @Get('logs')
  async listLogs(
    @Query(new ZodValidationPipe(AdminInventoryLogQuerySchema)) query: AdminInventoryLogQuery,
  ) {
    return this.inventoryService.listLogs(query);
  }

  @Post('adjust')
  @Can('inventory.adjust')
  async adjustStock(
    @Body(new ZodValidationPipe(AdjustInventoryDtoSchema))
    dto: AdjustInventoryDto,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.inventoryService.adjustStock(dto, req.user.id);
  }
}
