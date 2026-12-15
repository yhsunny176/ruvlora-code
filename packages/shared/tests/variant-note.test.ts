import { describe, expect, it } from 'vitest';
import { AdminVariantInputSchema, PublicImageSchema, PublicVariantSchema } from '../src';

const variant = { sku: 'KH-100', volumeMl: 100, price: 1800 };

describe('AdminVariantInputSchema.note', () => {
  it('is optional', () => {
    expect(AdminVariantInputSchema.parse(variant).note).toBeUndefined();
  });

  it('trims and keeps text', () => {
    expect(AdminVariantInputSchema.parse({ ...variant, note: '  Glass atomizer  ' }).note).toBe(
      'Glass atomizer',
    );
  });

  it('turns empty or blank text into null', () => {
    expect(AdminVariantInputSchema.parse({ ...variant, note: '' }).note).toBeNull();
    expect(AdminVariantInputSchema.parse({ ...variant, note: '   ' }).note).toBeNull();
    expect(AdminVariantInputSchema.parse({ ...variant, note: null }).note).toBeNull();
  });

  it('allows 280 characters and rejects 281', () => {
    expect(AdminVariantInputSchema.safeParse({ ...variant, note: 'a'.repeat(280) }).success).toBe(
      true,
    );
    expect(AdminVariantInputSchema.safeParse({ ...variant, note: 'a'.repeat(281) }).success).toBe(
      false,
    );
  });
});

describe('public variant note and image variantId', () => {
  const publicVariant = {
    id: '11111111-1111-4111-8111-111111111111',
    variantType: 'decant',
    variantName: null,
    volumeMl: 10,
    price: 500,
    compareAtPrice: null,
    isMain: false,
    stockState: 'in_stock',
  };

  it('defaults a missing note to null (older API)', () => {
    expect(PublicVariantSchema.parse(publicVariant).note).toBeNull();
    expect(PublicVariantSchema.parse({ ...publicVariant, note: 'Batch 2025' }).note).toBe(
      'Batch 2025',
    );
  });

  it('defaults a missing image variantId to null (older API)', () => {
    expect(PublicImageSchema.parse({ url: '/a.webp', alt: null }).variantId).toBeNull();
    expect(
      PublicImageSchema.parse({ url: '/a.webp', alt: null, variantId: publicVariant.id }).variantId,
    ).toBe(publicVariant.id);
  });
});
