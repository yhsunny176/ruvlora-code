import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Put,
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
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { z } from 'zod';
import {
  AdminCustomerSearchQuerySchema,
  type AdminCustomerSearchQuery,
  AdminManualOrderSchema,
  AdminOrderBulkStatusSchema,
  AdminOrderIdsSchema,
  AdminOrderEditDetailsSchema,
  AdminOrderEditItemsSchema,
  type AdminOrderEditDetails,
  type AdminOrderEditItems,
  type AdminOrderBulkStatus,
  type AdminOrderIds,
  BangladeshPhoneRegex,
  toLocalBdPhone,
  type AdminManualOrder,
  AdminNewOrdersQuerySchema,
  type AdminNewOrdersQuery,
  AdminOrderListQuerySchema,
  AdminOrderNotesSchema,
  AdminReturnsSummaryQuerySchema,
  type AdminReturnsSummaryQuery,
  UpdateOrderStatusDtoSchema,
  type AdminOrderListQuery,
  type AdminOrderNotes,
  type UpdateOrderStatusDto,
} from '@ruvlora/shared';

@Controller('admin/orders')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
// Every route needs orders.view; write routes override with their own key (handler wins).
@Can('orders.view')
export class OrdersAdminController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async listOrders(
    @Query(new ZodValidationPipe(AdminOrderListQuerySchema)) query: AdminOrderListQuery,
  ) {
    return this.ordersService.listAdminOrders(query);
  }

  /** Must stay above `:id`. */
  @Get('returns-summary')
  async getReturnsSummary(
    @Query(new ZodValidationPipe(AdminReturnsSummaryQuerySchema)) query: AdminReturnsSummaryQuery,
  ) {
    return this.ordersService.getReturnsSummary(query);
  }

  /** Polled by the admin for the "new orders" notice. Must stay above `:id`. */
  @Get('new-count')
  async countNewOrders(
    @Query(new ZodValidationPipe(AdminNewOrdersQuerySchema)) query: AdminNewOrdersQuery,
  ) {
    return this.ordersService.countNewOrders(query.since);
  }

  @Get('lookup/customer')
  async lookupCustomer(@Query('phone') phone?: string) {
    const parsed = z
      .string()
      .transform(toLocalBdPhone)
      .pipe(z.string().regex(BangladeshPhoneRegex))
      .safeParse(phone ?? '');
    if (!parsed.success) {
      throw new BadRequestException('Enter a Bangladesh mobile number (01XXXXXXXXX)');
    }
    return this.ordersService.lookupCustomer(parsed.data);
  }

  /** Past customers by part of the phone (4+ digits) or the name (2+ letters), for autofill. */
  @Get('lookup/customers')
  async searchCustomers(
    @Query(new ZodValidationPipe(AdminCustomerSearchQuerySchema)) query: AdminCustomerSearchQuery,
  ) {
    return this.ordersService.searchCustomers(query.q);
  }

  /** `?q=` search (2+ characters) or `?ids=a,b` for specific variants (order editing). */
  @Get('lookup/variants')
  async searchVariants(@Query('q') q?: string, @Query('ids') ids?: string) {
    if (ids !== undefined) {
      const parsed = z.array(z.string().uuid()).max(50).safeParse(ids.split(',').filter(Boolean));
      if (!parsed.success) throw new BadRequestException('ids must be up to 50 variant ids');
      return this.ordersService.variantsByIds(parsed.data);
    }
    return this.ordersService.searchVariants((q ?? '').slice(0, 120));
  }

  /** Move several orders to one status (any status to any other). */
  @Can('orders.status')
  @Post('status')
  async bulkUpdateOrderStatus(
    @Body(new ZodValidationPipe(AdminOrderBulkStatusSchema)) body: AdminOrderBulkStatus,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.ordersService.bulkUpdateOrderStatus(body, req.user.id);
  }

  @Can('orders.trash')
  @Post('trash')
  async trashOrders(
    @Body(new ZodValidationPipe(AdminOrderIdsSchema)) body: AdminOrderIds,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.ordersService.trashOrders(body.ids, req.user.id);
  }

  @Can('orders.delete')
  @Post('trash/empty')
  async emptyTrash() {
    return this.ordersService.emptyTrash();
  }

  @Can('orders.trash')
  @Post('restore')
  async restoreOrders(
    @Body(new ZodValidationPipe(AdminOrderIdsSchema)) body: AdminOrderIds,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.ordersService.restoreOrders(body.ids, req.user.id);
  }

  @Can('orders.delete')
  @Post('delete-permanently')
  async deleteOrdersPermanently(
    @Body(new ZodValidationPipe(AdminOrderIdsSchema)) body: AdminOrderIds,
  ) {
    return this.ordersService.deleteOrdersPermanently(body.ids);
  }

  @Can('orders.create')
  @Post('manual')
  async createManualOrder(
    @Body(new ZodValidationPipe(AdminManualOrderSchema)) input: AdminManualOrder,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.ordersService.createManualOrder(input, { id: req.user.id, role: req.user.role });
  }

  @Get(':id')
  async getOrderById(@Param('id', ParseUUIDPipe) id: string) {
    return this.ordersService.getOrderById(id);
  }

  @Can('orders.edit')
  @Patch(':id')
  async editOrderDetails(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminOrderEditDetailsSchema)) input: AdminOrderEditDetails,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.ordersService.editOrderDetails(id, input, req.user.id);
  }

  @Can('orders.edit')
  @Put(':id/items')
  async editOrderItems(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminOrderEditItemsSchema)) input: AdminOrderEditItems,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.ordersService.editOrderItems(id, input, req.user.id);
  }

  @Can('orders.edit')
  @Patch(':id/notes')
  async updateOrderNotes(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminOrderNotesSchema)) notes: AdminOrderNotes,
  ) {
    return this.ordersService.updateOrderNotes(id, notes);
  }

  @Can('orders.status')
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
