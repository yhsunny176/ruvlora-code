import { describe, expect, it } from 'vitest';
import type { PublicBrand } from '@ruvlora/shared';
import { DEFAULT_SHOP_QUERY_STATE, type ShopQueryState } from '@/lib/search-params';
import { toCatalogListQuery, toShopBrandOptions } from '@/lib/shop-query';

const state = (overrides: Partial<ShopQueryState> = {}): ShopQueryState => ({
  ...DEFAULT_SHOP_QUERY_STATE,
  ...overrides,
});

describe('toCatalogListQuery', () => {
  it('maps the default shop state to the default API query', () => {
    expect(toCatalogListQuery(state())).toEqual({ sort: 'popular', page: 1, limit: 20 });
  });

  it('maps every shop filter to its API parameter', () => {
    expect(
      toCatalogListQuery(
        state({
          q: '  liquid brun ',
          category: 'middle-eastern',
          brand: ['Lattafa', 'afnan'],
          price: ['1500-1999', '3000-4999'],
          size: [50, 100],
          gender: 'male',
          concentration: ['EDP', 'Extrait de Parfum'],
          notes: ['Woody', 'Oud'],
          sale: true,
          season: 'winter',
          sort: 'price-asc',
          perPage: 40,
          page: 3,
        }),
      ),
    ).toEqual({
      search: 'liquid brun',
      category: 'middle-eastern',
      brand: ['lattafa', 'afnan'],
      price: [
        { min: 1500, max: 1999 },
        { min: 3000, max: 4999 },
      ],
      size: [50, 100],
      gender: 'male',
      concentration: ['EDP', 'Extrait de Parfum'],
      notes: ['woody', 'oud'],
      sale: true,
      season: 'Winter',
      sort: 'price_asc',
      page: 3,
      limit: 40,
    });
  });

  it('maps every shop sort option', () => {
    const sortOf = (sort: ShopQueryState['sort']) => toCatalogListQuery(state({ sort })).sort;
    expect(sortOf('popular')).toBe('popular');
    expect(sortOf('newest')).toBe('newest');
    expect(sortOf('best-selling')).toBe('best_selling');
    expect(sortOf('price-asc')).toBe('price_asc');
    expect(sortOf('price-desc')).toBe('price_desc');
    expect(sortOf('discount')).toBe('discount');
  });

  it('drops hand-edited URL values the API would reject instead of erroring', () => {
    const query = toCatalogListQuery(
      state({
        brand: ['ok-brand', "x' or 1=1"],
        price: ['1500-1999', 'cheap', '99-1'],
        size: [100, -5, 0],
        concentration: ['EDP', 'Cologne'],
        notes: ['oud', 'bad note!'],
        season: 'monsoon',
        perPage: 500,
        page: -2,
      }),
    );
    expect(query.brand).toEqual(['ok-brand']);
    expect(query.price).toEqual([{ min: 1500, max: 1999 }]);
    expect(query.size).toEqual([100]);
    expect(query.concentration).toEqual(['EDP']);
    expect(query.notes).toEqual(['oud']);
    expect(query.season).toBeUndefined();
    expect(query.limit).toBe(20);
    expect(query.page).toBe(1);
  });

  it('leaves empty lists out of the query', () => {
    const query = toCatalogListQuery(state({ brand: ["x'"], price: ['nope'] }));
    expect(query).not.toHaveProperty('brand');
    expect(query).not.toHaveProperty('price');
  });
});

describe('toShopBrandOptions', () => {
  it('turns published brands into sidebar options in API order', () => {
    const brands: PublicBrand[] = [
      {
        id: '1',
        name: 'Afnan',
        slug: 'afnan',
        logoUrl: null,
        description: null,
        countryOfOrigin: null,
        category: null,
        productCount: 2,
      },
      {
        id: '2',
        name: 'Lattafa',
        slug: 'lattafa',
        logoUrl: null,
        description: null,
        countryOfOrigin: null,
        category: 'middle-eastern',
        productCount: 5,
      },
    ];
    expect(toShopBrandOptions(brands)).toEqual([
      { slug: 'afnan', label: 'Afnan' },
      { slug: 'lattafa', label: 'Lattafa' },
    ]);
  });
});
