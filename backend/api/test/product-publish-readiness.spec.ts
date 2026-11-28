import { getPublishBlockers } from '../src/modules/catalog/product-publish-readiness';

const ready = {
  brandId: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Oud Royale',
  slug: 'oud-royale',
  concentration: 'EDP',
  gender: 'unisex',
  scentFamily: 'Oud / Leather',
  longevity: 'long_lasting',
  seasons: ['Winter'],
  occasions: [],
  skuPrefix: 'OUD',
  shortDescription: 'Smoky oud with saffron and rose.',
  descriptionJson: { type: 'doc', content: [] },
  features: ['Long lasting'],
  tags: ['Oud'],
  stockStatus: 'in_stock',
  isFeatured: false,
  isNewArrival: false,
  notes: [{ name: 'Oud', noteType: 'base' }],
  basePurchasePrice: '1200.00',
  basePrice: '2500.00',
  discountType: null,
  discountValue: null,
  metaTitle: 'Oud Royale',
  metaDescription: 'Smoky oud with saffron and rose.',
  variants: [
    {
      id: '123e4567-e89b-12d3-a456-426614174001',
      variantType: 'full_presentation',
      variantName: null,
      sku: 'OUD-100',
      volumeMl: 100,
      purchasePrice: '1200.00',
      price: '2500.00',
      compareAtPrice: null,
      discountType: null,
      discountValue: null,
      stockQuantity: 12,
      lowStockThreshold: 5,
      isActive: true,
      isMain: true,
    },
  ],
  images: [
    {
      id: '123e4567-e89b-12d3-a456-426614174002',
      variantId: null,
      imageUrl: 'products/oud.webp',
      altText: 'Oud Royale bottle',
      sortOrder: 0,
      isPrimary: true,
    },
  ],
};

describe('getPublishBlockers', () => {
  it('returns no blockers for a complete product', () => {
    expect(getPublishBlockers(ready)).toEqual([]);
  });

  it('reports missing brand, variants and thumbnail', () => {
    const blockers = getPublishBlockers({ ...ready, brandId: null, variants: [], images: [] });
    expect(blockers).toEqual(
      expect.arrayContaining([
        'Brand is required',
        expect.stringContaining('Add at least one variant'),
        'Upload a thumbnail image before publishing',
      ]),
    );
  });

  it('treats zero numeric-string prices as missing', () => {
    expect(getPublishBlockers({ ...ready, basePrice: '0.00' })).toContain(
      'Base selling price must be greater than 0',
    );
  });
});
