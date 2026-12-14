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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  AdminCustomerAddressInputSchema,
  AdminCustomerBlockSchema,
  AdminCustomerCreateSchema,
  AdminCustomerListQuerySchema,
  AdminCustomerMergeSchema,
  AdminCustomerPhoneInputSchema,
  AdminCustomerPhoneUpdateSchema,
  AdminCustomerUpdateSchema,
  type AdminCustomerAddressInput,
  type AdminCustomerBlock,
  type AdminCustomerCreate,
  type AdminCustomerListQuery,
  type AdminCustomerMerge,
  type AdminCustomerPhoneInput,
  type AdminCustomerPhoneUpdate,
  type AdminCustomerUpdate,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CustomersService } from './customers.service';

/**
 * Customers: list, add, edit (name, numbers, addresses), delete (no orders only), merge,
 * block/unblock. Reads need `customers.view`, every change `customers.edit`.
 */
@Controller('admin/customers')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
@Can('customers.view')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(AdminCustomerListQuerySchema)) query: AdminCustomerListQuery,
  ) {
    return this.customersService.list(query);
  }

  @Can('customers.edit')
  @Post()
  async create(@Body(new ZodValidationPipe(AdminCustomerCreateSchema)) body: AdminCustomerCreate) {
    return this.customersService.create(body);
  }

  /** Declared before `:id` so "stats" isn't read as an id. */
  @Get('stats')
  async stats() {
    return this.customersService.stats();
  }

  @Get(':id')
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.customersService.detail(id);
  }

  @Can('customers.edit')
  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCustomerUpdateSchema)) body: AdminCustomerUpdate,
  ) {
    return this.customersService.update(id, body);
  }

  @Can('customers.edit')
  @Post(':id/phones')
  async addPhone(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCustomerPhoneInputSchema)) body: AdminCustomerPhoneInput,
  ) {
    return this.customersService.addPhone(id, body);
  }

  @Can('customers.edit')
  @Patch(':id/phones/:phoneId')
  async updatePhone(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('phoneId', ParseUUIDPipe) phoneId: string,
    @Body(new ZodValidationPipe(AdminCustomerPhoneUpdateSchema)) body: AdminCustomerPhoneUpdate,
  ) {
    return this.customersService.updatePhone(id, phoneId, body);
  }

  @Can('customers.edit')
  @Delete(':id/phones/:phoneId')
  async removePhone(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('phoneId', ParseUUIDPipe) phoneId: string,
  ) {
    return this.customersService.removePhone(id, phoneId);
  }

  @Can('customers.edit')
  @Post(':id/addresses')
  async addAddress(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCustomerAddressInputSchema)) body: AdminCustomerAddressInput,
  ) {
    return this.customersService.addAddress(id, body);
  }

  @Can('customers.edit')
  @Put(':id/addresses/:addressId')
  async updateAddress(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('addressId', ParseUUIDPipe) addressId: string,
    @Body(new ZodValidationPipe(AdminCustomerAddressInputSchema)) body: AdminCustomerAddressInput,
  ) {
    return this.customersService.updateAddress(id, addressId, body);
  }

  @Can('customers.edit')
  @Delete(':id/addresses/:addressId')
  async removeAddress(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('addressId', ParseUUIDPipe) addressId: string,
  ) {
    return this.customersService.removeAddress(id, addressId);
  }

  /** Fold a duplicate customer into this one. */
  @Can('customers.edit')
  @Post(':id/merge')
  @HttpCode(200)
  async merge(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCustomerMergeSchema)) body: AdminCustomerMerge,
  ) {
    return this.customersService.merge(id, body.sourceId);
  }

  @Can('customers.edit')
  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.customersService.remove(id);
  }

  @Can('customers.edit')
  @Post(':id/block')
  async block(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCustomerBlockSchema)) body: AdminCustomerBlock,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.customersService.block(id, body.reason, req.user.id);
  }

  @Can('customers.edit')
  @Post(':id/unblock')
  @HttpCode(200)
  async unblock(@Param('id', ParseUUIDPipe) id: string) {
    return this.customersService.unblock(id);
  }
}
