import { describe, expect, it } from 'vitest';
import type { AdminOrderDetail } from '@ruvlora/shared';
import { buildInvoiceView, formatInvoiceDate, invoiceNumberFor } from '@/lib/invoice-format';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;

const order: AdminOrderDetail = {
  id: id(1),
  orderNumber: 'RL-20261130-ZA7G',
  customerName: 'Nusrat Jahan Chowdhury',
  customerEmail: null,
  customerPhone: '01712345678',
  itemCount: 2,
  totalQuantity: 3,
  subtotalAmount: 12900,
  discountTotal: 600,
  deliveryCharge: 80,
  totalAmount: 12980,
  shippingMethod: 'Inside Dhaka',
  status: 'confirmed',
  source: 'web',
  createdAt: '2026-11-30T19:00:00.000Z',
  updatedAt: '2026-11-30T19:00:00.000Z',
  deliveryAddress: 'House 12, Road 5, Dhanmondi R/A',
  deliveryCity: 'Dhanmondi',
  deliveryDistrict: 'Dhaka',
  zone: { id: id(2), name: 'Inside Dhaka', charge: 80 },
  paymentMethod: 'COD',
  cancelReason: null,
  adminNotes: '  Please call after 6pm  ',
  courierNotes: 'Fragile',
  ipAddress: null,
  turnstileVerified: true,
  createdBy: null,
  items: [
    {
      id: id(3),
      variantId: id(4),
      productName: 'Lattafa Khamrah Qahwa',
      variantLabel: '100 ml',
      sku: 'PRF-LAT-KHQ-100',
      volumeMl: 100,
      unitPrice: 4200,
      originalUnitPrice: 4500,
      quantity: 2,
      totalPrice: 8400,
      isGift: false,
      image: 'https://media.example.com/khamrah-qahwa.webp',
    },
    {
      id: id(5),
      variantId: id(6),
      productName: 'Rayhaan Lion EDP',
      variantLabel: '100 ml · Tester',
      sku: 'RL-100-T',
      volumeMl: 100,
      unitPrice: 4500,
      originalUnitPrice: 4500,
      quantity: 1,
      totalPrice: 4500,
      isGift: false,
      image: null,
    },
  ],
  statusHistory: [],
  phoneHistory: { total: 1, delivered: 0, returned: 0, cancelled: 0 },
};

describe('invoiceNumberFor', () => {
  it('derives the invoice number from the order number', () => {
    expect(invoiceNumberFor('RL-20261130-ZA7G')).toBe('INV-20261130-ZA7G');
    expect(invoiceNumberFor('X-1')).toBe('INV-X-1');
  });
});

describe('formatInvoiceDate', () => {
  it('uses the calendar day in Bangladesh', () => {
    // 19:00 UTC on 30 Nov is 01:00 on 1 Dec in Dhaka.
    expect(formatInvoiceDate('2026-11-30T19:00:00.000Z')).toBe('1 Dec 2026');
  });
});

describe('buildInvoiceView', () => {
  const view = buildInvoiceView(order);

  it('numbers lines and only strikes a price that was actually discounted', () => {
    expect(view.lines).toEqual([
      {
        index: 1,
        productName: 'Lattafa Khamrah Qahwa',
        detail: '100 ml · SKU PRF-LAT-KHQ-100',
        quantity: 2,
        unitPrice: '৳4,200',
        originalUnitPrice: '৳4,500',
        amount: '৳8,400',
        image: 'https://media.example.com/khamrah-qahwa.webp',
        isGift: false,
      },
      {
        index: 2,
        productName: 'Rayhaan Lion EDP',
        detail: '100 ml · Tester · SKU RL-100-T',
        quantity: 1,
        unitPrice: '৳4,500',
        originalUnitPrice: null,
        amount: '৳4,500',
        image: null,
        isGift: false,
      },
    ]);
  });

  it('formats totals in taka with the delivery zone in the label', () => {
    expect(view.totals).toEqual({
      subtotal: '৳12,900',
      discount: '− ৳600',
      orderAmount: '৳12,900',
      deliveryLabel: 'Delivery (Inside Dhaka)',
      delivery: '৳80',
      total: '৳12,980',
    });
  });

  it('sums up how many pieces and products the parcel holds', () => {
    expect(view.quantity).toBe('3 pieces · 2 products');
    const single = buildInvoiceView({ ...order, items: [order.items[1]!], totalQuantity: 1 });
    expect(single.quantity).toBe('1 piece · 1 product');
  });

  it('prints the customer note (trimmed) but never the courier note', () => {
    expect(view.note).toBe('Please call after 6pm');
    expect(JSON.stringify(view)).not.toContain('Fragile');
  });

  it('leaves out an empty discount, email and note', () => {
    const plain = buildInvoiceView({
      ...order,
      discountTotal: 0,
      adminNotes: ' ',
      zone: null,
      shippingMethod: null,
    });
    expect(plain.totals.discount).toBeNull();
    expect(plain.totals.deliveryLabel).toBe('Delivery');
    expect(plain.billTo.email).toBeNull();
    expect(plain.note).toBeNull();
  });

  it('carries the header fields', () => {
    expect(view.orderNumber).toBe('RL-20261130-ZA7G');
    expect(view.invoiceNumber).toBe('INV-20261130-ZA7G');
    expect(view.date).toBe('1 Dec 2026');
    expect(view.shipTo).toEqual(['House 12, Road 5, Dhanmondi R/A', 'Dhanmondi, Dhaka']);
    expect(view.delivery).toBe('Inside Dhaka');
  });

  it('prints only the area when an older order has no district', () => {
    const old = buildInvoiceView({ ...order, deliveryDistrict: null });
    expect(old.shipTo).toEqual(['House 12, Road 5, Dhanmondi R/A', 'Dhanmondi']);
  });

  it('does not repeat the district when the area already is it', () => {
    const same = buildInvoiceView({ ...order, deliveryCity: 'Dhaka', deliveryDistrict: 'dhaka' });
    expect(same.shipTo).toEqual(['House 12, Road 5, Dhanmondi R/A', 'Dhaka']);
  });
});
