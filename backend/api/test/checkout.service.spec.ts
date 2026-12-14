import { BadRequestException, ForbiddenException, ConflictException } from '@nestjs/common';
import { orderTrackingToken } from '../src/modules/orders/order-tracking';
import { CheckoutService } from '../src/modules/orders/checkout.service';
import { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import type { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import type { MetaPurchaseService } from '../src/modules/orders/meta-purchase.service';
import type { CreateOrderDto } from '@ruvlora/shared';

describe('CheckoutService', () => {
  let service: CheckoutService;
  let mockAntiFraudService: jest.Mocked<AntiFraudService>;
  let mockOrdersRepository: jest.Mocked<OrdersRepository>;
  let scheduleForOrder: jest.Mock;
  let scheduleMetaPurchase: jest.Mock;

  const validDto: CreateOrderDto = {
    customerName: 'Rahim Khan',
    customerPhone: '01712345678',
    deliveryAddress: 'House 5, Road 2, Dhanmondi',
    deliveryDistrict: 'Dhaka',
    deliveryCity: 'Dhaka',
    deliveryZoneId: '123e4567-e89b-12d3-a456-426614174000',
    items: [{ variantId: '123e4567-e89b-12d3-a456-426614174001', quantity: 1 }],
    turnstileToken: 'test-valid-turnstile-token',
  };

  beforeEach(() => {
    mockAntiFraudService = {
      verifyTurnstileToken: jest.fn().mockResolvedValue(true),
      checkBlocklist: jest.fn().mockResolvedValue(undefined),
    } as any;

    mockOrdersRepository = {
      createAtomicOrder: jest.fn().mockResolvedValue({
        orderId: 'order-123',
        orderNumber: 'RL-20261123-ABCD',
        status: 'pending',
        subtotalAmount: 14500,
        discountAmount: 0,
        deliveryCharge: 80,
        totalAmount: 14580,
      }),
      getInvoiceData: jest.fn().mockResolvedValue({ orderNumber: 'RL-20261123-ABCD' }),
    } as any;

    scheduleForOrder = jest.fn();
    scheduleMetaPurchase = jest.fn();
    service = new CheckoutService(
      mockAntiFraudService,
      mockOrdersRepository,
      { scheduleForOrder } as unknown as FraudCheckService,
      { scheduleForOrder: scheduleMetaPurchase } as unknown as MetaPurchaseService,
    );
  });

  it('should throw BadRequestException if Turnstile verification fails', async () => {
    mockAntiFraudService.verifyTurnstileToken.mockResolvedValue(false);

    await expect(service.processCodCheckout(validDto, '127.0.0.1')).rejects.toThrow(
      BadRequestException,
    );

    expect(mockOrdersRepository.createAtomicOrder).not.toHaveBeenCalled();
  });

  it('should throw ForbiddenException if phone or IP is on the blocklist', async () => {
    mockAntiFraudService.checkBlocklist.mockRejectedValue(
      new ForbiddenException(
        'Order cannot be placed: Phone blocklisted for repeated COD non-collection',
      ),
    );

    await expect(service.processCodCheckout(validDto, '127.0.0.1')).rejects.toThrow(
      ForbiddenException,
    );

    expect(mockOrdersRepository.createAtomicOrder).not.toHaveBeenCalled();
  });

  it('should propagate ConflictException if stock is insufficient during transaction', async () => {
    mockOrdersRepository.createAtomicOrder.mockRejectedValue(
      new ConflictException('Insufficient stock for requested variant'),
    );

    await expect(service.processCodCheckout(validDto, '127.0.0.1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('should complete checkout successfully and return order breakdown', async () => {
    const result = await service.processCodCheckout(validDto, '127.0.0.1');

    expect(result.success).toBe(true);
    expect(result.orderNumber).toBe('RL-20261123-ABCD');
    expect(result.status).toBe('pending');
    expect(result.currency).toBe('BDT');
    expect(result.paymentMethod).toBe('COD');
    expect(result.breakdown.total).toBe(14580);
    expect(mockOrdersRepository.createAtomicOrder).toHaveBeenCalledTimes(1);
  });

  it('returns the invoice for the new order, loaded the same way the admin invoice is', async () => {
    const result = await service.processCodCheckout(validDto, '127.0.0.1');

    expect(mockOrdersRepository.getInvoiceData).toHaveBeenCalledWith('order-123');
    expect(result.invoice).toEqual({ orderNumber: 'RL-20261123-ABCD' });
  });

  it('returns a tracking key for the new order', async () => {
    process.env.AUTH_JWT_SECRET = 'x'.repeat(40);
    const result = await service.processCodCheckout(validDto, '127.0.0.1');
    expect(result.trackingToken).toBe(orderTrackingToken('RL-20261123-ABCD'));
  });

  it('still confirms a saved order when loading its invoice fails', async () => {
    mockOrdersRepository.getInvoiceData.mockRejectedValue(new Error('db hiccup'));

    const result = await service.processCodCheckout(validDto, '127.0.0.1');

    expect(result.success).toBe(true);
    expect(result.invoice).toBeNull();
  });

  it('schedules exactly one fraud check for the new order', async () => {
    await service.processCodCheckout(validDto, '127.0.0.1');

    expect(scheduleForOrder).toHaveBeenCalledTimes(1);
    expect(scheduleForOrder).toHaveBeenCalledWith('order-123');
  });

  it('does not schedule a check when the order fails', async () => {
    mockOrdersRepository.createAtomicOrder.mockRejectedValue(new ConflictException('No stock'));

    await expect(service.processCodCheckout(validDto, '127.0.0.1')).rejects.toThrow();
    expect(scheduleForOrder).not.toHaveBeenCalled();
    expect(scheduleMetaPurchase).not.toHaveBeenCalled();
  });

  it('schedules one Meta Purchase with the request signals', async () => {
    await service.processCodCheckout(validDto, '203.0.113.9', 'UA', null, {
      cookie: '_fbp=fb.1.1.2',
      referer: 'http://localhost:3000/checkout',
    });

    expect(scheduleMetaPurchase).toHaveBeenCalledTimes(1);
    expect(scheduleMetaPurchase).toHaveBeenCalledWith('order-123', {
      ip: '203.0.113.9',
      userAgent: 'UA',
      cookie: '_fbp=fb.1.1.2',
      referer: 'http://localhost:3000/checkout',
    });
  });

  it('does not wait for the check to finish', async () => {
    scheduleForOrder.mockReturnValue(new Promise(() => undefined));

    await expect(service.processCodCheckout(validDto, '127.0.0.1')).resolves.toMatchObject({
      success: true,
    });
  });
});
