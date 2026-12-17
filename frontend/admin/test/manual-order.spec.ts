import { describe, expect, it } from 'vitest';
import type { AdminCustomerSuggestion, AdminVariantSearchItem } from '@ruvlora/shared';
import {
  buildManualOrderPayload,
  computeManualOrderSummary,
  customerSearchText,
  customerSuggestionPatch,
  emptyManualOrderDraft,
  lineMaxQuantity,
  zoneForDistrict,
  type ManualOrderDraft,
  savedAddressPatch,
} from '@/lib/manual-order';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;

const zones = [
  { id: id(1), name: 'Inside Dhaka', charge: '80.00', isActive: true },
  { id: id(2), name: 'Outside Dhaka', charge: '150.00', isActive: true },
  { id: id(3), name: 'Old Outside Dhaka', charge: '200.00', isActive: false },
  { id: id(4), name: 'Sub Dhaka', charge: '100.00', isActive: true },
];

const variant = (overrides: Partial<AdminVariantSearchItem> = {}): AdminVariantSearchItem => ({
  variantId: id(10),
  productId: id(11),
  productName: 'Lattafa Khamrah Qahwa',
  brandName: 'Lattafa',
  variantLabel: '100 ml',
  sku: 'PRF-LAT-KHQ-100',
  unitPrice: 4200,
  originalUnitPrice: 4500,
  stock: 8,
  productPublished: true,
  image: null,
  ...overrides,
});

const draft = (overrides: Partial<ManualOrderDraft> = {}): ManualOrderDraft => ({
  ...emptyManualOrderDraft(),
  customerName: 'Rahim Uddin',
  customerPhone: '+8801712345678',
  deliveryAddress: 'House 1, Road 2',
  deliveryDistrict: 'Chattogram',
  deliveryCity: 'Agrabad',
  items: [{ variant: variant(), quantity: 2 }],
  orderDate: '2026-12-01T10:30',
  ...overrides,
});

describe('zoneForDistrict', () => {
  it('picks the active zone the address belongs to', () => {
    expect(zoneForDistrict('Dhaka', 'Gulshan', zones)?.id).toBe(id(1));
    expect(zoneForDistrict('Chattogram', 'Agrabad', zones)?.id).toBe(id(2));
    expect(zoneForDistrict('', '', zones)).toBeNull();
  });

  it('picks Sub Dhaka for Savar and for Gazipur', () => {
    expect(zoneForDistrict('Dhaka', 'Savar', zones)?.id).toBe(id(4));
    expect(zoneForDistrict('Gazipur', 'Tongi', zones)?.id).toBe(id(4));
  });
});

describe('computeManualOrderSummary', () => {
  it('matches the server: net prices, product discount, zone charge', () => {
    expect(computeManualOrderSummary(draft(), zones)).toEqual({
      units: 2,
      subtotal: 8400,
      productDiscount: 600,
      extraDiscount: 0,
      delivery: 150,
      total: 8550,
      giftUnits: 0,
      giftWorth: 0,
      giftTotal: 0,
    });
  });

  it('counts gifts as units at ৳0, with their worth shown apart from the discount', () => {
    const summary = computeManualOrderSummary(
      draft({
        items: [
          { variant: variant(), quantity: 2 },
          {
            variant: variant({ variantId: id(12), unitPrice: 350, originalUnitPrice: 400 }),
            quantity: 2,
            isGift: true,
          },
        ],
        discountType: 'percentage',
        discountValue: '10',
      }),
      zones,
    );
    expect(summary).toEqual({
      units: 4,
      subtotal: 8400,
      productDiscount: 600,
      extraDiscount: 840,
      delivery: 150,
      total: 7710,
      giftUnits: 2,
      giftWorth: 800,
      giftTotal: 0,
    });
  });

  it('charges a gift at a special price inside the subtotal (the extra discount applies to it too)', () => {
    const summary = computeManualOrderSummary(
      draft({
        items: [
          { variant: variant(), quantity: 2 },
          { variant: variant({ variantId: id(12) }), quantity: 2, isGift: true, giftPrice: '200' },
        ],
        discountType: 'fixed_amount',
        discountValue: '100',
      }),
      zones,
    );
    expect(summary).toMatchObject({
      subtotal: 8800,
      giftUnits: 2,
      giftWorth: 9000,
      giftTotal: 400,
      extraDiscount: 100,
      total: 8850,
    });
  });

  it('applies the extra discount (capped) and a delivery override', () => {
    expect(
      computeManualOrderSummary(
        draft({ discountType: 'fixed_amount', discountValue: '99999', deliveryOverride: '0' }),
        zones,
      ),
    ).toMatchObject({ extraDiscount: 8400, delivery: 0, total: 0 });
    expect(
      computeManualOrderSummary(draft({ discountType: 'percentage', discountValue: '10' }), zones),
    ).toMatchObject({ extraDiscount: 840, total: 7710 });
  });

  it('has no delivery charge until a district is chosen', () => {
    expect(computeManualOrderSummary(draft({ deliveryDistrict: '' }), zones).delivery).toBeNull();
  });
});

