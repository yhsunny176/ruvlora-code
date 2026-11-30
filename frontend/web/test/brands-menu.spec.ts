import { describe, expect, it, vi } from 'vitest';
import type { PublicBrand } from '@ruvlora/shared';
import type { CatalogListItem } from '@/lib/catalog-mappers';
import { BRANDS_MENU_FEATURED_LIMIT, buildBrandsMenu, fetchBrandsMenu } from '@/lib/brands-menu';

function product(brandSlug: string, brand: string, imageSrc = `/img/${brandSlug}.webp`) {
  return { id: `p-${brandSlug}`, brand, brandSlug, imageSrc } as unknown as CatalogListItem;
}

function brand(slug: string, name: string, productCount: number): PublicBrand {
  return {
    id: `b-${slug}`,
    name,
    slug,
    logoUrl: null,
    description: null,
    countryOfOrigin: null,
    category: null,
    productCount,
  };
}

describe('buildBrandsMenu', () => {
  it('features the brands of the best-selling products first, once each', () => {
    const menu = buildBrandsMenu(
      [product('rayhaan', 'Rayhaan'), product('lattafa', 'Lattafa'), product('rayhaan', 'Rayhaan')],
      [],
    );
    expect(menu.featured.map((b) => b.slug)).toEqual(['rayhaan', 'lattafa']);
    expect(menu.featured[0]).toMatchObject({ name: 'Rayhaan', href: '/shop?brand=rayhaan' });
  });

  it('tops up from published brands by product count, then name', () => {
    const menu = buildBrandsMenu(
      [product('rayhaan', 'Rayhaan')],
      [
        brand('afnan', 'Afnan', 1),
        brand('rayhaan', 'Rayhaan', 1),
        brand('lattafa', 'Lattafa', 3),
        brand('armaf', 'Armaf', 1),
        brand('empty', 'Empty', 0),
      ],
    );
    expect(menu.featured.map((b) => b.slug)).toEqual(['rayhaan', 'lattafa', 'afnan', 'armaf']);
  });

  it(`lists at most ${BRANDS_MENU_FEATURED_LIMIT} brands`, () => {
    const brands = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((s) => brand(s, s.toUpperCase(), 1));
    expect(buildBrandsMenu([], brands).featured).toHaveLength(BRANDS_MENU_FEATURED_LIMIT);
  });

  it('makes the top product brand the Brand of the Month, with that product image', () => {
    const menu = buildBrandsMenu([product('lattafa', 'Lattafa', '/cdn/khamrah.webp')], []);
    expect(menu.brandOfTheMonth).toEqual({
      name: 'Lattafa',
      slug: 'lattafa',
      href: '/shop?brand=lattafa',
      imageSrc: '/cdn/khamrah.webp',
      imageAlt: 'Lattafa — Brand of the Month',
      ctaLabel: 'Explore Now',
    });
  });

  it('has no Brand of the Month and no featured brands for an empty store', () => {
    expect(buildBrandsMenu([], [])).toEqual({ featured: [], brandOfTheMonth: null });
  });

  it('skips products without a brand', () => {
    const menu = buildBrandsMenu([product('', ''), product('afnan', 'Afnan')], []);
    expect(menu.featured.map((b) => b.slug)).toEqual(['afnan']);
    expect(menu.brandOfTheMonth?.slug).toBe('afnan');
  });
});

describe('fetchBrandsMenu', () => {
  it('returns an empty menu, never invented brands, when the API fails', async () => {
    const fetchImpl = vi.fn(async () => new Response('nope', { status: 500 }));
    expect(await fetchBrandsMenu({ apiBaseUrl: 'http://api.test', fetchImpl })).toEqual({
      featured: [],
      brandOfTheMonth: null,
    });
    expect(await fetchBrandsMenu({ apiBaseUrl: null })).toEqual({
      featured: [],
      brandOfTheMonth: null,
    });
  });

  it('asks the API for best sellers and published brands', async () => {
    const fetchImpl = vi.fn(async () => new Response('nope', { status: 500 }));
    await fetchBrandsMenu({ apiBaseUrl: 'http://api.test', fetchImpl });
    const urls = fetchImpl.mock.calls.map((call) => String((call as unknown[])[0]));
    expect(urls.some((u) => u.includes('sort=best_selling'))).toBe(true);
    expect(urls.some((u) => u.includes('/catalog/brands/published'))).toBe(true);
  });
});
