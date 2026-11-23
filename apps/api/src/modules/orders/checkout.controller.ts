import {
  Controller,
  Post,
  Body,
  Req,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { Throttle } from '@nestjs/throttler';
import { CheckoutService } from './checkout.service';
import { Public } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CreateOrderDtoSchema, type CreateOrderDto } from '@ruvlora/shared';

@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post('cod')
  @Public()
  @Throttle({ checkout: { limit: 3, ttl: 900000 } }) // 3 orders per 15 minutes limit
  async placeCodOrder(
    @Body(new ZodValidationPipe(CreateOrderDtoSchema)) dto: CreateOrderDto,
    @Req() req: FastifyRequest,
  ) {
    const clientIp =
      (req.headers['cf-connecting-ip'] as string) ||
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      '127.0.0.1';

    const userAgent = req.headers['user-agent'];

    return this.checkoutService.processCodCheckout(dto, clientIp, userAgent);
  }
}
