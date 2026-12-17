import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PublicProductDetail, PublicProductSummary } from '@ruvlora/shared';
import {
  CATALOG_IMAGE_PLACEHOLDER,
  extractStoryParagraphs,
  resolveMediaUrl,
  toCatalogListItem,
  toCatalogProductDetail,
} from '@/lib/catalog-mappers';
import {
  buildCatalogQueryString,
  fetchCatalogProduct,
  fetchCatalogProducts,
  fetchProductReviews,
  fetchPublishedBrands,
} from '@/lib/catalog-api';

const MEDIA = 'https://media.example.com';
const API = 'https://api.example.com';

const summary = (overrides: Partial<PublicProductSummary> = {}): PublicProductSummary => ({
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Khamrah',
  slug: 'khamrah',
  brand: { name: 'Lattafa', slug: 'lattafa', category: 'middle-eastern' },
  concentration: 'EDP',
  gender: 'unisex',
  scentFamily: 'Gourmand',
  price: 1800,
  compareAtPrice: 2400,
  sizesMl: [30, 100],
  defaultVariant: null,
  primaryImage: { url: 'products/khamrah.webp', alt: 'Khamrah bottle', variantId: null },
  stockState: 'in_stock',
  isFeatured: false,
  isNewArrival: true,
  isBestSeller: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  ...overrides,
});

const detail = (overrides: Partial<PublicProductDetail> = {}): PublicProductDetail => ({
  ...summary(),
  shortDescription: 'Warm gourmand.',
  descriptionJson: {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Opens with ' },
          { type: 'text', text: 'cinnamon.' },
        ],
      },
      { type: 'paragraph' },
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: '<b>Long lasting</b>' }] },
            ],
          },
        ],
      },
    ],
  },
  features: ['Authentic'],
  tags: ['Winter'],
  seasons: ['Fall', 'Winter'],
  occasions: ['Date Night'],
  longevity: 'long_lasting',
  sillage: 'strong',
  perfumer: null,
  releaseYear: 2023,
  seo: {
    metaTitle: 'Khamrah',
    metaDescription: null,
    ogImageUrl: null,
    canonicalUrl: null,
    noindex: false,
  },
  variants: [
    {
      id: '33333333-3333-4333-8333-333333333333',
      variantType: 'decant',
      variantName: null,
      volumeMl: 30,
      price: 1800,
      compareAtPrice: 2400,
      isMain: false,
      stockState: 'out_of_stock',
      note: null,
    },
    {
      id: '44444444-4444-4444-8444-444444444444',
      variantType: 'full_presentation',
      variantName: 'Full Bottle 100 ml',
      volumeMl: 100,
      price: 4200,
      compareAtPrice: null,
      isMain: true,
      stockState: 'low_stock',
      note: null,
    },
  ],
  images: [
    { url: 'products/khamrah.webp', alt: 'Khamrah bottle', variantId: null },
    { url: 'https://cdn.other.com/k2.webp', alt: null, variantId: null },
  ],
  notePyramid: {
    top: [{ name: 'Cinnamon', slug: 'cinnamon', category: 'Spicy', iconUrl: null }],
    heart: [{ name: 'Praline', slug: 'praline', category: 'Gourmand', iconUrl: null }],
    base: [{ name: 'Vanilla', slug: 'vanilla', category: 'Gourmand', iconUrl: null }],
  },
  faqs: [
    { id: '55555555-5555-4555-8555-555555555555', question: 'Is it original?', answer: 'Yes.' },
  ],
  related: [
    summary({ id: '66666666-6666-4666-8666-666666666666', slug: 'other', primaryImage: null }),
  ],
  ...overrides,
});

const jsonResponse = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

describe('resolveMediaUrl', () => {
  it('keeps absolute URLs and local paths, joins R2 keys onto the media base', () => {
    expect(resolveMediaUrl('https://cdn.x.com/a.webp', MEDIA)).toBe('https://cdn.x.com/a.webp');
    expect(resolveMediaUrl('/products/a.webp', MEDIA)).toBe('/products/a.webp');
    expect(resolveMediaUrl('products/a.webp', `${MEDIA}/`)).toBe(`${MEDIA}/products/a.webp`);
  });

  it('returns null when there is nothing usable', () => {
    expect(resolveMediaUrl(null, MEDIA)).toBeNull();
    expect(resolveMediaUrl('  ', MEDIA)).toBeNull();
    expect(resolveMediaUrl('products/a.webp', undefined)).toBeNull();
    expect(resolveMediaUrl('javascript:alert(1)', MEDIA)).toBeNull();
  });
});

