import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  CustomerOrderCancelSchema,
  CustomerOrderNumberSchema,
  type CustomerOrderCancelInput,
} from '@ruvlora/shared';
import { parseAllowedOrigins } from '../../config/cors.config';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthGuard } from '../auth/auth.guard';
import { assertCsrfOrigin } from '../auth/auth-cookies.util';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { AuthScope, CurrentUser, type AuthenticatedUser } from '../auth/roles.decorator';
import { CustomerOrdersService } from './customer-orders.service';

function header(request: FastifyRequest, name: string): string | undefined {
  const value = request.headers[name];
  return typeof value === 'string' ? value : undefined;
}

/**
 * "My Orders" for signed-in storefront customers. Every route re-checks that the session is
 * still live and the account verified and unlocked, and only touches orders placed from it.
 */
@Controller('account/orders')
@UseGuards(AuthGuard)
@AuthScope('web')
export class CustomerOrdersController {
  constructor(
    private readonly customerAuth: CustomerAuthService,
    private readonly customerOrders: CustomerOrdersService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    const profileId = await this.customerAuth.requireActiveProfileId(user);
    return { orders: await this.customerOrders.list(profileId) };
  }

  @Get(':orderNumber')
  async detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderNumber', new ZodValidationPipe(CustomerOrderNumberSchema)) orderNumber: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    const profileId = await this.customerAuth.requireActiveProfileId(user);
    return this.customerOrders.detail(profileId, orderNumber);
  }

  @Post(':orderNumber/cancel')
  @HttpCode(HttpStatus.OK)
  // Per IP; generous enough for shared mobile-carrier IPs, tight enough to stop scripted loops.
  @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  async cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderNumber', new ZodValidationPipe(CustomerOrderNumberSchema)) orderNumber: string,
    @Body(new ZodValidationPipe(CustomerOrderCancelSchema)) dto: CustomerOrderCancelInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    assertCsrfOrigin({
      origin: header(request, 'origin'),
      referer: header(request, 'referer'),
      secFetchSite: header(request, 'sec-fetch-site'),
      allowedOrigins: parseAllowedOrigins(),
    });
    reply.header('Cache-Control', 'no-store');
    const profileId = await this.customerAuth.requireActiveProfileId(user);
    return this.customerOrders.cancel(profileId, orderNumber, dto.reason);
  }
}
