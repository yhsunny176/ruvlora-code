import { describe, expect, it, vi } from 'vitest';
import type { CatalogListItem } from '@/lib/catalog-mappers';
import {
  HOME_SECTION_LIMIT,
  fetchHomeCatalog,
  toMenFamily,
  toWomenFamily,
} from '@/lib/home-catalog';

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
    ...overrides,
  };
}

function listResponse(items: unknown[]) {
  return new Response(
    JSON.stringify({
      data: items,
      meta: { page: 1, limit: 8, total: items.length, totalPages: 1 },
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

describe('scent family mapping', () => {
  it('maps API scent families onto the men tabs', () => {
    expect(toMenFamily('Woody')).toBe('oud-wood');
    expect(toMenFamily('Oud / Leather')).toBe('oud-wood');
    expect(toMenFamily('Spicy')).toBe('warm-spiced');
    expect(toMenFamily('Fresh / Citrus')).toBe('fresh-citrus');
    expect(toMenFamily('Floral')).toBeUndefined();
    expect(toMenFamily(null)).toBeUndefined();
  });

  it('maps API scent families onto the women tabs', () => {
    expect(toWomenFamily('Floral')).toBe('floral-musk');
    expect(toWomenFamily('Gourmand')).toBe('sweet-gourmand');
    expect(toWomenFamily('Amber / Oriental')).toBe('warm-amber');
    expect(toWomenFamily('Aquatic')).toBeUndefined();
  });
});

describe('fetchHomeCatalog', () => {
  it('requests one live list per landing section', async () => {
    const fetchImpl = vi.fn(async () => listResponse([summary()]));
    const home = await fetchHomeCatalog({ apiBaseUrl: 'http://api.test', fetchImpl });

    const urls = fetchImpl.mock.calls.map((call) => String((call as unknown[])[0]));
    expect(urls).toHaveLength(4);
    expect(urls[0]).toContain('sort=best_selling');
    expect(urls[1]).toContain('season=Winter');
    expect(urls[2]).toContain('gender=male');
    expect(urls[3]).toContain('gender=female');
    for (const url of urls) expect(url).toContain(`limit=${HOME_SECTION_LIMIT}`);

    expect(home.bestSelling.map((p: CatalogListItem) => p.slug)).toEqual(['rayhaan-lion']);
    expect(home.men[0]?.family).toBe('warm-spiced');
  });

  it('skips the lists of sections the page will not render', async () => {
    const fetchImpl = vi.fn(async () => listResponse([summary()]));
    const home = await fetchHomeCatalog({ apiBaseUrl: 'http://api.test', fetchImpl }, ['men']);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(String((fetchImpl.mock.calls[0] as unknown[])[0])).toContain('gender=male');
    expect(home.bestSelling).toEqual([]);
    expect(home.men).toHaveLength(1);
  });

  it('returns empty sections instead of dummy products when the API fails', async () => {
    const fetchImpl = vi.fn(async () => new Response('nope', { status: 500 }));
    const home = await fetchHomeCatalog({ apiBaseUrl: 'http://api.test', fetchImpl });
    expect(home).toEqual({ bestSelling: [], winter: [], men: [], women: [] });
  });

  it('returns empty sections when the API is not configured', async () => {
    const home = await fetchHomeCatalog({ apiBaseUrl: null });
    expect(home).toEqual({ bestSelling: [], winter: [], men: [], women: [] });
  });
});
