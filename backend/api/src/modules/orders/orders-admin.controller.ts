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
import { UpdateOrderStatusDtoSchema, type UpdateOrderStatusDto } from '@ruvlora/shared';

@Controller('admin/orders')
@UseGuards(AuthGuard, RolesGuard)
@Roles('owner', 'manager', 'staff')
export class OrdersAdminController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async listOrders(
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.ordersService.listOrders({ status, search, page, limit });
  }

  @Get(':id')
  async getOrderById(@Param('id', ParseUUIDPipe) id: string) {
    return this.ordersService.getOrderById(id);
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