describe('toCatalogListItem', () => {
  it('maps a public summary to the storefront card model', () => {
    expect(toCatalogListItem(summary(), MEDIA)).toMatchObject({
      id: '22222222-2222-4222-8222-222222222222',
      slug: 'khamrah',
      brand: 'Lattafa',
      brandSlug: 'lattafa',
      brandCategory: 'middle-eastern',
      priceBdt: 1800,
      compareAtPriceBdt: 2400,
      discountPercent: 25,
      imageSrc: `${MEDIA}/products/khamrah.webp`,
      imageAlt: 'Khamrah bottle',
      defaultSizeMl: 30,
      inStock: true,
      isNewArrival: true,
    });
  });

  it('drops a compare-at price that is not higher, and falls back to a placeholder image', () => {
    const item = toCatalogListItem(
      summary({
        compareAtPrice: 1800,
        primaryImage: null,
        brand: null,
        stockState: 'out_of_stock',
      }),
      MEDIA,
    );
    expect(item.compareAtPriceBdt).toBeUndefined();
    expect(item.discountPercent).toBe(0);
    expect(item.imageSrc).toBe(CATALOG_IMAGE_PLACEHOLDER);
    expect(item.imageAlt).toBe('Khamrah');
    expect(item.brand).toBe('');
    expect(item.inStock).toBe(false);
  });
});

describe('toCatalogListItem default variant', () => {
  const V100 = '10010010-0100-4100-8100-100100100100';
  const defaultVariant = {
    id: V100,
    variantType: 'full_presentation' as const,
    variantName: null,
    volumeMl: 100,
    price: 4200,
    compareAtPrice: 4500,
    isMain: true,
    stockState: 'in_stock' as const,
    note: null,
  };

  it('shows the card sold out when the variant it sells is sold out', () => {
    const item = toCatalogListItem(
      summary({
        stockState: 'in_stock',
        defaultVariant: { ...defaultVariant, stockState: 'out_of_stock' },
      }),
      MEDIA,
    );
    expect(item).toMatchObject({ inStock: false, stockState: 'out_of_stock', priceBdt: 4200 });
  });

  it('sells and prices the API default variant, with its real variant ID', () => {
    const item = toCatalogListItem(summary({ defaultVariant }), MEDIA);
    expect(item).toMatchObject({
      defaultVariantId: V100,
      defaultSizeMl: 100,
      defaultFormatLabel: 'Full Presentation',
      priceBdt: 4200,
      compareAtPriceBdt: 4500,
      discountPercent: 7,
    });
  });

  it('has no variant ID when the API sends no default variant', () => {
    expect(toCatalogListItem(summary(), MEDIA).defaultVariantId).toBeNull();
  });
});

describe('extractStoryParagraphs', () => {
  it('returns plain-text paragraphs from Tiptap JSON and never interprets HTML', () => {
    expect(extractStoryParagraphs(detail().descriptionJson)).toEqual([
      'Opens with cinnamon.',
      '<b>Long lasting</b>',
    ]);
    expect(extractStoryParagraphs(null)).toEqual([]);
    expect(extractStoryParagraphs('not a doc')).toEqual([]);
  });
});

