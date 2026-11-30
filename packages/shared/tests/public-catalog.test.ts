import { describe, expect, it } from 'vitest';
import { PublicProductSummarySchema } from '../src';

const summary = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Khamrah',
  slug: 'khamrah',
  brand: null,
  concentration: 'EDP',
  gender: 'unisex',
  scentFamily: null,
  price: 1800,
  compareAtPrice: null,
  sizesMl: [100],
  primaryImage: null,
  stockState: 'in_stock',
  isFeatured: false,
  isNewArrival: false,
  isBestSeller: false,
  createdAt: '2026-11-01T00:00:00.000Z',
};

describe('PublicProductSummarySchema.defaultVariant', () => {
  it('defaults to null when an older API omits it, so the storefront keeps working', () => {
    const parsed = PublicProductSummarySchema.parse(summary);
    expect(parsed.defaultVariant).toBeNull();
  });

  it('accepts the variant a card adds to the cart', () => {
    const parsed = PublicProductSummarySchema.parse({
      ...summary,
      defaultVariant: {
        id: '10010010-0100-4100-8100-100100100100',
        variantType: 'full_presentation',
        variantName: null,
        volumeMl: 100,
        price: 1800,
        compareAtPrice: null,
        isMain: true,
        stockState: 'in_stock',
      },
    });
    expect(parsed.defaultVariant?.id).toBe('10010010-0100-4100-8100-100100100100');
  });
});
