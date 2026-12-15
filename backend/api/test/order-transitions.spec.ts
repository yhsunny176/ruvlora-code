import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { AdminOrderDetailSchema } from '@ruvlora/shared';
import { OrdersService } from '../src/modules/orders/orders.service';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import {
  toAdminOrderDetail,
  type AdminOrderDetailRows,
} from '../src/modules/orders/orders-admin.mappers';
import { db } from '../src/database';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;

describe('order transitions use the shared state machine', () => {
  const service = new OrdersService(
    {} as OrdersRepository,
    {} as AntiFraudService,
    {} as FraudCheckService,
  );

  it('rejects an unknown status with 409 Conflict', () => {
    expect(() => service.validateTransition('pending', 'lost')).toThrow(ConflictException);
    expect(() => service.validateTransition('lost', 'pending')).toThrow(ConflictException);
  });

  it('rejects a repeated cancel or return with 409, so stock is restored only once', () => {
    expect(() => service.validateTransition('cancelled', 'cancelled')).toThrow(ConflictException);
    expect(() => service.validateTransition('returned', 'returned')).toThrow(ConflictException);
  });

  it('allows any status to move to any other status', () => {
    expect(() => service.validateTransition('pending', 'delivered')).not.toThrow();
    expect(() => service.validateTransition('delivered', 'processing')).not.toThrow();
    expect(() => service.validateTransition('cancelled', 'pending')).not.toThrow();
    expect(() => service.validateTransition('pending', 'confirmed')).not.toThrow();
    expect(() => service.validateTransition('shipped', 'returned')).not.toThrow();
    expect(() => service.validateTransition('delivered', 'returned')).not.toThrow();
  });
});

const createdAt = new Date('2026-11-30T04:00:00.000Z');

const rows: AdminOrderDetailRows = {
  order: {
    id: id(1),
    orderNumber: 'RL-20261130-AB12',
    customerName: 'Rahim Uddin',
    customerEmail: 'rahim@example.com',
    customerPhone: '01712345678',
    deliveryAddress: 'House 1, Road 2',
    deliveryCity: 'Dhanmondi',
    deliveryZoneId: id(2),
    deliveryCharge: '70.00',
    subtotalAmount: '7000.00',
    discountAmount: '100.00',
    totalAmount: '6970.00',
    paymentMethod: 'COD',
    status: 'confirmed',
    source: 'phone',
    createdByAdminId: id(9),
    cancelReason: null,
    adminNotes: 'call after 6pm',
    courierNotes: null,
    ipAddress: null,
    turnstileVerified: false,
    createdAt,
    updatedAt: createdAt,
  },
  zone: { id: id(2), name: 'Inside Dhaka', charge: '70.00' },
  createdByName: 'Sani',
  items: [
    {
      id: id(3),
      variantId: id(4),
      productName: 'Rayhaan Lion',
      variantLabel: '100 ml · Tester',
      variantVolumeMl: 100,
      sku: 'RL-100-T',
      unitPrice: '2250.00',
      originalUnitPrice: '2500.00',
      quantity: 2,
      totalPrice: '4500.00',
      image: 'https://media.example.com/rayhaan-lion.webp',
    },
    {
      id: id(5),
      variantId: id(6),
      productName: 'Old order item',
      variantLabel: null,
      variantVolumeMl: 50,
      sku: 'OLD-50',
      unitPrice: '2500.00',
      originalUnitPrice: null,
      quantity: 1,
      totalPrice: '2500.00',
      image: null,
    },
  ],
  history: [
    {
      id: id(7),
      fromStatus: 'pending',
      toStatus: 'confirmed',
      note: 'Confirmed on phone',
      changedByAdminId: id(9),
      changedByName: 'Sani',
      createdAt,
    },
  ],
  phoneStatusCounts: [
    { status: 'confirmed', count: 1 },
    { status: 'delivered', count: 3 },
    { status: 'returned', count: 1 },
  ],
};

