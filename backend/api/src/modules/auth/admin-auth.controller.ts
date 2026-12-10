import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { requestMeta } from '../../common/client-ip';
import {
  AdminLoginSchema,
  AdminMfaDisableSchema,
  AdminMfaVerifySchema,
  TotpCodeSchema,
} from '@ruvlora/shared';
import { z } from 'zod';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { parseAllowedOrigins } from '../../config/cors.config';
import {
  applySetCookies,
  assertCsrfOrigin,
  buildClearAdminMfaChallengeCookie,
  buildClearAuthCookies,
  readAdminMfaChallengeCookie,
  readAdminTrustedDeviceCookie,
  readScopedAuthCookie,
} from './auth-cookies.util';
import { AdminAuthService, type AdminLoginInput } from './admin-auth.service';
import { AuthGuard } from './auth.guard';
import { AuthScope, CurrentUser, Public, Roles, type AuthenticatedUser } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { PermissionsService } from '../permissions/permissions.service';

const AdminMfaEnrollBodySchema = z.object({
  challengeToken: z.string().trim().min(16).optional(),
});

const AdminMfaVerifyBodySchema = AdminMfaVerifySchema.extend({
  challengeToken: z.string().trim().min(16).optional(),
});

function assertRequestCsrf(request: FastifyRequest): void {
  const origin =
    typeof request.headers['origin'] === 'string' ? request.headers['origin'] : undefined;
  const referer =
    typeof request.headers['referer'] === 'string' ? request.headers['referer'] : undefined;
  const secFetchSite =
    typeof request.headers['sec-fetch-site'] === 'string'
      ? request.headers['sec-fetch-site']
      : undefined;

  assertCsrfOrigin({
    origin,
    referer,
    secFetchSite,
    allowedOrigins: parseAllowedOrigins(),
  });
}