describe('toCatalogProductDetail', () => {
  it('maps variants, gallery, notes, performance and related products', () => {
    const view = toCatalogProductDetail(detail(), MEDIA);

    expect(view.variants).toEqual([
      expect.objectContaining({
        sizeMl: 30,
        variantType: 'decant',
        formatLabel: 'Decant',
        note: null,
        priceBdt: 1800,
        compareAtPriceBdt: 2400,
        inStock: false,
      }),
      expect.objectContaining({
        sizeMl: 100,
        formatLabel: 'Full Presentation',
        priceBdt: 4200,
        inStock: true,
        stockState: 'low_stock',
      }),
    ]);
    expect(view.defaultSizeMl).toBe(100);
    expect(view.images.map((i) => i.src)).toEqual([
      `${MEDIA}/products/khamrah.webp`,
      'https://cdn.other.com/k2.webp',
    ]);
    expect(view.images[1]!.alt).toBe('Khamrah');
    expect(view.images.map((i) => i.variantId)).toEqual([null, null]);
    const linked = toCatalogProductDetail(
      detail({ images: [{ url: 'products/d.webp', alt: null, variantId: 'v-decant' }] }),
      MEDIA,
    );
    expect(linked.images[0]!.variantId).toBe('v-decant');
    expect(view.notes).toEqual(['Cinnamon', 'Praline', 'Vanilla']);
    expect(view.notePyramid.top).toEqual([{ name: 'Cinnamon', category: 'Spicy' }]);
    expect(view.performance).toMatchObject({
      longevityLabel: 'Long Lasting',
      longevityScore: 4,
      sillageLabel: 'Strong',
      sillageScore: 4,
      bestSeason: 'Fall, Winter',
    });
    expect(view.genderLabel).toBe('Unisex');
    expect(view.concentrationLabel).toBe('Eau de Parfum');
    expect(view.related[0]!.imageSrc).toBe(CATALOG_IMAGE_PLACEHOLDER);
    expect(view.faqs).toHaveLength(1);
  });

  it('defaults to the first in-stock size when no main variant is in stock', () => {
    const base = detail();
    const view = toCatalogProductDetail(
      detail({
        variants: [
          { ...base.variants[0]!, stockState: 'in_stock' },
          { ...base.variants[1]!, stockState: 'out_of_stock' },
        ],
      }),
      MEDIA,
    );
    expect(view.defaultSizeMl).toBe(30);
  });
});

describe('buildCatalogQueryString', () => {
  it('serialises only set values', () => {
    expect(
      buildCatalogQueryString({
        brand: ['lattafa'],
        newArrival: true,
        page: 2,
        sort: 'price_asc',
        search: '',
      }),
    ).toBe('brand=lattafa&newArrival=true&page=2&sort=price_asc');
    expect(buildCatalogQueryString({})).toBe('');
  });

  it('joins note lists with commas and skips empty lists', () => {
    expect(buildCatalogQueryString({ notes: ['oud', 'woody'], category: 'niche' })).toBe(
      'notes=oud%2Cwoody&category=niche',
    );
    expect(buildCatalogQueryString({ notes: [] })).toBe('');
  });

  it('serialises shop multi-selects, price brackets, sale and season', () => {
    expect(
      buildCatalogQueryString({
        brand: ['lattafa', 'afnan'],
        concentration: ['EDP', 'Extrait de Parfum'],
        size: [50, 100],
        price: [
          { min: 1500, max: 1999 },
          { min: 3000, max: 4999 },
        ],
        sale: true,
        season: 'Winter',
      }),
    ).toBe(
      'brand=lattafa%2Cafnan&concentration=EDP%2CExtrait+de+Parfum&size=50%2C100&price=1500-1999%2C3000-4999&sale=true&season=Winter',
    );
  });
});