describe('toAdminOrderDetail', () => {
  it('builds a detail that matches the shared schema', () => {
    const detail = AdminOrderDetailSchema.parse(toAdminOrderDetail(rows));
    expect(detail).toMatchObject({
      shippingMethod: 'Inside Dhaka',
      zone: { name: 'Inside Dhaka', charge: 70 },
      source: 'phone',
      createdBy: { id: id(9), name: 'Sani' },
      totalQuantity: 3,
      itemCount: 2,
      discountTotal: 600,
      phoneHistory: { total: 5, delivered: 3, returned: 1, cancelled: 0 },
    });
    expect(detail.items[0]).toMatchObject({
      unitPrice: 2250,
      originalUnitPrice: 2500,
      image: 'https://media.example.com/rayhaan-lion.webp',
    });
    expect(detail.items[1]?.image).toBeNull();
    expect(detail.statusHistory[0]?.changedByName).toBe('Sani');
  });

  it('marks gift lines, lists them last and keeps their worth out of the discount', () => {
    const gift = {
      ...rows.items[0]!,
      id: id(8),
      unitPrice: '0.00',
      totalPrice: '0.00',
      quantity: 1,
      isGift: true,
    };
    const detail = AdminOrderDetailSchema.parse(
      toAdminOrderDetail({ ...rows, items: [gift, ...rows.items] }),
    );
    expect(detail.items.map((i) => i.isGift)).toEqual([false, false, true]);
    expect(detail.items[2]).toMatchObject({ unitPrice: 0, originalUnitPrice: 2500 });
    expect(detail.discountTotal).toBe(600);
    expect(detail.totalQuantity).toBe(4);
  });

  it('falls back to the volume when an old item has no label, and handles no zone/creator', () => {
    const detail = toAdminOrderDetail({
      ...rows,
      order: { ...rows.order, createdByAdminId: null, deliveryZoneId: null },
      zone: null,
      createdByName: null,
    });
    expect(detail.items[1]?.variantLabel).toBe('50 ml');
    expect(detail.items[1]?.originalUnitPrice).toBeNull();
    expect(detail.zone).toBeNull();
    expect(detail.shippingMethod).toBeNull();
    expect(detail.createdBy).toBeNull();
  });

  it('returns a stored old label unchanged (labels are never rebuilt)', () => {
    const detail = toAdminOrderDetail({
      ...rows,
      items: [{ ...rows.items[0]!, variantLabel: '10 ml · Travel Decant', variantVolumeMl: 10 }],
    });
    expect(detail.items[0]?.variantLabel).toBe('10 ml · Travel Decant');
  });

  it('labels a customer self-cancel as "Customer" and leaves other no-admin entries alone', () => {
    const entry = {
      id: id(8),
      fromStatus: 'pending',
      changedByAdminId: null,
      changedByName: null,
      createdAt,
    };
    const detail = toAdminOrderDetail({
      ...rows,
      history: [
        { ...entry, toStatus: 'cancelled', note: 'Cancelled by customer: wrong size' },
        { ...entry, toStatus: 'cancelled', note: 'Cancelled after no answer' },
      ],
    });
    expect(detail.statusHistory.map((h) => h.changedByName)).toEqual(['Customer', null]);
  });
});

describe('OrdersRepository.updateOrderNotes', () => {
  afterEach(() => jest.restoreAllMocks());

  const mockUpdate = (returned: unknown[]) => {
    const set = jest.fn(() => ({
      where: () => ({ returning: () => Promise.resolve(returned) }),
    }));
    jest.spyOn(db, 'update').mockImplementation((() => ({ set })) as never);
    return set;
  };

  it('updates only the provided note fields', async () => {
    const set = mockUpdate([{ id: id(1), adminNotes: 'x', courierNotes: 'fragile' }]);
    const result = await new OrdersRepository().updateOrderNotes(id(1), {
      courierNotes: 'fragile',
    });
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ courierNotes: 'fragile', updatedAt: expect.any(Date) }),
    );
    expect(set.mock.calls[0]).not.toEqual([expect.objectContaining({ adminNotes: undefined })]);
    expect(result).toEqual({ id: id(1), adminNotes: 'x', courierNotes: 'fragile' });
  });

  it('returns 404 for an unknown order', async () => {
    mockUpdate([]);
    await expect(
      new OrdersRepository().updateOrderNotes(id(1), { adminNotes: null }),
    ).rejects.toThrow(NotFoundException);
  });
});
