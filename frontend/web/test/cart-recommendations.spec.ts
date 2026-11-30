import { describe, expect, it, vi } from 'vitest';
import type { CatalogListItem } from '@/lib/catalog-mappers';
import {
  CART_RECOMMENDATION_LIMIT,
  CART_RECOMMENDATION_POOL_SIZE,
  fetchCartRecommendationPool,
  pickCartRecommendations,
} from '@/lib/cart-recommendations';

function item(id: string, inStock = true): CatalogListItem {
  return { id, slug: id, inStock } as unknown as CatalogListItem;
}

function summary(overrides: Record<string, unknown> = {}) {
  return {
    id: 'f62c7398-9767-4d16-9b29-1d1e04bdc95b',
    name: 'Rayhaan Lion',
    slug: 'rayhaan-lion',
    brand: { name: 'Rayhaan', slug: 'rayhaan', category: null },
    concentration: 'EDP',
    gender: 'male',
    scentFamily: 'Spicy',
    price: 2850,
    compareAtPrice: null,
    sizesMl: [100],
    primaryImage: { url: 'https://cdn.example.com/p1.webp', alt: 'Rayhaan Lion' },
    stockState: 'in_stock',
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: false,
    createdAt: '2026-11-28T15:00:18.970Z',
    defaultVariant: {
      id: 'b62a83a4-1111-4d16-9b29-1d1e04bdc95b',
      variantType: 'full_presentation',
      variantName: null,
      volumeMl: 100,
      price: 2850,
      compareAtPrice: null,
      isMain: true,
      stockState: 'in_stock',
    },
    ...overrides,
  };
}

describe('pickCartRecommendations', () => {
  it('leaves out products already in the bag', () => {
    const picked = pickCartRecommendations([item('a'), item('b'), item('c')], ['b']);
    expect(picked.map((p) => p.id)).toEqual(['a', 'c']);
  });

  it('lists in-stock products before sold-out ones, keeping API order otherwise', () => {
    const picked = pickCartRecommendations([item('a', false), item('b'), item('c')], []);
    expect(picked.map((p) => p.id)).toEqual(['b', 'c', 'a']);
  });

  it(`shows at most ${CART_RECOMMENDATION_LIMIT} cards`, () => {
    const pool = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => item(id));
    expect(pickCartRecommendations(pool, [])).toHaveLength(CART_RECOMMENDATION_LIMIT);
  });

  it('returns nothing when every product is already in the bag', () => {
    expect(pickCartRecommendations([item('a')], ['a'])).toEqual([]);
  });
});

describe('fetchCartRecommendationPool', () => {
  it('requests popular live products and keeps the real variant id', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: [summary()],
            meta: { page: 1, limit: 8, total: 1, totalPages: 1 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    );
    const pool = await fetchCartRecommendationPool({ apiBaseUrl: 'http://api.test', fetchImpl });

    const url = String((fetchImpl.mock.calls[0] as unknown[])[0]);
    expect(url).toContain('sort=popular');
    expect(url).toContain(`limit=${CART_RECOMMENDATION_POOL_SIZE}`);
    expect(pool[0]?.defaultVariantId).toBe('b62a83a4-1111-4d16-9b29-1d1e04bdc95b');
  });

  it('returns an empty pool instead of dummy products when the API fails', async () => {
    const fetchImpl = vi.fn(async () => new Response('nope', { status: 500 }));
    expect(await fetchCartRecommendationPool({ apiBaseUrl: 'http://api.test', fetchImpl })).toEqual(
      [],
    );
    expect(await fetchCartRecommendationPool({ apiBaseUrl: null })).toEqual([]);
  });
});
