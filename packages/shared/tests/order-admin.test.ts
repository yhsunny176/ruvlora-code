import { describe, it, expect } from 'vitest';
import {
  AdminOrderDetailSchema,
  AdminOrderListQuerySchema,
  AdminOrderListResponseSchema,
  AdminOrderNotesSchema,
  AdminReturnsSummaryQuerySchema,
  OrderSourceEnum,
  buildOrderVariantLabel,
  ProductVariantTypeEnum,
  VARIANT_TYPE_LABELS,
  VARIANT_TYPE_SHORT_LABELS,
  AdminOrderBulkStatusSchema,
  UpdateOrderStatusDtoSchema,
  defaultOrderStatusNote,
  isValidOrderTransition,
  nextOrderStatuses,
  orderStatusHoldsStock,
} from '../src';

const uuid = '123e4567-e89b-12d3-a456-426614174000';

describe('order status transitions', () => {
  it('lets an order move from any status to any other status', () => {
    expect(nextOrderStatuses('pending')).toEqual([
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'returned',
      'cancelled',
    ]);
    expect(nextOrderStatuses('cancelled')).toEqual([
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'returned',
    ]);
    expect(nextOrderStatuses('delivered')).not.toContain('delivered');
  });

  it('returns no next states for an unknown status', () => {
    expect(nextOrderStatuses('lost')).toEqual([]);
  });

  it('validates a transition', () => {
    expect(isValidOrderTransition('pending', 'delivered')).toBe(true);
    expect(isValidOrderTransition('cancelled', 'processing')).toBe(true);
    expect(isValidOrderTransition('shipped', 'shipped')).toBe(false);
    expect(isValidOrderTransition('nope', 'pending')).toBe(false);
    expect(isValidOrderTransition('pending', 'lost')).toBe(false);
  });

  it('knows which statuses keep the items out of stock', () => {
    expect(orderStatusHoldsStock('processing')).toBe(true);
    expect(orderStatusHoldsStock('delivered')).toBe(true);
    expect(orderStatusHoldsStock('cancelled')).toBe(false);
    expect(orderStatusHoldsStock('returned')).toBe(false);
  });

  it('writes a default note for routine changes', () => {
    expect(defaultOrderStatusNote('processing')).toBe('Marked as Processing');
    expect(defaultOrderStatusNote('shipped')).toBe('Marked as Shipped');
  });
});

describe('UpdateOrderStatusDtoSchema', () => {
  it('makes the note optional for routine changes', () => {
    expect(UpdateOrderStatusDtoSchema.safeParse({ status: 'processing' }).success).toBe(true);
    expect(UpdateOrderStatusDtoSchema.safeParse({ status: 'shipped', note: '  ' }).success).toBe(
      true,
    );
  });

  it('still needs a reason to cancel or return', () => {
    expect(UpdateOrderStatusDtoSchema.safeParse({ status: 'cancelled' }).success).toBe(false);
    expect(UpdateOrderStatusDtoSchema.safeParse({ status: 'returned', note: 'x' }).success).toBe(
      false,
    );
    expect(
      UpdateOrderStatusDtoSchema.safeParse({ status: 'cancelled', note: 'Customer changed mind' })
        .success,
    ).toBe(true);
  });
});

describe('AdminOrderBulkStatusSchema', () => {
  it('takes several ids, a status and the same reason rules', () => {
    const ok = AdminOrderBulkStatusSchema.parse({ ids: [uuid, uuid], status: 'delivered' });
    expect(ok.ids).toEqual([uuid]);
    expect(AdminOrderBulkStatusSchema.safeParse({ ids: [uuid], status: 'cancelled' }).success).toBe(
      false,
    );
    expect(AdminOrderBulkStatusSchema.safeParse({ ids: [], status: 'shipped' }).success).toBe(
      false,
    );
  });
});

describe('OrderSourceEnum', () => {
  it('accepts storefront and manual sources', () => {
    for (const s of ['web', 'phone', 'whatsapp', 'facebook', 'instagram', 'walk_in', 'other']) {
      expect(OrderSourceEnum.safeParse(s).success).toBe(true);
    }
    expect(OrderSourceEnum.safeParse('email').success).toBe(false);
  });
});

