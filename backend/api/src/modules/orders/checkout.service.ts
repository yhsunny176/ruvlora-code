import { Injectable, BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { AntiFraudService } from './anti-fraud.service';
import { OrdersRepository } from './orders.repository';
import { FraudCheckService } from '../fraud-check/fraud-check.service';
import type { CreateOrderDto, OrderTracking, OrderTrackingRequest } from '@ruvlora/shared';
import { isValidOrderTrackingToken, orderTrackingToken } from './order-tracking';
import { MetaPurchaseService, type MetaRequestContext } from './meta-purchase.service';

@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);

  constructor(
    private readonly antiFraudService: AntiFraudService,
    private readonly ordersRepository: OrdersRepository,
    private readonly fraudCheckService: FraudCheckService,
    private readonly metaPurchase: MetaPurchaseService,
  ) {}

  async processCodCheckout(
    dto: CreateOrderDto,
    clientIp: string,
    userAgent?: string,
    placedByProfileId: string | null = null,
    meta: Omit<MetaRequestContext, 'ip' | 'userAgent'> = {},
  ) {
    // 1. Verify Cloudflare Turnstile Token
    const isHuman = await this.antiFraudService.verifyTurnstileToken(dto.turnstileToken, clientIp);

    if (!isHuman) {
      throw new BadRequestException('Security verification failed. Please refresh and try again.');
    }

    // 2. Check Anti-Fraud Phone & IP Blocklist
    await this.antiFraudService.checkBlocklist(dto.customerPhone, clientIp);

    // 3. Execute Atomic Transaction (Row locks + Stock decrement + Order creation + Inventory logging)
    const result = await this.ordersRepository.createAtomicOrder(
      dto,
      clientIp,
      userAgent,
      placedByProfileId,
    );

    this.logger.log(`COD Checkout succeeded for order: ${result.orderNumber}`);
    // Runs after the response; scheduleForOrder never throws.
    this.fraudCheckService.scheduleForOrder(result.orderId);
    // Server Purchase for Meta (DB totals); also runs after the response and never throws.
    this.metaPurchase.scheduleForOrder(result.orderId, { ...meta, ip: clientIp, userAgent });

    // The order is already saved: a failed invoice read must not turn it into an error.
    const invoice = await this.ordersRepository.getInvoiceData(result.orderId).catch((err) => {
      this.logger.warn(`Invoice for ${result.orderNumber} not loaded: ${String(err)}`);
      return null;
    });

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
      invoice,
      trackingToken: orderTrackingToken(result.orderNumber),
      message:
        'Order placed successfully. Our customer support will contact you to verify details before dispatch.',
    };
  }

  /** Live status for the storefront tracker. A wrong key and an unknown order look the same. */
  async trackOrder(dto: OrderTrackingRequest): Promise<OrderTracking> {
    const notFound = () =>
      new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found.' });
    if (!isValidOrderTrackingToken(dto.orderNumber, dto.token)) throw notFound();
    const row = await this.ordersRepository.findOrderStatus(dto.orderNumber);
    if (!row) throw notFound();
    return {
      orderNumber: dto.orderNumber,
      status: row.status as OrderTracking['status'],
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
