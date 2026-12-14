import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  CustomerAddressIdSchema,
  CustomerAddressInputSchema,
  type CustomerAddressInput,
} from '@ruvlora/shared';
import { parseAllowedOrigins } from '../../config/cors.config';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthGuard } from '../auth/auth.guard';
import { assertCsrfOrigin } from '../auth/auth-cookies.util';
import { CustomerAuthService } from '../auth/customer-auth.service';
import { AuthScope, CurrentUser, type AuthenticatedUser } from '../auth/roles.decorator';
import { CustomerAddressesService } from './customer-addresses.service';

function header(request: FastifyRequest, name: string): string | undefined {
  const value = request.headers[name];
  return typeof value === 'string' ? value : undefined;
}

const idPipe = new ZodValidationPipe(CustomerAddressIdSchema);
const bodyPipe = new ZodValidationPipe(CustomerAddressInputSchema);

/** Saved delivery addresses of the signed-in storefront account (checkout autofill). */
@Controller('account/addresses')
@UseGuards(AuthGuard)
@AuthScope('web')
@Throttle({ default: { limit: 60, ttl: 600_000 } })
export class CustomerAddressesController {
  constructor(
    private readonly customerAuth: CustomerAuthService,
    private readonly addresses: CustomerAddressesService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.header('Cache-Control', 'no-store');
    return { addresses: await this.addresses.list(await this.profileId(user)) };
  }

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(bodyPipe) dto: CustomerAddressInput,
    @Req() req: FastifyRequest,
  ) {
    return this.addresses.create(await this.writer(user, req), dto);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idPipe) id: string,
    @Body(bodyPipe) dto: CustomerAddressInput,
    @Req() req: FastifyRequest,
  ) {
    return this.addresses.update(await this.writer(user, req), id, dto);
  }

  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idPipe) id: string,
    @Req() req: FastifyRequest,
  ) {
    return this.addresses.remove(await this.writer(user, req), id);
  }

  @Post(':id/default')
  @HttpCode(HttpStatus.OK)
  async setDefault(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', idPipe) id: string,
    @Req() req: FastifyRequest,
  ) {
    return { addresses: await this.addresses.setDefault(await this.writer(user, req), id) };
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
