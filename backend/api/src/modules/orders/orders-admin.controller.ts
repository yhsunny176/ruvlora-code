import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { OrdersService } from './orders.service';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  AdminOrderListQuerySchema,
  AdminOrderNotesSchema,
  UpdateOrderStatusDtoSchema,
  type AdminOrderListQuery,
  type AdminOrderNotes,
  type UpdateOrderStatusDto,
} from '@ruvlora/shared';

@Controller('admin/orders')
@UseGuards(AuthGuard, RolesGuard)
@Roles('owner', 'manager', 'staff')
export class OrdersAdminController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async listOrders(
    @Query(new ZodValidationPipe(AdminOrderListQuerySchema)) query: AdminOrderListQuery,
  ) {
    return this.ordersService.listAdminOrders(query);
  }

  @Get(':id')
  async getOrderById(@Param('id', ParseUUIDPipe) id: string) {
    return this.ordersService.getOrderById(id);
  }

  @Patch(':id/notes')
  async updateOrderNotes(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminOrderNotesSchema)) notes: AdminOrderNotes,
  ) {
    return this.ordersService.updateOrderNotes(id, notes);
  }

  @Patch(':id/status')
  async updateOrderStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateOrderStatusDtoSchema))
    dto: UpdateOrderStatusDto,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.ordersService.updateOrderStatus(id, dto, req.user.id);
  }
}
