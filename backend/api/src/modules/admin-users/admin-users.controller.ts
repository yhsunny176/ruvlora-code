import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import {
  AdminUserCreateSchema,
  AdminUserUpdateSchema,
  type AdminUserCreate,
  type AdminUserUpdate,
} from '@ruvlora/shared';
import { clientIp } from '../../common/client-ip';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { parseAllowedOrigins } from '../../config/cors.config';
import { AuthGuard } from '../auth/auth.guard';
import { assertCsrfOrigin } from '../auth/auth-cookies.util';
import { RolesGuard } from '../auth/roles.guard';
import { CurrentUser, Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { AdminUsersService } from './admin-users.service';

function header(request: FastifyRequest, name: string): string | undefined {
  const value = request.headers[name];
  return typeof value === 'string' ? value : undefined;
}

/** Owner-only. Every write checks the request comes from the admin site itself. */
@Controller('admin/users')
@UseGuards(AuthGuard, RolesGuard)
@Roles('owner')
export class AdminUsersController {
  constructor(private readonly adminUsers: AdminUsersService) {}

  private actor(user: AuthenticatedUser, req: FastifyRequest) {
    assertCsrfOrigin({
      origin: header(req, 'origin'),
      referer: header(req, 'referer'),
      secFetchSite: header(req, 'sec-fetch-site'),
      allowedOrigins: parseAllowedOrigins(),
    });
    return { id: user.id, ipAddress: clientIp(req) };
  }

  @Get()
  async list() {
    return { items: await this.adminUsers.list() };
  }

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AdminUserCreateSchema)) dto: AdminUserCreate,
    @Req() req: FastifyRequest,
  ) {
    return this.adminUsers.create(dto, this.actor(user, req));
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AdminUserUpdateSchema)) dto: AdminUserUpdate,
    @Req() req: FastifyRequest,
  ) {
    return this.adminUsers.update(id, dto, this.actor(user, req));
  }

  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: FastifyRequest,
  ) {
    return this.adminUsers.remove(id, this.actor(user, req));
  }

  @Post(':id/reset-mfa')
  @HttpCode(HttpStatus.OK)
  async resetMfa(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: FastifyRequest,
  ) {
    return this.adminUsers.resetTwoFactor(id, this.actor(user, req));
  }

  @Post(':id/sign-out')
  @HttpCode(HttpStatus.OK)
  async signOut(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: FastifyRequest,
  ) {
    return this.adminUsers.signOut(id, this.actor(user, req));
  }

  @Post(':id/password-link')
  @HttpCode(HttpStatus.OK)
  async passwordLink(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: FastifyRequest,
  ) {
    return this.adminUsers.resendSetPasswordLink(id, this.actor(user, req));
  }
}