describe('lineMaxQuantity', () => {
  it('shares stock between the paid and gift line of one variant (max 50)', () => {
    const paid = { variant: variant({ stock: 5 }), quantity: 3 };
    const gift = { variant: variant({ stock: 5 }), quantity: 1, isGift: true };
    expect(lineMaxQuantity([paid, gift], paid)).toBe(4);
    expect(lineMaxQuantity([paid, gift], gift)).toBe(2);
    const big = { variant: variant({ stock: 99 }), quantity: 1 };
    expect(lineMaxQuantity([big], big)).toBe(50);
  });
});

describe('buildManualOrderPayload', () => {
  it('sends gift lines with isGift and allows a gift-only order', () => {
    const both = buildManualOrderPayload(
      draft({
        items: [
          { variant: variant(), quantity: 1 },
          { variant: variant(), quantity: 1, isGift: true },
        ],
      }),
      zones,
    );
    expect(both.ok && both.payload.items).toEqual([
      { variantId: id(10), quantity: 1, isGift: false },
      { variantId: id(10), quantity: 1, isGift: true },
    ]);
    const giftOnly = buildManualOrderPayload(
      draft({ items: [{ variant: variant(), quantity: 1, isGift: true }] }),
      zones,
    );
    expect(giftOnly.ok).toBe(true);
  });

  it('sends a special gift price, and asks for a valid one (0 up to the product price)', () => {
    const priced = buildManualOrderPayload(
      draft({ items: [{ variant: variant(), quantity: 1, isGift: true, giftPrice: '250' }] }),
      zones,
    );
    expect(priced.ok && priced.payload.items).toEqual([
      { variantId: id(10), quantity: 1, isGift: true, giftPrice: 250 },
    ]);
    for (const giftPrice of ['', 'abc', '-5', '4501']) {
      const bad = buildManualOrderPayload(
        draft({ items: [{ variant: variant(), quantity: 1, isGift: true, giftPrice }] }),
        zones,
      );
      expect(bad.ok === false && bad.errors.items).toMatch(
        /Gift price for Lattafa Khamrah Qahwa \(100 ml\): enter 0 to ৳4,500/,
      );
    }
  });

  it('refuses a paid + gift quantity above the stock of the variant', () => {
    const result = buildManualOrderPayload(
      draft({
        items: [
          { variant: variant({ stock: 2 }), quantity: 2 },
          { variant: variant({ stock: 2 }), quantity: 1, isGift: true },
        ],
      }),
      zones,
    );
    expect(result).toEqual({
      ok: false,
      errors: { items: 'Lattafa Khamrah Qahwa (100 ml): only 2 in stock (paid and gift together)' },
    });
  });

  it('builds the API payload with the zone from the district', () => {
    const result = buildManualOrderPayload(
      draft({ discountType: 'fixed_amount', discountValue: '100', note: ' Call first ' }),
      zones,
    );
    expect(result).toEqual({
      ok: true,
      payload: {
        customerName: 'Rahim Uddin',
        customerPhone: '01712345678',
        customerEmail: null,
        deliveryAddress: 'House 1, Road 2',
        deliveryDistrict: 'Chattogram',
        deliveryCity: 'Agrabad',
        deliveryZoneId: id(2),
        items: [{ variantId: id(10), quantity: 2, isGift: false }],
        source: 'phone',
        initialStatus: 'confirmed',
        discount: { type: 'fixed_amount', value: 100 },
        deliveryChargeOverride: null,
        note: 'Call first',
        blocklistOverrideReason: null,
        orderDate: new Date('2026-12-01T10:30').toISOString(),
      },
    });
  });

  it('returns field errors instead of a payload', () => {
    const result = buildManualOrderPayload(
      draft({ customerPhone: '123', items: [], deliveryDistrict: '' }),
      zones,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.customerPhone).toMatch(/Bangladesh mobile/);
    expect(result.errors.items).toMatch(/at least one product/);
    expect(result.errors.deliveryDistrict).toBeTruthy();
  });

  it('flags quantities above stock before sending', () => {
    const result = buildManualOrderPayload(
      draft({ items: [{ variant: variant({ stock: 1 }), quantity: 2 }] }),
      zones,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.items).toMatch(/only 1 in stock/);
  });

  it('rejects a bad discount or delivery amount', () => {
    const bad = buildManualOrderPayload(
      draft({ discountType: 'percentage', discountValue: '150', deliveryOverride: '-5' }),
      zones,
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.errors.discount).toBeTruthy();
      expect(bad.errors.deliveryChargeOverride).toBeTruthy();
    }
  });
});

