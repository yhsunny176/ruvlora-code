import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  CustomerLoginSchema,
  CustomerProfileUpdateSchema,
  CustomerRegisterSchema,
  ForgotPasswordSchema,
} from '@ruvlora/shared';
import { z } from 'zod';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { parseAllowedOrigins } from '../../config/cors.config';
import {
  applySetCookies,
  assertCsrfOrigin,
  buildClearAuthCookies,
  readScopedAuthCookie,
} from './auth-cookies.util';
import { AuthGuard } from './auth.guard';
import {
  CustomerAuthService,
  type CustomerLoginInput,
  type CustomerProfileUpdateInput,
  type CustomerRegisterInput,
  type RequestMetadata,
  type ResendVerificationInput,
} from './customer-auth.service';
import { AuthScope, CurrentUser, Public, type AuthenticatedUser } from './roles.decorator';

const VerifyEmailBodySchema = z.object({
  token: z.string().trim().min(16, 'Verification token is invalid or expired').max(256),
});

function extractRequestMeta(request: FastifyRequest): RequestMetadata {
  const cfIp = request.headers['cf-connecting-ip'];
  const xff = request.headers['x-forwarded-for'];
  const forwardedFirst =
    typeof xff === 'string' ? xff.split(',')[0]?.trim() : Array.isArray(xff) ? xff[0] : undefined;
  const ipAddress =
    (typeof cfIp === 'string' && cfIp.trim()) || forwardedFirst || request.ip || '127.0.0.1';
  const userAgent =
    typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : undefined;

  return { ipAddress, userAgent };
}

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

@Controller('auth')
export class CustomerAuthController {
  constructor(private readonly customerAuthService: CustomerAuthService) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(CustomerRegisterSchema)) dto: CustomerRegisterInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    return this.customerAuthService.register(dto, extractRequestMeta(request));
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Body(new ZodValidationPipe(VerifyEmailBodySchema)) body: { token: string },
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    return this.customerAuthService.verifyEmail(body.token, extractRequestMeta(request));
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  async resendVerification(
    @Body(new ZodValidationPipe(ForgotPasswordSchema)) dto: ResendVerificationInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    return this.customerAuthService.resendVerification(dto, extractRequestMeta(request));
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(CustomerLoginSchema)) dto: CustomerLoginInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.customerAuthService.login(dto, extractRequestMeta(request));
    applySetCookies(reply, result.cookies);
    return { user: result.user };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    assertRequestCsrf(request);
    const cookieHeader =
      typeof request.headers['cookie'] === 'string' ? request.headers['cookie'] : undefined;
    const rawRefreshToken = readScopedAuthCookie(cookieHeader, 'web', 'refresh');

    try {
      const result = await this.customerAuthService.refreshSession(
        rawRefreshToken,
        extractRequestMeta(request),
      );
      applySetCookies(reply, result.cookies);
      return { authenticated: true };
    } catch (err) {
      applySetCookies(reply, buildClearAuthCookies('web'));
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
    const rawRefreshToken = readScopedAuthCookie(cookieHeader, 'web', 'refresh');

    const result = await this.customerAuthService.logout(
      rawRefreshToken,
      extractRequestMeta(request),
    );
    applySetCookies(reply, result.cookies);
    return { loggedOut: true };
  }

  @UseGuards(AuthGuard)
  @AuthScope('web')
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    assertRequestCsrf(request);
    const result = await this.customerAuthService.logoutAll(user, extractRequestMeta(request));
    applySetCookies(reply, result.cookies);
    return { loggedOut: true, allDevices: true };
  }

  @UseGuards(AuthGuard)
  @AuthScope('web')
  @Get('me')
  async me(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    return this.customerAuthService.getCurrentCustomer(user);
  }

  @UseGuards(AuthGuard)
  @AuthScope('web')
  @Patch('profile')
  @HttpCode(HttpStatus.OK)
  async updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(CustomerProfileUpdateSchema)) dto: CustomerProfileUpdateInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    assertRequestCsrf(request);
    reply.header('Cache-Control', 'no-store');
    return this.customerAuthService.updateProfile(user, dto, extractRequestMeta(request));
  }
}