describe('catalog fetchers', () => {
  afterEach(() => vi.restoreAllMocks());

  it('fetches, validates and maps the product list with cache tags', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ data: [summary()], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } }),
      );
    const result = await fetchCatalogProducts(
      { brand: ['lattafa'] },
      { apiBaseUrl: API, mediaBaseUrl: MEDIA, fetchImpl },
    );

    expect(fetchImpl).toHaveBeenCalledWith(
      `${API}/catalog/products?brand=lattafa`,
      expect.objectContaining({ next: { revalidate: 60, tags: ['products'] } }),
    );
    expect(result).toEqual({
      ok: true,
      data: {
        items: [expect.objectContaining({ slug: 'khamrah' })],
        page: 1,
        totalPages: 1,
        total: 1,
      },
    });
  });

  it('sends INTERNAL_API_KEY so server fetches skip the per-IP limit, and nothing when unset', async () => {
    const list = jsonResponse({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } });
    const fetchImpl = vi.fn().mockImplementation(async () => list.clone());
    const opts = { apiBaseUrl: API, mediaBaseUrl: MEDIA, fetchImpl };

    vi.stubEnv('INTERNAL_API_KEY', 'k'.repeat(32));
    await fetchCatalogProducts({}, opts);
    expect(fetchImpl.mock.calls[0]?.[1]).toMatchObject({
      headers: { 'x-internal-key': 'k'.repeat(32) },
    });

    vi.stubEnv('INTERNAL_API_KEY', '');
    await fetchCatalogProducts({}, opts);
    expect(fetchImpl.mock.calls[1]?.[1]).toMatchObject({ headers: {} });
    vi.unstubAllEnvs();
  });

  it('returns typed errors instead of dummy data', async () => {
    const opts = { apiBaseUrl: API, mediaBaseUrl: MEDIA };
    expect(await fetchCatalogProducts({}, { ...opts, apiBaseUrl: null })).toEqual({
      ok: false,
      error: 'not_configured',
    });
    expect(
      await fetchCatalogProducts(
        {},
        { ...opts, fetchImpl: vi.fn().mockRejectedValue(new Error('down')) },
      ),
    ).toEqual({ ok: false, error: 'unavailable' });
    expect(
      await fetchCatalogProducts(
        {},
        { ...opts, fetchImpl: vi.fn().mockResolvedValue(jsonResponse({}, 500)) },
      ),
    ).toEqual({ ok: false, error: 'unavailable' });
    expect(
      await fetchCatalogProducts(
        {},
        { ...opts, fetchImpl: vi.fn().mockResolvedValue(jsonResponse({ data: 'nope' })) },
      ),
    ).toEqual({ ok: false, error: 'invalid_response' });
  });

  it('fetches a product by encoded slug with product tags and maps 404 to not_found', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(detail()));
    const ok = await fetchCatalogProduct('khamrah', {
      apiBaseUrl: API,
      mediaBaseUrl: MEDIA,
      fetchImpl,
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      `${API}/catalog/products/khamrah`,
      expect.objectContaining({ next: { revalidate: 60, tags: ['products', 'product:khamrah'] } }),
    );
    expect(ok.ok && ok.data.slug).toBe('khamrah');

    const missing = await fetchCatalogProduct('a/b', {
      apiBaseUrl: API,
      mediaBaseUrl: MEDIA,
      fetchImpl: vi.fn().mockResolvedValue(jsonResponse({ message: 'nf' }, 404)),
    });
    expect(missing).toEqual({ ok: false, error: 'not_found' });
  });

  it('fetches approved reviews for a product with review tags', async () => {
    const body = {
      items: [
        {
          id: '88888888-8888-4888-8888-888888888888',
          name: 'Rafi',
          city: 'Dhaka',
          rating: 5,
          comment: 'Lasts all day.',
          verifiedPurchase: true,
          createdAt: '2026-11-20T10:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      average: 5,
    };
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(body));
    const result = await fetchProductReviews('khamrah', { apiBaseUrl: API, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledWith(
      `${API}/catalog/products/khamrah/reviews?limit=20`,
      expect.objectContaining({ next: { revalidate: 60, tags: ['reviews', 'reviews:khamrah'] } }),
    );
    expect(result).toEqual({ ok: true, data: body });
  });

  it('fetches published brands and resolves logo URLs', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse([
        {
          id: '77777777-7777-4777-8777-777777777777',
          name: 'Lattafa',
          slug: 'lattafa',
          logoUrl: 'brands/l.svg',
          description: null,
          countryOfOrigin: 'UAE',
          category: 'middle-eastern',
          productCount: 3,
        },
      ]),
    );
    const result = await fetchPublishedBrands({ apiBaseUrl: API, mediaBaseUrl: MEDIA, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledWith(
      `${API}/catalog/brands/published`,
      expect.objectContaining({ next: { revalidate: 60, tags: ['brands', 'products'] } }),
    );
    expect(result.ok && result.data[0]!.logoUrl).toBe(`${MEDIA}/brands/l.svg`);
  });
});