describe('buildManualOrderPayload orderDate', () => {
  it('asks for a date when the field was cleared', () => {
    const result = buildManualOrderPayload(draft({ orderDate: '' }), zones);
    expect(result.ok === false && result.errors.orderDate).toMatch(/Pick the order date/);
  });

  it('sends a custom local date and time as an ISO timestamp', () => {
    const local = new Date(Date.now() - 2 * 86_400_000);
    local.setSeconds(0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    const value = `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}T${pad(local.getHours())}:${pad(local.getMinutes())}`;
    const result = buildManualOrderPayload(draft({ orderDate: value }), zones);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payload.orderDate).toBe(local.toISOString());
  });

  it('flags a future order date', () => {
    const result = buildManualOrderPayload(draft({ orderDate: '2999-01-01T10:00' }), zones);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.orderDate).toMatch(/future/);
  });
});

describe('customer search helpers', () => {
  const suggestion = (
    overrides: Partial<AdminCustomerSuggestion> = {},
  ): AdminCustomerSuggestion => ({
    customerId: '123e4567-e89b-12d3-a456-426614174020',
    addresses: [],
    phone: '01712345678',
    name: 'Rahim Uddin',
    email: 'rahim@example.com',
    address: 'House 12, Road 5',
    district: 'Dhaka',
    city: 'Mirpur',
    orderCount: 3,
    lastOrderAt: '2026-12-05T04:00:00.000Z',
    ...overrides,
  });

  it('searches the phone field from 4 digits until the number is complete', () => {
    expect(customerSearchText('phone', '017')).toBeNull();
    expect(customerSearchText('phone', '5678')).toBe('5678');
    expect(customerSearchText('phone', ' 0171 234 ')).toBe('0171 234');
    expect(customerSearchText('phone', '01712345678')).toBeNull();
    expect(customerSearchText('phone', '+8801712345678')).toBeNull();
  });

  it('searches the name field from 2 characters', () => {
    expect(customerSearchText('name', 'R')).toBeNull();
    expect(customerSearchText('name', ' Ra ')).toBe('Ra');
  });

  it('fills customer and delivery details from a suggestion', () => {
    const draft = { ...emptyManualOrderDraft(), customerEmail: 'typed@example.com' };
    expect(customerSuggestionPatch(suggestion(), draft)).toEqual({
      customerPhone: '01712345678',
      customerName: 'Rahim Uddin',
      customerEmail: 'rahim@example.com',
      deliveryAddress: 'House 12, Road 5',
      deliveryDistrict: 'Dhaka',
      deliveryCity: 'Mirpur',
    });
  });

  it('keeps what was typed when the suggestion has no value, and skips unknown districts', () => {
    const draft = {
      ...emptyManualOrderDraft(),
      customerEmail: 'typed@example.com',
      deliveryAddress: 'Typed address',
      deliveryDistrict: 'Sylhet',
      deliveryCity: 'Zindabazar',
    };
    expect(
      customerSuggestionPatch(
        suggestion({ email: null, address: null, district: 'Atlantis', city: 'Nowhere' }),
        draft,
      ),
    ).toEqual({
      customerPhone: '01712345678',
      customerName: 'Rahim Uddin',
      customerEmail: 'typed@example.com',
      deliveryAddress: 'Typed address',
    });
  });
});

describe('savedAddressPatch', () => {
  const saved = {
    id: '123e4567-e89b-12d3-a456-426614174070',
    label: 'Office',
    district: 'Dhaka',
    city: 'Gulshan',
    address: 'Plot 7, Road 90',
    isDefault: false,
  };

  it('fills district, area and address from a saved address', () => {
    expect(savedAddressPatch(saved)).toEqual({
      deliveryDistrict: 'Dhaka',
      deliveryCity: 'Gulshan',
      deliveryAddress: 'Plot 7, Road 90',
    });
  });

  it('leaves district and area alone when the saved district is unknown or missing', () => {
    expect(savedAddressPatch({ ...saved, district: null })).toEqual({
      deliveryAddress: 'Plot 7, Road 90',
    });
    expect(savedAddressPatch({ ...saved, district: 'Atlantis' })).toEqual({
      deliveryAddress: 'Plot 7, Road 90',
    });
  });
});
