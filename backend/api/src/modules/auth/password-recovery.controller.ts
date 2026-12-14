import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { requestMeta } from '../../common/client-ip';
import {
  AdminResetPasswordSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
} from '@ruvlora/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { applySetCookies } from './auth-cookies.util';
import {
  PasswordRecoveryService,
  type AdminResetPasswordInput,
  type CustomerResetPasswordInput,
  type ForgotPasswordInput,
} from './password-recovery.service';
import { Public } from './roles.decorator';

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
    return this.recoveryService.requestPasswordReset(dto, 'web', requestMeta(request));
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordSchema)) dto: CustomerResetPasswordInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.recoveryService.resetPassword(dto, 'web', requestMeta(request));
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
    return this.recoveryService.requestPasswordReset(dto, 'admin', requestMeta(request));
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ZodValidationPipe(AdminResetPasswordSchema)) dto: AdminResetPasswordInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.recoveryService.resetPassword(dto, 'admin', requestMeta(request));
    applySetCookies(reply, result.cookies);
    return { reset: true, message: result.message };
  }
}
