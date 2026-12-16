import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { WishlistMergeSchema, WishlistProductIdSchema, type WishlistMerge } from '@ruvlora/shared';
import { parseAllowedOrigins } from '../../config/cors.config';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthGuard } from '../auth/auth.guard';
import { assertCsrfOrigin } from '../auth/auth-cookies.util';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { AuthScope, CurrentUser, type AuthenticatedUser } from '../auth/roles.decorator';
import { WishlistService } from './wishlist.service';

function header(request: FastifyRequest, name: string): string | undefined {
  const value = request.headers[name];
  return typeof value === 'string' ? value : undefined;
}

const productIdPipe = new ZodValidationPipe(WishlistProductIdSchema);
const mergePipe = new ZodValidationPipe(WishlistMergeSchema);

/** Wishlist of the signed-in storefront account; every response is the full id list, newest first. */
@Controller('account/wishlist')
@UseGuards(AuthGuard)
@AuthScope('web')
@Throttle({ default: { limit: 120, ttl: 600_000 } })
export class WishlistController {
  constructor(
    private readonly customerAuth: CustomerAuthService,
    private readonly wishlist: WishlistService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    return { productIds: await this.wishlist.list(await this.profileId(user)) };
  }

  @Put(':productId')
  async add(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', productIdPipe) productId: string,
    @Req() req: FastifyRequest,
  ) {
    return { productIds: await this.wishlist.add(await this.writer(user, req), productId) };
  }

  @Delete(':productId')
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', productIdPipe) productId: string,
    @Req() req: FastifyRequest,
  ) {
    return { productIds: await this.wishlist.remove(await this.writer(user, req), productId) };
  }

  @Post('merge')
  @HttpCode(HttpStatus.OK)
  async merge(
    @CurrentUser() user: AuthenticatedUser,
    @Body(mergePipe) dto: WishlistMerge,
    @Req() req: FastifyRequest,
  ) {
    return { productIds: await this.wishlist.merge(await this.writer(user, req), dto.productIds) };
  }

  private profileId(user: AuthenticatedUser): Promise<string> {
    return this.customerAuth.requireActiveProfileId(user);
  }

  /** Writes are cookie-authenticated, so they also need a same-site origin. */
  private writer(user: AuthenticatedUser, req: FastifyRequest): Promise<string> {
    assertCsrfOrigin({
      origin: header(req, 'origin'),
      referer: header(req, 'referer'),
      secFetchSite: header(req, 'sec-fetch-site'),
      allowedOrigins: parseAllowedOrigins(),
    });
    return this.profileId(user);
  }
}
