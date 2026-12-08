import { Controller, Post, Body, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { Throttle } from '@nestjs/throttler';
import { CheckoutService } from './checkout.service';
import { Public } from '../auth/roles.decorator';
import { clientIp } from '../../common/client-ip';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CreateOrderDtoSchema, type CreateOrderDto } from '@ruvlora/shared';

@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post('cod')
  @Public()
  @Throttle({ default: { limit: 3, ttl: 900000 } }) // 3 orders per 15 minutes limit
  async placeCodOrder(
    @Body(new ZodValidationPipe(CreateOrderDtoSchema)) dto: CreateOrderDto,
    @Req() req: FastifyRequest,
  ) {
    return this.checkoutService.processCodCheckout(dto, clientIp(req), req.headers['user-agent']);
  }
}
