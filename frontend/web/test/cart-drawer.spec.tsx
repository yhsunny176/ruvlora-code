import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { CartDrawerPanel } from '@/components/cart/cart-drawer';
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
    compareAtPriceBdt: 3200,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun bottle',
    quantity: 2,
    maxStock: 4,
  },
  {
    id: 'rayhaan-lion:100',
    productId: 'rayhaan-lion',
    variantId: 'rayhaan-lion-100',
    slug: 'rayhaan-lion',
    name: 'Rayhaan Lion',
    brand: 'Rayhaan',
    concentration: 'Eau de Parfum',
    sizeMl: 100,
    formatLabel: 'Full Bottle',
    priceBdt: 3150,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Lion bottle',
    quantity: 1,
    maxStock: 1,
  },
];

describe('CartDrawerPanel (cart-sidebar.jpg fragrance adaptation)', () => {
  it('renders the empty fragrance state with a /shop recovery CTA', () => {
    const html = renderToStaticMarkup(
      React.createElement(CartDrawerPanel, {
        items: [],
        isDesktop: true,
        onClose: () => {},
        onIncrement: () => {},
        onDecrement: () => {},
        onRemove: () => {},
      }),
    );

    expect(html).toContain('data-cart-empty-state="true"');
    expect(html).toContain('Your cart is empty');
    expect(html).toContain('href="/shop"');
    expect(html).toContain('Explore Fragrances');
    expect(html).not.toContain('data-cart-view-link="true"');
  });

  it('renders fragrance metadata, BDT line totals, subtotal, COD note, and /cart + /checkout CTAs', () => {
    const html = renderToStaticMarkup(
      React.createElement(CartDrawerPanel, {
        items: SAMPLE_ITEMS,
        isDesktop: false,
        onClose: () => {},
        onIncrement: () => {},
        onDecrement: () => {},
        onRemove: () => {},
      }),
    );

    expect(html).toContain('data-lenis-prevent="true"');
    expect(html).toContain('French Avenue Liquid Brun');
    expect(html).toContain('French Avenue · Eau de Parfum');
    expect(html).toContain('Size: 100 ml');
    expect(html).toMatch(/Size: 100 ml(<!-- -->)? · Full Bottle/);
    expect(html).toContain('Qty 2');
    expect(html).toContain('৳ 5,500');
    expect(html).toContain('Rayhaan Lion');
    expect(html).toContain('Max stock');
    expect(html).toContain('3 Items in cart');
    expect(html).toContain('Subtotal : ৳ 8,650');
    expect(html).toContain('Cash on Delivery');
    expect(html).toContain('href="/cart"');
    expect(html).toContain('View Cart');
    expect(html).toContain('href="/checkout"');
    expect(html).toContain('Checkout');
  });
});
