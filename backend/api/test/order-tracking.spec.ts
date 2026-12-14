import { NotFoundException } from '@nestjs/common';
import type { MetaPurchaseService } from '../src/modules/orders/meta-purchase.service';
import { CheckoutService } from '../src/modules/orders/checkout.service';
import {
  isValidOrderTrackingToken,
  orderTrackingToken,
} from '../src/modules/orders/order-tracking';
import type { OrdersRepository } from '../src/modules/orders/orders.repository';
import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';

const ORDER = 'RL-20261210-AB12';

describe('order tracking key', () => {
  const original = process.env.AUTH_JWT_SECRET;
  beforeAll(() => {
    process.env.AUTH_JWT_SECRET = 'x'.repeat(40);
  });
  afterAll(() => {
    process.env.AUTH_JWT_SECRET = original;
  });

  it('is stable for one order, different for another, and verifies only for its order', () => {
    const token = orderTrackingToken(ORDER)!;
    expect(token).toBe(orderTrackingToken(ORDER));
    expect(token).not.toBe(orderTrackingToken('RL-20261210-AB13'));
    expect(isValidOrderTrackingToken(ORDER, token)).toBe(true);
    expect(isValidOrderTrackingToken('RL-20261210-AB13', token)).toBe(false);
    expect(isValidOrderTrackingToken(ORDER, `${token.slice(0, -1)}x`)).toBe(false);
    expect(isValidOrderTrackingToken(ORDER, 'short')).toBe(false);
  });

  it('gives no key and accepts none when the server secret is missing', () => {
    delete process.env.AUTH_JWT_SECRET;
    expect(orderTrackingToken(ORDER)).toBeNull();
    expect(isValidOrderTrackingToken(ORDER, 'y'.repeat(43))).toBe(false);
    process.env.AUTH_JWT_SECRET = 'x'.repeat(40);
  });
});

describe('CheckoutService.trackOrder', () => {
  beforeAll(() => {
    process.env.AUTH_JWT_SECRET = 'x'.repeat(40);
  });

  const build = (row: unknown) => {
    const repo = { findOrderStatus: jest.fn().mockResolvedValue(row) };
    const service = new CheckoutService(
      {} as AntiFraudService,
      repo as unknown as OrdersRepository,
      {} as FraudCheckService,
      {} as MetaPurchaseService,
    );
    return { service, repo };
  };

  it('returns only the live status for a valid key', async () => {
    const updatedAt = new Date('2026-12-10T08:00:00Z');
    const { service } = build({ status: 'shipped', updatedAt });
    await expect(
      service.trackOrder({ orderNumber: ORDER, token: orderTrackingToken(ORDER)! }),
    ).resolves.toEqual({
      orderNumber: ORDER,
      status: 'shipped',
      updatedAt: updatedAt.toISOString(),
    });
  });

  it('answers "not found" for a wrong key without reading the database', async () => {
    const { service, repo } = build({ status: 'shipped', updatedAt: new Date() });
    await expect(
      service.trackOrder({ orderNumber: ORDER, token: 'z'.repeat(43) }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.findOrderStatus).not.toHaveBeenCalled();
  });

  it('answers the same "not found" for a missing or trashed order', async () => {
    const { service } = build(null);
    await expect(
      service.trackOrder({ orderNumber: ORDER, token: orderTrackingToken(ORDER)! }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
