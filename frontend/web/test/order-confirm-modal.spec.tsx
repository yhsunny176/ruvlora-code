import * as fs from 'node:fs';
import * as path from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OrderConfirmModal } from '@/components/checkout/order-confirm-modal';
import type { CartItem } from '@/stores/cart-store';

const SAMPLE_ITEMS: readonly CartItem[] = [
  {
    id: 'french-avenue-liquid-brun:100',
    productId: 'french-avenue-liquid-brun',
    variantId: 'french-avenue-liquid-brun-100',
    slug: 'french-avenue-liquid-brun',
    name: 'French Avenue Liquid Brun',
    brand: 'French Avenue',
    concentration: 'Eau de Parfum',
    sizeMl: 100,
    formatLabel: 'Full Bottle',
    priceBdt: 2750,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun bottle',
    quantity: 2,
    maxStock: 5,
  },
];

describe('OrderConfirmModal', () => {
  it('renders nothing when closed', () => {
    const html = renderToStaticMarkup(
      React.createElement(OrderConfirmModal, {
        isOpen: false,
        isSubmitting: false,
        customerName: 'Yeasin',
        customerPhone: '01960981042',
        deliveryAddress: 'Flat 5C, House 223',
        deliveryCity: 'Cumilla',
        deliveryDistrict: 'Chittagong',
        deliveryZoneName: 'Outside Dhaka',
        estimatedDeliveryDays: '3–5 Days',
        items: SAMPLE_ITEMS,
        itemCount: 2,
        subtotalBdt: 5500,
        discountBdt: 0,
        deliveryChargeBdt: 150,
        grandTotalBdt: 5650,
        onCancel: () => {},
        onConfirm: () => {},
      }),
    );

    expect(html).toBe('');
  });

  it('renders accessible dialog with customer details, items, COD total, and action buttons', () => {
    const html = renderToStaticMarkup(
      React.createElement(OrderConfirmModal, {
        isOpen: true,
        isSubmitting: false,
        customerName: 'Yeasin',
        customerPhone: '01960981042',
        deliveryAddress: 'Flat 5C, House 223',
        deliveryCity: 'Cumilla',
        deliveryDistrict: 'Chittagong',
        deliveryZoneName: 'Outside Dhaka',
        estimatedDeliveryDays: '3–5 Days',
        items: SAMPLE_ITEMS,
        itemCount: 2,
        subtotalBdt: 5500,
        discountBdt: 0,
        deliveryChargeBdt: 150,
        grandTotalBdt: 5650,
        appliedCoupon: 'RUV10',
        onCancel: () => {},
        onConfirm: () => {},
      }),
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('data-lenis-prevent="true"');
    expect(html).toContain('Confirm Your Order');
    expect(html).toContain('Yeasin');
    expect(html).toContain('01960981042');
    expect(html).toContain('Flat 5C, House 223, Cumilla, Chittagong');
    expect(html).toContain('Outside Dhaka · 3–5 Days');
    expect(html).toContain('Cash on Delivery');
    expect(html).toContain('French Avenue Liquid Brun');
    expect(html).toContain('100 ml · Qty 2');
    expect(html).toContain('Tk. 5,500');
    expect(html).toContain('RUV10');
    expect(html).toContain('BDT 5,650');
    expect(html).toContain('Review Details');
    expect(html).toContain('Confirm &amp; Place Order');
  });

  it('disables actions and displays placing state while submitting', () => {
    const html = renderToStaticMarkup(
      React.createElement(OrderConfirmModal, {
        isOpen: true,
        isSubmitting: true,
        customerName: 'Yeasin',
        customerPhone: '01960981042',
        deliveryAddress: 'Flat 5C, House 223',
        deliveryCity: 'Cumilla',
        deliveryDistrict: 'Chittagong',
        deliveryZoneName: 'Outside Dhaka',
        estimatedDeliveryDays: '3–5 Days',
        items: SAMPLE_ITEMS,
        itemCount: 2,
        subtotalBdt: 5500,
        discountBdt: 0,
        deliveryChargeBdt: 150,
        grandTotalBdt: 5650,
        onCancel: () => {},
        onConfirm: () => {},
      }),
    );

    expect(html).toContain('Placing Order...');
    expect(html).toContain('disabled=""');
  });

  it('avoids [var(--...)] arbitrary Tailwind bracket syntax', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/checkout/order-confirm-modal.tsx');
    const source = fs.readFileSync(filePath, 'utf8');
    expect(source).not.toMatch(/\[var\(--[^\]]+\)\]/);
  });
});
