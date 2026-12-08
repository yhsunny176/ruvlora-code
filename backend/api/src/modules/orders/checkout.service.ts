import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { AntiFraudService } from './anti-fraud.service';
import { OrdersRepository } from './orders.repository';
import { FraudCheckService } from '../fraud-check/fraud-check.service';
import type { CreateOrderDto } from '@ruvlora/shared';

@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);

  constructor(
    private readonly antiFraudService: AntiFraudService,
    private readonly ordersRepository: OrdersRepository,
    private readonly fraudCheckService: FraudCheckService,
  ) {}

  async processCodCheckout(dto: CreateOrderDto, clientIp: string, userAgent?: string) {
    // 1. Verify Cloudflare Turnstile Token
    const isHuman = await this.antiFraudService.verifyTurnstileToken(dto.turnstileToken, clientIp);

    if (!isHuman) {
      throw new BadRequestException('Security verification failed. Please refresh and try again.');
    }

    // 2. Check Anti-Fraud Phone & IP Blocklist
    await this.antiFraudService.checkBlocklist(dto.customerPhone, clientIp);

    // 3. Execute Atomic Transaction (Row locks + Stock decrement + Order creation + Inventory logging)
    const result = await this.ordersRepository.createAtomicOrder(dto, clientIp, userAgent);

    this.logger.log(`COD Checkout succeeded for order: ${result.orderNumber}`);
    // The order is committed; a fraud-check problem must never fail or slow the checkout.
    try {
      this.fraudCheckService.scheduleForOrder(result.orderId);
    } catch (error) {
      this.logger.error(`Fraud check not scheduled for ${result.orderNumber}: ${String(error)}`);
    }

    return {
      success: true,
      orderNumber: result.orderNumber,
      status: result.status,
      currency: 'BDT',
      paymentMethod: 'COD',
      breakdown: {
        subtotal: result.subtotalAmount,
        discount: result.discountAmount,
        deliveryCharge: result.deliveryCharge,
        total: result.totalAmount,
      },
      message:
        'Order placed successfully. Our customer support will contact you to verify details before dispatch.',
    };
  }
}
