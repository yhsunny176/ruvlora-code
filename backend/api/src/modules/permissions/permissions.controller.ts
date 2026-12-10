import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { RolePermissionsSchema, type RolePermissions } from '@ruvlora/shared';
import { clientIp } from '../../common/client-ip';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { parseAllowedOrigins } from '../../config/cors.config';
import { AuthGuard } from '../auth/auth.guard';
import { assertCsrfOrigin } from '../auth/auth-cookies.util';
import { RolesGuard } from '../auth/roles.guard';
import { CurrentUser, Roles, type AuthenticatedUser } from '../auth/roles.decorator';
import { PermissionsService } from './permissions.service';

const header = (req: FastifyRequest, name: string) => {
  const value = req.headers[name];
  return typeof value === 'string' ? value : undefined;
};

/** Owner-only: what managers and staff may do. Writes must come from the admin site itself. */
@Controller('admin/permissions')
@UseGuards(AuthGuard, RolesGuard)
@Roles('owner')
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  @Get()
  get() {
    return this.permissions.adminView();
  }

  @Put()
  put(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(RolePermissionsSchema)) dto: RolePermissions,
    @Req() req: FastifyRequest,
  ) {
    assertCsrfOrigin({
      origin: header(req, 'origin'),
      referer: header(req, 'referer'),
      secFetchSite: header(req, 'sec-fetch-site'),
      allowedOrigins: parseAllowedOrigins(),
    });
    return this.permissions.save(dto, { id: user.id, ipAddress: clientIp(req) });
  }
}