@Controller('admin/auth')
export class AdminAuthController {
  constructor(
    private readonly adminAuthService: AdminAuthService,
    private readonly permissions: PermissionsService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(AdminLoginSchema)) dto: AdminLoginInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const cookieHeader =
      typeof request.headers['cookie'] === 'string' ? request.headers['cookie'] : undefined;
    const result = await this.adminAuthService.login(
      dto,
      requestMeta(request),
      readAdminTrustedDeviceCookie(cookieHeader),
    );
    if (!result.mfaRequired) {
      // Two-factor off, or a remembered device: signed in straight away.
      applySetCookies(reply, result.cookies);
      return { mfaRequired: false, enrollmentRequired: false, admin: result.admin };
    }
    applySetCookies(reply, [result.challengeCookie]);
    return {
      mfaRequired: result.mfaRequired,
      enrollmentRequired: result.enrollmentRequired,
    };
  }

  @Public()
  @Post('mfa/enroll')
  @HttpCode(HttpStatus.OK)
  async enrollMfa(
    @Body(new ZodValidationPipe(AdminMfaEnrollBodySchema))
    body: { challengeToken?: string | undefined },
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    const cookieHeader =
      typeof request.headers['cookie'] === 'string' ? request.headers['cookie'] : undefined;
    const rawChallenge = readAdminMfaChallengeCookie(cookieHeader) ?? body?.challengeToken ?? null;

    return this.adminAuthService.enrollMfa(rawChallenge);
  }

  @Public()
  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  async verifyMfa(
    @Body(new ZodValidationPipe(AdminMfaVerifyBodySchema))
    body: { code: string; rememberDevice: boolean; challengeToken?: string | undefined },
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const cookieHeader =
      typeof request.headers['cookie'] === 'string' ? request.headers['cookie'] : undefined;
    const rawChallenge = readAdminMfaChallengeCookie(cookieHeader) ?? body.challengeToken ?? null;

    try {
      const result = await this.adminAuthService.verifyMfa(
        { rawChallengeToken: rawChallenge, code: body.code, rememberDevice: body.rememberDevice },
        requestMeta(request),
      );
      applySetCookies(reply, result.cookies);
      return { admin: result.admin };
    } catch (err) {
      if (
        err &&
        typeof err === 'object' &&
        'getResponse' in err &&
        typeof (err as { getResponse: () => unknown }).getResponse === 'function'
      ) {
        const res = (err as { getResponse: () => unknown }).getResponse();
        if (
          res &&
          typeof res === 'object' &&
          (res as Record<string, unknown>)['code'] === 'MFA_CHALLENGE_INVALIDATED'
        ) {
          applySetCookies(reply, [buildClearAdminMfaChallengeCookie()]);
        }
      }
      throw err;
    }
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    assertRequestCsrf(request);
    const cookieHeader =
      typeof request.headers['cookie'] === 'string' ? request.headers['cookie'] : undefined;
    const rawRefreshToken = readScopedAuthCookie(cookieHeader, 'admin', 'refresh');

    try {
      const result = await this.adminAuthService.refreshSession(
        rawRefreshToken,
        requestMeta(request),
      );
      applySetCookies(reply, result.cookies);
      return { authenticated: true };
    } catch (err) {
      applySetCookies(reply, buildClearAuthCookies('admin'));
      throw err;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    assertRequestCsrf(request);
    const cookieHeader =
      typeof request.headers['cookie'] === 'string' ? request.headers['cookie'] : undefined;
    const rawRefreshToken = readScopedAuthCookie(cookieHeader, 'admin', 'refresh');

    const result = await this.adminAuthService.logout(rawRefreshToken, requestMeta(request));
    applySetCookies(reply, result.cookies);
    return { loggedOut: true };
  }

  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    assertRequestCsrf(request);
    const result = await this.adminAuthService.logoutAll(user, requestMeta(request));
    applySetCookies(reply, result.cookies);
    return { loggedOut: true, allDevices: true };
  }

  /** Account page: turn two-factor off (needs the current password). */
  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Post('mfa/disable')
  @HttpCode(HttpStatus.OK)
  async disableMfa(
    @Body(new ZodValidationPipe(AdminMfaDisableSchema)) body: { password: string },
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    assertRequestCsrf(request);
    const result = await this.adminAuthService.disableMfa(
      user,
      body.password,
      requestMeta(request),
    );
    applySetCookies(reply, result.cookies);
    return { admin: result.admin };
  }

  /** Account page: get a new authenticator secret to turn two-factor on. */
  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Post('mfa/setup')
  @HttpCode(HttpStatus.OK)
  async setupMfa(
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    assertRequestCsrf(request);
    reply.header('Cache-Control', 'no-store');
    return this.adminAuthService.setupMfa(user);
  }

  /** Account page: confirm the first authenticator code to turn two-factor on. */
  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Post('mfa/enable')
  @HttpCode(HttpStatus.OK)
  async enableMfa(
    @Body(new ZodValidationPipe(TotpCodeSchema)) body: { code: string },
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    assertRequestCsrf(request);
    const result = await this.adminAuthService.enableMfa(user, body.code, requestMeta(request));
    applySetCookies(reply, result.cookies);
    return { admin: result.admin };
  }

  /** Account page: forget every remembered device. */
  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Post('trusted-devices/revoke')
  @HttpCode(HttpStatus.OK)
  async revokeTrustedDevices(
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    assertRequestCsrf(request);
    const result = await this.adminAuthService.revokeTrustedDevices(user, requestMeta(request));
    applySetCookies(reply, result.cookies);
    return { revokedCount: result.revokedCount };
  }

  @UseGuards(AuthGuard, RolesGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Get('me')
  async me(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    const { admin } = await this.adminAuthService.getCurrentAdmin(user);
    // Role from the DB row, not the token, so a role change applies without re-login.
    const permissions = await this.permissions.forAdmin({ id: admin.id, role: admin.role });
    return { admin: { ...admin, permissions } };
  }
}
