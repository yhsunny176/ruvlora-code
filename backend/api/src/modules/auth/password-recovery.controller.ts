import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  AdminResetPasswordSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
} from '@ruvlora/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { applySetCookies } from './auth-cookies.util';
import type { RequestMetadata } from './customer-auth.service';
import {
  PasswordRecoveryService,
  type AdminResetPasswordInput,
  type CustomerResetPasswordInput,
  type ForgotPasswordInput,
} from './password-recovery.service';
import { Public } from './roles.decorator';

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

@Controller('auth')
export class CustomerPasswordRecoveryController {
  constructor(private readonly recoveryService: PasswordRecoveryService) {}

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordSchema)) dto: ForgotPasswordInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    return this.recoveryService.requestPasswordReset(dto, 'web', extractRequestMeta(request));
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordSchema)) dto: CustomerResetPasswordInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.recoveryService.resetPassword(
      dto,
      'web',
      extractRequestMeta(request),
    );
    applySetCookies(reply, result.cookies);
    return { reset: true, message: result.message };
  }
}

@Controller('admin/auth')
export class AdminPasswordRecoveryController {
  constructor(private readonly recoveryService: PasswordRecoveryService) {}

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordSchema)) dto: ForgotPasswordInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    return this.recoveryService.requestPasswordReset(dto, 'admin', extractRequestMeta(request));
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ZodValidationPipe(AdminResetPasswordSchema)) dto: AdminResetPasswordInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.recoveryService.resetPassword(
      dto,
      'admin',
      extractRequestMeta(request),
    );
    applySetCookies(reply, result.cookies);
    return { reset: true, message: result.message };
  }
}
