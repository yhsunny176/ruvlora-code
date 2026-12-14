import { describe, expect, it } from 'vitest';
import { InvoiceDataSchema, buildInvoiceView, formatBdt, type InvoiceData } from '../src';

const data: InvoiceData = {
  orderNumber: 'RL-20261209-AB12',
  createdAt: '2026-12-09T20:00:00.000Z',
  customerName: 'Sadia Islam',
  customerPhone: '+8801912345678',
  customerEmail: null,
  deliveryAddress: 'House 4, Road 2',
  deliveryCity: 'Mirpur',
  deliveryDistrict: 'Dhaka',
  deliveryZone: 'Inside Dhaka',
  note: null,
  subtotal: 3000,
  discount: 0,
  deliveryCharge: 80,
  total: 3080,
  items: [
    {
      productName: 'Rayhaan Lion EDP',
      variantLabel: '100 ml',
      sku: 'RL-100',
      quantity: 2,
      unitPrice: 1500,
      originalUnitPrice: 1500,
      totalPrice: 3000,
      image: null,
    },
  ],
};

describe('shared invoice', () => {
  it('validates the API shape and rejects an item without a SKU', () => {
    expect(InvoiceDataSchema.parse(data)).toEqual(data);
    const broken = { ...data, items: [{ ...data.items[0], sku: undefined }] };
    expect(InvoiceDataSchema.safeParse(broken).success).toBe(false);
  });

  it('builds the printed view (Dhaka date, invoice number, totals)', () => {
    const view = buildInvoiceView(data);
    expect(view.invoiceNumber).toBe('INV-20261209-AB12');
    expect(view.date).toBe('10 Dec 2026');
    expect(view.quantity).toBe('2 pieces · 1 product');
    expect(view.lines[0]?.originalUnitPrice).toBeNull();
    expect(view.totals).toMatchObject({ orderAmount: '৳3,000', total: '৳3,080', discount: null });
  });

  it('formats taka without decimals unless needed', () => {
    expect(formatBdt(1250)).toBe('৳1,250');
    expect(formatBdt(1250.5)).toBe('৳1,250.50');
    expect(formatBdt('x')).toBe('৳0');
  });
});
