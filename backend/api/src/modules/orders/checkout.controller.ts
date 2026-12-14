import { Controller, Post, Body, Req, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { Throttle } from '@nestjs/throttler';
import { CheckoutService } from './checkout.service';
import { CustomerAddressesService } from './customer-addresses.service';
import { Public } from '../auth/roles.decorator';
import { AuthService } from '../auth/auth.service';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { readScopedAuthCookie, verifyCsrfOrigin } from '../auth/auth-cookies.util';
import { parseAllowedOrigins } from '../../config/cors.config';
import { clientIp } from '../../common/client-ip';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  CreateOrderDtoSchema,
  OrderTrackingRequestSchema,
  type CreateOrderDto,
  type OrderTrackingRequest,
} from '@ruvlora/shared';

function header(request: FastifyRequest, name: string): string | undefined {
  const value = request.headers[name];
  return typeof value === 'string' ? value : undefined;
}

@Controller('checkout')
export class CheckoutController {
  private readonly logger = new Logger(CheckoutController.name);

  constructor(
    private readonly checkoutService: CheckoutService,
    private readonly authService: AuthService,
    private readonly customerAuthService: CustomerAuthService,
    private readonly customerAddresses: CustomerAddressesService,
  ) {}

  @Post('cod')
  @Public()
  @Throttle({ default: { limit: 3, ttl: 900000 } }) // 3 orders per 15 minutes limit
  async placeCodOrder(
    @Body(new ZodValidationPipe(CreateOrderDtoSchema)) dto: CreateOrderDto,
    @Req() req: FastifyRequest,
  ) {
    const profileId = await this.signedInProfileId(req);
    const result = await this.checkoutService.processCodCheckout(
      dto,
      clientIp(req),
      req.headers['user-agent'],
      profileId,
      { cookie: header(req, 'cookie'), referer: header(req, 'referer') },
    );
    if (profileId) {
      const city = dto.deliveryCity.trim();
      const street = dto.deliveryAddress.trim();
      // The storefront sends "street, thana, district" as the order line; save only the street.
      const suffix = `, ${city}, ${dto.deliveryDistrict}`;
      const address = street.toLowerCase().endsWith(suffix.toLowerCase())
        ? street.slice(0, -suffix.length).trim()
        : street;
      // The order is placed; a failed address save must not turn it into an error.
      await this.customerAddresses
        .rememberFromOrder(profileId, {
          label: null,
          district: dto.deliveryDistrict,
          city,
          address,
        })
        .catch((err) => this.logger.warn(`Address not saved for ${profileId}: ${String(err)}`));
    }
    return result;
  }

  /** Live order status for the storefront tracker (polled every ~10 s while the page is open). */
  @Post('track')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  trackOrder(@Body(new ZodValidationPipe(OrderTrackingRequestSchema)) dto: OrderTrackingRequest) {
    return this.checkoutService.trackOrder(dto);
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
