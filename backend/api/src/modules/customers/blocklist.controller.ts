import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  AdminBlocklistCreateSchema,
  AdminBlocklistQuerySchema,
  type AdminBlocklistCreate,
  type AdminBlocklistQuery,
} from '@ruvlora/shared';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BlocklistService } from './blocklist.service';

/** COD fraud blocklist (phones and IPs). Owner/manager only. */
@Controller('admin/blocklist')
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles('owner', 'manager', 'staff')
@Can('blocklist.manage')
export class BlocklistController {
  constructor(private readonly blocklistService: BlocklistService) {}

  @Get()
  async list(@Query(new ZodValidationPipe(AdminBlocklistQuerySchema)) query: AdminBlocklistQuery) {
    return this.blocklistService.list(query);
  }

  @Post()
  async create(
    @Body(new ZodValidationPipe(AdminBlocklistCreateSchema)) body: AdminBlocklistCreate,
    @Req() req: FastifyRequest & { user: AuthenticatedUser },
  ) {
    return this.blocklistService.create(body, req.user.id);
  }

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.blocklistService.remove(id);
  }
}