describe('AdminOrderListQuerySchema', () => {
  it('applies defaults for an empty query', () => {
    expect(AdminOrderListQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      sort: 'newest',
      view: 'active',
    });
    expect(AdminOrderListQuerySchema.parse({ view: 'trash' }).view).toBe('trash');
    expect(AdminOrderListQuerySchema.safeParse({ view: 'deleted' }).success).toBe(false);
  });

  it('coerces URL strings and drops a blank search', () => {
    const parsed = AdminOrderListQuerySchema.parse({ page: '3', limit: '50', q: '   ' });
    expect(parsed.page).toBe(3);
    expect(parsed.limit).toBe(50);
    expect(parsed.q).toBeUndefined();
  });

  it('accepts a comma-separated or repeated status list and removes duplicates', () => {
    expect(AdminOrderListQuerySchema.parse({ status: 'cancelled,returned' }).status).toEqual([
      'cancelled',
      'returned',
    ]);
    expect(
      AdminOrderListQuerySchema.parse({ status: ['pending', 'pending', 'confirmed'] }).status,
    ).toEqual(['pending', 'confirmed']);
  });

  it('rejects an unknown status', () => {
    expect(AdminOrderListQuerySchema.safeParse({ status: 'pending,lost' }).success).toBe(false);
  });

  it('accepts a date range and rejects from after to', () => {
    expect(
      AdminOrderListQuerySchema.safeParse({ from: '2026-11-01', to: '2026-11-30' }).success,
    ).toBe(true);
    expect(
      AdminOrderListQuerySchema.safeParse({ from: '2026-12-01', to: '2026-11-30' }).success,
    ).toBe(false);
    expect(AdminOrderListQuerySchema.safeParse({ from: '30/11/2026' }).success).toBe(false);
  });

  it('rejects a bad zone id, a limit over 100 and an unknown sort', () => {
    expect(AdminOrderListQuerySchema.safeParse({ zoneId: 'x' }).success).toBe(false);
    expect(AdminOrderListQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
    expect(AdminOrderListQuerySchema.safeParse({ sort: 'random' }).success).toBe(false);
  });
});

const listItem = {
  id: uuid,
  orderNumber: 'RV-20261130-0001',
  customerName: 'Rahim Uddin',
  customerEmail: null,
  customerPhone: '01712345678',
  items: [{ productName: 'Rayhaan Lion', variantLabel: '100 ml', quantity: 2 }],
  itemCount: 1,
  totalQuantity: 2,
  subtotalAmount: 5000,
  discountTotal: 250,
  deliveryCharge: 70,
  totalAmount: 4820,
  shippingMethod: 'Inside Dhaka',
  status: 'pending',
  source: 'web',
  createdAt: '2026-11-30T10:00:00.000Z',
};

describe('AdminOrderListResponseSchema', () => {
  it('parses a list response with status counts', () => {
    const parsed = AdminOrderListResponseSchema.parse({
      items: [listItem],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      statusCounts: {
        all: 1,
        pending: 1,
        confirmed: 0,
        processing: 0,
        shipped: 0,
        delivered: 0,
        returned: 0,
        cancelled: 0,
      },
    });
    expect(parsed.items[0]?.shippingMethod).toBe('Inside Dhaka');
  });

  it('allows an order without a zone (shipping method null)', () => {
    const parsed = AdminOrderListResponseSchema.shape.items.element.parse({
      ...listItem,
      shippingMethod: null,
    });
    expect(parsed.shippingMethod).toBeNull();
  });
});

