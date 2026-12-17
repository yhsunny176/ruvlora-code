import { describe, expect, it } from 'vitest';
import { resolveBuyNowCartItem } from '@/lib/buy-now';
import type { ProductDetail, ProductVariant } from '@/lib/product-details';

const V50 = '11111111-1111-4111-8111-111111111111';
const V100 = '22222222-2222-4222-8222-222222222222';

function variant(overrides: Partial<ProductVariant>): ProductVariant {
  return {
    id: V100,
    sizeMl: 100,
    variantType: 'full_presentation',
    formatLabel: 'Full Presentation',
    note: null,
    isMain: true,
    sku: '',
    priceBdt: 4200,
    stockQuantity: 10,
    ...overrides,
  };
}

function product(variants: ProductVariant[], defaultSizeMl = 100): ProductDetail {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Rayhaan Lion',
    slug: 'rayhaan-lion',
    brand: 'Rayhaan',
    concentrationLabel: 'Eau de Parfum',
    variants,
    defaultSizeMl,
    images: [
      { id: 'img', src: 'https://media.example/lion.webp', alt: 'Lion bottle', caption: '' },
    ],
  } as unknown as ProductDetail;
}

describe('resolveBuyNowCartItem', () => {
  const both = [
    variant({ id: V50, sizeMl: 50, priceBdt: 2500 }),
    variant({ id: V100, compareAtPriceBdt: 4500 }),
  ];

  it('uses the requested size with its real variant ID, price and image', () => {
    const item = resolveBuyNowCartItem(product(both), { sizeMl: 50, qty: 2 });
    expect(item).toMatchObject({
      productId: '33333333-3333-4333-8333-333333333333',
      variantId: V50,
      slug: 'rayhaan-lion',
      sizeMl: 50,
      priceBdt: 2500,
      quantity: 2,
      maxStock: 10,
      imageSrc: 'https://media.example/lion.webp',
      imageAlt: 'Lion bottle',
    });
  });

  it('falls back to the default size when no size is given', () => {
    const item = resolveBuyNowCartItem(product(both), {});
    expect(item?.variantId).toBe(V100);
    expect(item?.compareAtPriceBdt).toBe(4500);
    expect(item?.quantity).toBe(1);
  });

  it('skips a sold-out requested size for the next available variant', () => {
    const variants = [variant({ id: V50, sizeMl: 50, stockQuantity: 0 }), variant({ id: V100 })];
    expect(resolveBuyNowCartItem(product(variants), { sizeMl: 50 })?.variantId).toBe(V100);
  });

  it('returns null when every variant is sold out', () => {
    const variants = [variant({ stockQuantity: 0 })];
    expect(resolveBuyNowCartItem(product(variants), {})).toBeNull();
  });

  it('clamps the quantity to available stock and to at least 1', () => {
    expect(resolveBuyNowCartItem(product(both), { qty: 99 })?.quantity).toBe(10);
    expect(resolveBuyNowCartItem(product(both), { qty: 0 })?.quantity).toBe(1);
    expect(resolveBuyNowCartItem(product(both), { qty: 2.7 })?.quantity).toBe(2);
  });
});
