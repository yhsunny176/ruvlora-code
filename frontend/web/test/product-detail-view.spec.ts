import { describe, expect, it } from 'vitest';
import type { PublicProductDetail } from '@ruvlora/shared';
import { toCatalogProductDetail } from '@/lib/catalog-mappers';
import { toProductDetailView } from '@/lib/product-detail-view';

const MEDIA = 'https://cdn.example.com';

function detail(overrides: Partial<PublicProductDetail> = {}): PublicProductDetail {
  return {
    id: '337520ff-88e8-4349-aa57-01ab9c50e6d0',
    name: 'French Avenue Liquid Brun EDP for Men',
    slug: 'french-avenue-liquid-brun-edp-for-men',
    brand: { name: 'French Avenue', slug: 'french-avenue', category: null },
    concentration: 'EDP',
    gender: 'male',
    scentFamily: 'Woody',
    price: 4500,
    compareAtPrice: null,
    sizesMl: [100],
    primaryImage: { url: 'products/a.webp', alt: 'Bottle' },
    stockState: 'in_stock',
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    createdAt: '2026-11-29T13:32:11.826Z',
    shortDescription: null,
    descriptionJson: null,
    features: [],
    tags: [],
    seasons: [],
    occasions: [],
    perfumer: null,
    releaseYear: null,
    longevity: null,
    sillage: null,
    notePyramid: { top: [], heart: [], base: [] },
    variants: [
      {
        id: 'v-100',
        volumeMl: 100,
        variantType: 'full_presentation',
        variantName: null,
        price: 4500,
        compareAtPrice: 5000,
        stockState: 'low_stock',
        isMain: true,
      },
      {
        id: 'v-10',
        volumeMl: 10,
        variantType: 'decant',
        variantName: null,
        price: 900,
        compareAtPrice: null,
        stockState: 'out_of_stock',
        isMain: false,
      },
    ],
    images: [{ url: 'products/a.webp', alt: 'Bottle' }],
    faqs: [],
    related: [],
    seo: {
      metaTitle: null,
      metaDescription: null,
      ogImageUrl: null,
      canonicalUrl: null,
      noindex: false,
    },
    ...overrides,
  } as PublicProductDetail;
}

const view = (overrides: Partial<PublicProductDetail> = {}) =>
  toProductDetailView(toCatalogProductDetail(detail(overrides), MEDIA));

describe('toProductDetailView', () => {
  it('maps live variants without inventing SKUs or stock counts', () => {
    const product = view();
    expect(product.variants.map((v) => v.id)).toEqual(['v-10', 'v-100']);
    const full = product.variants.find((v) => v.id === 'v-100')!;
    expect(full.sku).toBe('');
    expect(full).toMatchObject({
      variantType: 'full_presentation',
      formatLabel: 'Full Presentation',
      note: null,
      isMain: true,
    });
    expect(full.compareAtPriceBdt).toBe(5000);
    // Low stock still allows the normal cart cap; no fake "Only N left" count.
    expect(full.stockQuantity).toBeGreaterThan(5);
    expect(product.variants.find((v) => v.id === 'v-10')!.stockQuantity).toBe(0);
    expect(product.defaultSizeMl).toBe(100);
  });

  it('leaves missing editorial data empty', () => {
    const product = view();
    expect(product.category).toBeNull();
    expect(product.categoryLabel).toBe('');
    expect(product.summaryTagline).toBe('');
    expect(product.performance.longevityLabel).toBe('');
    expect(product.performance.bestSeason).toBe('');
  });

  it('uses brand category, performance and images from the API', () => {
    const product = view({
      brand: { name: 'French Avenue', slug: 'french-avenue', category: 'middle-eastern' },
      shortDescription: 'A warm boozy woody.',
      longevity: 'long_lasting',
      seasons: ['Winter', 'Fall'],
    });
    expect(product.category).toBe('middle-eastern');
    expect(product.categoryLabel).toBe('Middle Eastern');
    expect(product.summaryTagline).toBe('A warm boozy woody.');
    expect(product.performance.longevityLabel).toBe('Long Lasting');
    expect(product.performance.bestSeason).toBe('Winter, Fall');
    expect(product.images[0]).toMatchObject({
      src: 'https://cdn.example.com/products/a.webp',
      alt: 'Bottle',
      caption: 'Bottle',
    });
  });

  it('falls back to the placeholder image when the product has none', () => {
    const product = view({ images: [], primaryImage: null });
    expect(product.images).toHaveLength(1);
    expect(product.images[0]!.src).toBe('/products/placeholder.svg');
  });
});
