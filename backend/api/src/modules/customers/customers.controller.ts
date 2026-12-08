import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  AdminCustomerBlockSchema,
  AdminCustomerCreateSchema,
  AdminCustomerListQuerySchema,
  type AdminCustomerBlock,
  type AdminCustomerCreate,
  type AdminCustomerListQuery,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CustomersService } from './customers.service';

/** Customers directory: list, add, delete (no orders only), block/unblock. Owner/manager only. */
@Controller('admin/customers')
@UseGuards(AuthGuard, RolesGuard)
@Roles('owner', 'manager')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(AdminCustomerListQuerySchema)) query: AdminCustomerListQuery,
  ) {
    return this.customersService.list(query);
  }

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

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.customersService.remove(id);
  }

  @Post(':id/block')
  async block(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminCustomerBlockSchema)) body: AdminCustomerBlock,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.customersService.block(id, body.reason, req.user.id);
  }

  @Post(':id/unblock')
  @HttpCode(200)
  async unblock(@Param('id', ParseUUIDPipe) id: string) {
    return this.customersService.unblock(id);
  }
}