describe('AdminOrderDetailSchema', () => {
  it('parses a full order detail', () => {
    const { items: _summary, ...rest } = listItem;
    const parsed = AdminOrderDetailSchema.parse({
      ...rest,
      deliveryAddress: 'House 1, Road 2, Dhanmondi',
      deliveryCity: 'Dhanmondi',
      deliveryDistrict: 'Dhaka',
      zone: { id: uuid, name: 'Inside Dhaka', charge: 70 },
      paymentMethod: 'COD',
      cancelReason: null,
      adminNotes: null,
      courierNotes: null,
      ipAddress: '127.0.0.1',
      turnstileVerified: true,
      createdBy: null,
      updatedAt: '2026-11-30T10:00:00.000Z',
      items: [
        {
          id: uuid,
          variantId: uuid,
          productName: 'Rayhaan Lion',
          variantLabel: '100 ml',
          sku: 'RL-100',
          volumeMl: 100,
          unitPrice: 2375,
          originalUnitPrice: 2500,
          quantity: 2,
          totalPrice: 4750,
          isGift: false,
          image: null,
        },
      ],
      statusHistory: [
        {
          id: uuid,
          fromStatus: 'pending',
          toStatus: 'pending',
          note: 'Order placed',
          changedByAdminId: null,
          changedByName: null,
          createdAt: '2026-11-30T10:00:00.000Z',
        },
      ],
      phoneHistory: { total: 1, delivered: 0, returned: 0, cancelled: 0 },
    });
    expect(parsed.items[0]?.originalUnitPrice).toBe(2500);
  });
});

describe('AdminOrderNotesSchema', () => {
  it('trims notes and turns blank notes into null', () => {
    expect(
      AdminOrderNotesSchema.parse({ adminNotes: '  call after 6pm ', courierNotes: ' ' }),
    ).toEqual({ adminNotes: 'call after 6pm', courierNotes: null });
  });

  it('requires at least one field and caps length at 500', () => {
    expect(AdminOrderNotesSchema.safeParse({}).success).toBe(false);
    expect(AdminOrderNotesSchema.safeParse({ adminNotes: 'x'.repeat(501) }).success).toBe(false);
  });
});

describe('VARIANT_TYPE_LABELS', () => {
  it('names every variant type, in full and short form', () => {
    for (const type of ProductVariantTypeEnum.options) {
      expect(VARIANT_TYPE_LABELS[type]).toBeTruthy();
      expect(VARIANT_TYPE_SHORT_LABELS[type]).toBeTruthy();
    }
    expect(VARIANT_TYPE_LABELS).toEqual({
      full_presentation: 'Full Presentation',
      tester_unit: 'Tester Unit',
      decant: 'Decant',
    });
    expect(VARIANT_TYPE_SHORT_LABELS).toEqual({
      full_presentation: 'Full Box',
      tester_unit: 'Tester',
      decant: 'Decant',
    });
  });
});

describe('buildOrderVariantLabel', () => {
  it('names the volume and the format, leaving out the default full bottle', () => {
    expect(buildOrderVariantLabel({ volumeMl: 100, variantType: 'full_presentation' })).toBe(
      '100 ml',
    );
    expect(buildOrderVariantLabel({ volumeMl: 100, variantType: 'tester_unit' })).toBe(
      '100 ml · Tester Unit',
    );
    expect(buildOrderVariantLabel({ volumeMl: 10, variantType: 'decant' })).toBe('10 ml · Decant');
  });

  it('falls back to the volume for an unknown or missing type', () => {
    expect(buildOrderVariantLabel({ volumeMl: 50, variantType: null })).toBe('50 ml');
    expect(buildOrderVariantLabel({ volumeMl: 50, variantType: 'gift' })).toBe('50 ml');
  });
});

describe('AdminReturnsSummaryQuerySchema', () => {
  it('accepts an open or inclusive date range', () => {
    expect(AdminReturnsSummaryQuerySchema.parse({})).toEqual({});
    expect(AdminReturnsSummaryQuerySchema.parse({ from: '2026-11-01', to: '2026-11-01' })).toEqual({
      from: '2026-11-01',
      to: '2026-11-01',
    });
  });

  it('rejects a start after the end and non-dates', () => {
    expect(
      AdminReturnsSummaryQuerySchema.safeParse({ from: '2026-11-02', to: '2026-11-01' }).success,
    ).toBe(false);
    expect(AdminReturnsSummaryQuerySchema.safeParse({ from: 'yesterday' }).success).toBe(false);
  });
});
