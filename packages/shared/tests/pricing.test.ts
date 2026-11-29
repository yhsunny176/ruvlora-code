import { describe, expect, it } from 'vitest';
import { computeNetVariantPrice, resolveVariantPricing } from '../src/pricing';

describe('computeNetVariantPrice', () => {
  it('applies percentage and flat discounts', () => {
    expect(computeNetVariantPrice(2850, 'percentage', 5)).toBe(2707); // 5% of 2850 = 142.5, rounds to 143
    expect(computeNetVariantPrice(4500, 'flat', 300)).toBe(4200);
  });

  it('ignores missing, zero or invalid discounts and never goes below zero', () => {
    expect(computeNetVariantPrice(4500, null, null)).toBe(4500);
    expect(computeNetVariantPrice(4500, 'flat', 0)).toBe(4500);
    expect(computeNetVariantPrice(4500, 'flat', 9000)).toBe(0);
    expect(computeNetVariantPrice(0, 'flat', 10)).toBe(0);
  });
});

describe('resolveVariantPricing', () => {
  it('sells at the net price and shows the selling price as the was-price', () => {
    expect(
      resolveVariantPricing({
        price: 4500,
        compareAtPrice: null,
        discountType: 'flat',
        discountValue: 300,
      }),
    ).toEqual({
      price: 4200,
      compareAtPrice: 4500,
    });
  });

  it('keeps a higher manual compare-at price as the was-price', () => {
    expect(
      resolveVariantPricing({
        price: 4500,
        compareAtPrice: 5000,
        discountType: 'flat',
        discountValue: 300,
      }),
    ).toEqual({ price: 4200, compareAtPrice: 5000 });
  });

  it('passes through when there is no discount', () => {
    expect(
      resolveVariantPricing({
        price: 4500,
        compareAtPrice: null,
        discountType: null,
        discountValue: null,
      }),
    ).toEqual({
      price: 4500,
      compareAtPrice: null,
    });
    expect(
      resolveVariantPricing({
        price: 4500,
        compareAtPrice: 4000,
        discountType: null,
        discountValue: null,
      }),
    ).toEqual({
      price: 4500,
      compareAtPrice: null,
    });
  });
});
