import { describe, expect, it } from 'vitest';
import type { AdminOrderDetail, AdminVariantSearchItem } from '@ruvlora/shared';
import { buildOrderEditRequests, draftFromOrder } from '@/lib/order-edit';
import { toDateTimeLocal } from '@/lib/order-date';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;
const zones = [
  { id: id(30), name: 'Inside Dhaka', charge: '80.00', isActive: true },
  { id: id(31), name: 'Outside Dhaka', charge: '150.00', isActive: true },
];

const order: AdminOrderDetail = {
  id: id(1),
  orderNumber: 'RL-1',
  customerName: 'Rahim Uddin',
  customerEmail: null,
  customerPhone: '01712345678',
  itemCount: 1,
  totalQuantity: 2,
  subtotalAmount: 8400,
  discountTotal: 800, // 600 product discount + 200 extra
  deliveryCharge: 80,
  totalAmount: 8280,
  shippingMethod: 'Inside Dhaka',
  status: 'confirmed',
  source: 'phone',
  createdAt: '2026-12-01T04:00:00.000Z',
  updatedAt: '2026-12-01T04:00:00.000Z',
  deliveryAddress: 'House 1',
  deliveryCity: 'Dhanmondi',
  deliveryDistrict: 'Dhaka',
  zone: { id: id(30), name: 'Inside Dhaka', charge: 80 },
  paymentMethod: 'COD',
  cancelReason: null,
  adminNotes: 'Call after 6pm',
  courierNotes: null,
  ipAddress: null,
  turnstileVerified: false,
  createdBy: null,
  items: [
    {
      id: id(2),
      variantId: id(10),
      productName: 'Lattafa Khamrah Qahwa',
      variantLabel: '100 ml',
      sku: 'KQ-100',
      volumeMl: 100,
      unitPrice: 4200,
      originalUnitPrice: 4500,
      quantity: 2,
      totalPrice: 8400,
      isGift: false,
      image: null,
    },
  ],
  statusHistory: [],
  phoneHistory: { total: 1, delivered: 0, returned: 0, cancelled: 0 },
};

const current: AdminVariantSearchItem = {
  variantId: id(10),
  productId: id(11),
  productName: 'Lattafa Khamrah Qahwa',
  brandName: 'Lattafa',
  variantLabel: '100 ml',
  sku: 'KQ-100',
  unitPrice: 4300, // price changed since the order
  originalUnitPrice: 4600,
  stock: 5,
  productPublished: true,
  image: null,
};

describe('draftFromOrder', () => {
  const draft = draftFromOrder(order, [current]);

  it('prefills customer, delivery, notes and the current charge', () => {
    expect(draft).toMatchObject({
      customerName: 'Rahim Uddin',
      customerPhone: '01712345678',
      deliveryAddress: 'House 1',
      deliveryCity: 'Dhanmondi',
      deliveryDistrict: 'Dhaka',
      note: 'Call after 6pm',
      courierNote: '',
      deliveryOverride: '80',
    });
  });

  it('keeps the sold price and allows current stock plus the ordered quantity', () => {
    expect(draft.items[0]?.variant).toMatchObject({
      unitPrice: 4200,
      originalUnitPrice: 4500,
      stock: 7,
    });
    expect(draft.items[0]?.quantity).toBe(2);
  });

  it('keeps gift lines marked as gifts', () => {
    const gift = { ...order.items[0]!, id: id(3), unitPrice: 0, totalPrice: 0, isGift: true };
    const withGift = draftFromOrder({ ...order, items: [...order.items, gift] }, [current]);
    expect(withGift.items.map((line) => line.isGift)).toEqual([false, true]);
  });

  it('separates the extra discount from product discounts', () => {
    expect(draft).toMatchObject({ discountType: 'fixed_amount', discountValue: '200' });
  });
});

describe('buildOrderEditRequests', () => {
  const initial = draftFromOrder(order, [current]);

  it('prefills the order date and sends it only when changed', () => {
    const initial = draftFromOrder(order, [current]);
    expect(initial.orderDate).toBe(toDateTimeLocal(new Date(order.createdAt)));
    expect(buildOrderEditRequests(initial, initial, order, zones)).toEqual({ ok: true });

    const earlier = new Date('2026-11-29T05:30:00.000Z');
    const result = buildOrderEditRequests(
      { ...initial, orderDate: toDateTimeLocal(earlier) },
      initial,
      order,
      zones,
    );
    expect(result).toEqual({ ok: true, details: { orderDate: earlier.toISOString() } });
  });

  it('flags a future or empty order date when editing', () => {
    const initial = draftFromOrder(order, [current]);
    const future = buildOrderEditRequests(
      { ...initial, orderDate: '2999-01-01T10:00' },
      initial,
      order,
      zones,
    );
    expect(future.ok === false && future.errors.orderDate).toMatch(/future/);
    const empty = buildOrderEditRequests({ ...initial, orderDate: '' }, initial, order, zones);
    expect(empty.ok === false && empty.errors.orderDate).toBeTruthy();
  });

  it('sends nothing when nothing changed', () => {
    expect(buildOrderEditRequests(initial, initial, order, zones)).toEqual({ ok: true });
  });

  it('sends only the changed details', () => {
    const result = buildOrderEditRequests(
      {
        ...initial,
        customerName: 'Rahim U.',
        courierNote: 'Fragile',
        customerPhone: '+8801712345678',
      },
      initial,
      order,
      zones,
    );
    expect(result).toEqual({
      ok: true,
      details: { customerName: 'Rahim U.', courierNotes: 'Fragile' },
    });
  });

  it('sends items with the discount when products change, and the charge only if edited', () => {
    const result = buildOrderEditRequests(
      { ...initial, items: [{ ...initial.items[0]!, quantity: 3 }] },
      initial,
      order,
      zones,
    );
    expect(result).toEqual({
      ok: true,
      items: {
        items: [{ variantId: id(10), quantity: 3 }],
        discount: { type: 'fixed_amount', value: 200 },
      },
    });
    const withCharge = buildOrderEditRequests(
      { ...initial, deliveryOverride: '0' },
      initial,
      order,
      zones,
    );
    expect(withCharge).toMatchObject({ ok: true, items: { deliveryCharge: 0 } });
  });

  it('sends a district (zone move) with the details', () => {
    expect(
      buildOrderEditRequests({ ...initial, deliveryDistrict: 'Chattogram' }, initial, order, zones),
    ).toEqual({ ok: true, details: { deliveryDistrict: 'Chattogram' } });
  });

  it('does not resend the stored district when it is unchanged', () => {
    expect(buildOrderEditRequests(initial, initial, order, zones)).toEqual({ ok: true });
  });

  it('blocks product changes once shipped and flags bad input', () => {
    const shipped = { ...order, status: 'shipped' as const };
    const blocked = buildOrderEditRequests(
      { ...initial, items: [{ ...initial.items[0]!, quantity: 3 }] },
      initial,
      shipped,
      zones,
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.errors.items).toMatch(/Pending, Confirmed or Processing/);

    const bad = buildOrderEditRequests(
      { ...initial, customerPhone: '123', items: [{ ...initial.items[0]!, quantity: 9 }] },
      initial,
      order,
      zones,
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.errors.customerPhone).toMatch(/Bangladesh mobile/);
      expect(bad.errors.items).toMatch(/only 7 in stock/);
    }
  });
});
