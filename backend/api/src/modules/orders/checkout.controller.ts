import { Controller, Post, Body, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { Throttle } from '@nestjs/throttler';
import { CheckoutService } from './checkout.service';
import { Public } from '../auth/roles.decorator';
import { AuthService } from '../auth/auth.service';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { readScopedAuthCookie, verifyCsrfOrigin } from '../auth/auth-cookies.util';
import { parseAllowedOrigins } from '../../config/cors.config';
import { clientIp } from '../../common/client-ip';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CreateOrderDtoSchema, type CreateOrderDto } from '@ruvlora/shared';

function header(request: FastifyRequest, name: string): string | undefined {
  const value = request.headers[name];
  return typeof value === 'string' ? value : undefined;
}

@Controller('checkout')
export class CheckoutController {
  constructor(
    private readonly checkoutService: CheckoutService,
    private readonly authService: AuthService,
    private readonly customerAuthService: CustomerAuthService,
  ) {}

  @Post('cod')
  @Public()
  @Throttle({ default: { limit: 3, ttl: 900000 } }) // 3 orders per 15 minutes limit
  async placeCodOrder(
    @Body(new ZodValidationPipe(CreateOrderDtoSchema)) dto: CreateOrderDto,
    @Req() req: FastifyRequest,
  ) {
    return this.checkoutService.processCodCheckout(
      dto,
      clientIp(req),
      req.headers['user-agent'],
      await this.signedInProfileId(req),
    );
  }

  /**
   * The storefront account placing the order, so it shows in "My Orders". Best effort: a missing,
   * expired or revoked session, an unverified account or a cross-site request all fall back to a
   * guest order instead of failing checkout.
   */
  private async signedInProfileId(req: FastifyRequest): Promise<string | null> {
    const token = readScopedAuthCookie(header(req, 'cookie'), 'web', 'access');
    if (!token) return null;
    const sameSite = verifyCsrfOrigin({
      origin: header(req, 'origin'),
      referer: header(req, 'referer'),
      secFetchSite: header(req, 'sec-fetch-site'),
      allowedOrigins: parseAllowedOrigins(),
    });
    if (!sameSite) return null;
    try {
      const user = await this.authService.verifyToken(token, 'web');
      return await this.customerAuthService.requireActiveProfileId(user);
    } catch {
      return null;
    }
  }
}
