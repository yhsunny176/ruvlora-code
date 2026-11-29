import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
  }),
}));
import { ShopCatalogClient } from '@/components/shop/shop-catalog-client';
import type { CatalogPage, CatalogResult } from '@/lib/catalog-api';
import type { CatalogListItem } from '@/lib/catalog-mappers';
import {
  DEFAULT_SHOP_QUERY_STATE,
  SHOP_CATEGORIES,
  SHOP_PRICE_RANGES,
  SHOP_SIZES_ML,
  getActiveFilterChips,
  getShopBreadcrumbLabel,
  getShopPageTitle,
  hasActiveShopFilters,
} from '@/lib/search-params';
import {
  SHOP_CATALOG_PRODUCTS,
  filterAndSortShopProducts,
  getDiscountPercent,
} from '@/lib/shop-catalog';

const LIVE_BRANDS = [
  { slug: 'afnan', label: 'Afnan' },
  { slug: 'al-haramain', label: 'Al Haramain' },
  { slug: 'armaf', label: 'Armaf' },
  { slug: 'french-avenue', label: 'French Avenue' },
  { slug: 'khadlaj', label: 'Khadlaj' },
  { slug: 'lattafa', label: 'Lattafa' },
  { slug: 'rasasi', label: 'Rasasi' },
  { slug: 'rayhaan', label: 'Rayhaan' },
] as const;

const item = (overrides: Partial<CatalogListItem> = {}): CatalogListItem => ({
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Khamrah',
  slug: 'khamrah',
  brand: 'Lattafa',
  brandSlug: 'lattafa',
  brandCategory: 'middle-eastern',
  priceBdt: 1800,
  compareAtPriceBdt: 2400,
  imageSrc: 'https://media.example.com/products/khamrah.webp',
  imageAlt: 'Khamrah bottle',
  gender: 'unisex',
  concentration: 'EDP',
  scentFamily: 'Gourmand',
  sizesMl: [100],
  defaultSizeMl: 100,
  defaultVariantId: '10010010-0100-4100-8100-100100100100',
  defaultFormatLabel: 'Full Bottle',
  stockState: 'in_stock',
  inStock: true,
  discountPercent: 25,
  isFeatured: false,
  isNewArrival: false,
  isBestSeller: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  ...overrides,
});

const livePage = (
  items: CatalogListItem[],
  meta: Partial<Omit<CatalogPage, 'items'>> = {},
): CatalogResult<CatalogPage> => ({
  ok: true,
  data: {
    items,
    page: meta.page ?? 1,
    totalPages: meta.totalPages ?? (items.length > 0 ? 1 : 0),
    total: meta.total ?? items.length,
  },
});

function renderShop(searchParams: string, catalog: CatalogResult<CatalogPage>): string {
  return renderToStaticMarkup(
    <NuqsTestingAdapter searchParams={searchParams}>
      <ShopCatalogClient catalog={catalog} brands={LIVE_BRANDS} />
    </NuqsTestingAdapter>,
  );
}

describe('Task 4.2a — /shop nuqs search params, filtering & desktop layout', () => {
  it('computes discount percentages accurately and safely', () => {
    expect(getDiscountPercent(5300, 6390)).toBe(17);
    expect(getDiscountPercent(3100, 4400)).toBe(30);
    expect(getDiscountPercent(2450)).toBe(0);
    expect(getDiscountPercent(3000, 3000)).toBe(0);
  });

  it('filters catalog products by category, brand, price bracket, size, notes, concentration, gender, and sale', () => {
    const nicheResult = filterAndSortShopProducts(SHOP_CATALOG_PRODUCTS, {
      ...DEFAULT_SHOP_QUERY_STATE,
      category: 'niche',
    });
    expect(nicheResult.totalCount).toBeGreaterThan(0);
    expect(nicheResult.items.every((p) => p.category === 'niche')).toBe(true);

    const multiBrandResult = filterAndSortShopProducts(SHOP_CATALOG_PRODUCTS, {
      ...DEFAULT_SHOP_QUERY_STATE,
      brand: ['afnan', 'french-avenue'],
    });
    expect(multiBrandResult.totalCount).toBeGreaterThan(0);
    expect(
      multiBrandResult.items.every(
        (p) => p.brandSlug === 'afnan' || p.brandSlug === 'french-avenue',
      ),
    ).toBe(true);

    const priceAndSizeResult = filterAndSortShopProducts(SHOP_CATALOG_PRODUCTS, {
      ...DEFAULT_SHOP_QUERY_STATE,
      price: ['2000-2999'],
      size: [100],
    });
    expect(priceAndSizeResult.totalCount).toBeGreaterThan(0);
    expect(
      priceAndSizeResult.items.every(
        (p) => p.priceBdt >= 2000 && p.priceBdt <= 2999 && p.sizesMl.includes(100),
      ),
    ).toBe(true);

    const woodyEdpResult = filterAndSortShopProducts(SHOP_CATALOG_PRODUCTS, {
      ...DEFAULT_SHOP_QUERY_STATE,
      concentration: ['EDP'],
      notes: ['Woody'],
    });
    expect(woodyEdpResult.totalCount).toBeGreaterThan(0);
    expect(
      woodyEdpResult.items.every((p) => p.concentration === 'EDP' && p.notes.includes('Woody')),
    ).toBe(true);

    const saleOnlyResult = filterAndSortShopProducts(SHOP_CATALOG_PRODUCTS, {
      ...DEFAULT_SHOP_QUERY_STATE,
      sale: true,
    });
    expect(saleOnlyResult.totalCount).toBeGreaterThan(0);
    expect(
      saleOnlyResult.items.every((p) => getDiscountPercent(p.priceBdt, p.compareAtPriceBdt) > 0),
    ).toBe(true);

    const femaleAndUnisexResult = filterAndSortShopProducts(SHOP_CATALOG_PRODUCTS, {
      ...DEFAULT_SHOP_QUERY_STATE,
      gender: 'female',
    });
    expect(femaleAndUnisexResult.totalCount).toBeGreaterThan(0);
    expect(
      femaleAndUnisexResult.items.every((p) => p.gender === 'female' || p.gender === 'unisex'),
    ).toBe(true);
  });

  it('sorts products by price ascending, price descending, discount, and paginates accurately', () => {
    const asc = filterAndSortShopProducts(SHOP_CATALOG_PRODUCTS, {
      ...DEFAULT_SHOP_QUERY_STATE,
      sort: 'price-asc',
    });
    for (let i = 1; i < asc.items.length; i += 1) {
      expect(asc.items[i]!.priceBdt).toBeGreaterThanOrEqual(asc.items[i - 1]!.priceBdt);
    }

    const desc = filterAndSortShopProducts(SHOP_CATALOG_PRODUCTS, {
      ...DEFAULT_SHOP_QUERY_STATE,
      sort: 'price-desc',
    });
    for (let i = 1; i < desc.items.length; i += 1) {
      expect(desc.items[i]!.priceBdt).toBeLessThanOrEqual(desc.items[i - 1]!.priceBdt);
    }

    const paginated = filterAndSortShopProducts(SHOP_CATALOG_PRODUCTS, {
      ...DEFAULT_SHOP_QUERY_STATE,
      perPage: 12,
      page: 2,
    });
    expect(paginated.totalPages).toBe(2);
    expect(paginated.currentPage).toBe(2);
    expect(paginated.pageItems.length).toBe(SHOP_CATALOG_PRODUCTS.length - 12);
  });

  it('builds removable active filter chips and dynamic titles/breadcrumbs', () => {
    const activeState = {
      ...DEFAULT_SHOP_QUERY_STATE,
      brand: ['afnan', 'french-avenue'],
      size: [100],
      category: 'middle-eastern' as const,
    };

    expect(hasActiveShopFilters(DEFAULT_SHOP_QUERY_STATE)).toBe(false);
    expect(hasActiveShopFilters(activeState)).toBe(true);

    const chips = getActiveFilterChips(activeState);
    expect(chips.map((c) => c.label)).toEqual([
      'Category: Middle Eastern',
      'Brand: Afnan',
      'Brand: French Avenue',
      'Size: 100 ml',
    ]);
    expect(getShopBreadcrumbLabel(activeState)).toBe('Middle Eastern');
    expect(getShopPageTitle(DEFAULT_SHOP_QUERY_STATE)).toBe('Our Collection of Perfumes “For You”');
    expect(getShopPageTitle({ ...DEFAULT_SHOP_QUERY_STATE, gender: 'male' })).toBe(
      'The Gentleman’s Collection',
    );
  });

  it('renders desktop /shop catalog matching shop.jpg structure, filters, chips, cards, and pagination', () => {
    const html = renderShop('?brand=afnan,french-avenue&size=100', livePage([item()]));

    // Breadcrumb & Page Heading
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('Home');
    expect(html).toContain('Shop');
    expect(html).toContain('All Products');
    expect(html).toContain('Our Collection of Perfumes “For You”');

    // Desktop Filter Sidebar (brands come from the API, not a hard-coded list)
    expect(html).toContain('data-shop-filter-sidebar="true"');
    expect(html).toContain('Filters');
    expect(html).toContain('Clear All');
    for (const category of SHOP_CATEGORIES) {
      expect(html).toContain(category.label);
    }
    for (const brand of LIVE_BRANDS.slice(0, 7)) {
      expect(html).toContain(brand.label);
    }
    expect(html).toContain('+1 More');
    expect(html).not.toContain('Xerjoff');
    for (const price of SHOP_PRICE_RANGES) {
      expect(html).toContain(price.label);
    }
    for (const ml of SHOP_SIZES_ML) {
      expect(html).toContain(`${ml} ml`);
    }
    expect(html).toContain('Gender');
    expect(html).toContain('Concentration');
    expect(html).toContain('Fragrance Notes');

    // Mobile Utility Bar & Desktop Toolbar
    expect(html).toContain('data-shop-mobile-toolbar="true"');
    expect(html).toContain('data-shop-mobile-search="true"');
    expect(html).toContain('data-shop-filter-drawer-trigger="true"');
    expect(html).toContain('Sort products on mobile');
    expect(html).toContain('Try Searching “Liquid Brun”');
    expect(html).toContain('Per Page');
    expect(html).toContain('Sort by:');
    expect(html).toContain('Most Popular');
    expect(html).toContain('Brand: Afnan');
    expect(html).toContain('Brand: French Avenue');
    expect(html).toContain('Size: 100 ml');
    expect(html).toContain('data-shop-results-count="true"');
    expect(html).toContain('1 Product Found');

    // Product Cards & Pagination from the API page
    expect(html).toContain('data-shop-product-grid="true"');
    expect(html).toContain('grid-cols-2');
    expect(html).toContain('data-shop-product-card="true"');
    expect(html).toContain('Khamrah');
    expect(html).toContain('aspect-[4/5]');
    expect(html).toContain('sm:aspect-[302/320]');
    expect(html).toContain('Buy Now');
    expect(html).toContain('data-shop-add-to-cart="true"');
    expect(html).toContain('data-discount-badge="true"');
    expect(html).toContain('data-shop-pagination="true"');
    expect(html).toContain('Showing 1 of 1 page');
  });

  it('uses the API page and total for counts and pagination', () => {
    const html = renderShop('?page=2', livePage([item()], { page: 2, totalPages: 3, total: 41 }));
    expect(html).toContain('41 Products Found');
    expect(html).toContain('Showing 2 of 3 pages');
  });

  it('shows an error state with retry, never dummy products, when the API fails', () => {
    const html = renderShop('', { ok: false, error: 'unavailable' });
    expect(html).toContain('data-shop-error-state="true"');
    expect(html).toContain('We couldn’t load the collection');
    expect(html).toContain('Try Again');
    expect(html).not.toContain('data-shop-product-card="true"');
    expect(html).not.toContain('Afnan Supremacy');
  });

  it('distinguishes an empty catalog from a search with no results', () => {
    const empty = renderShop('', livePage([]));
    expect(empty).toContain('data-shop-empty-catalog="true"');
    expect(empty).toContain('New fragrances are on their way');
    expect(empty).not.toContain('Reset All Filters');

    const noResults = renderShop('?brand=afnan', livePage([]));
    expect(noResults).toContain('data-shop-empty-state="true"');
    expect(noResults).toContain('No fragrances match those filters');
    expect(noResults).toContain('Reset All Filters');
  });

  it('hides the pagination bar when there are no products to page through', () => {
    for (const html of [
      renderShop('', { ok: false, error: 'unavailable' }),
      renderShop('', livePage([])),
      renderShop('?brand=afnan', livePage([])),
    ]) {
      expect(html).not.toContain('data-shop-pagination="true"');
    }
  });

  it('uses a 3-column grid from tablet width (768px)', () => {
    const html = renderShop('', livePage([item()]));
    expect(html).toMatch(/data-shop-product-grid="true"[^>]*md:grid-cols-3/);
  });

  it('disables cart actions on out-of-stock products', () => {
    const html = renderShop('', livePage([item({ inStock: false, stockState: 'out_of_stock' })]));
    expect(html).toContain('Out of Stock');
    expect(html).toContain('Khamrah is out of stock');
    expect(html).not.toContain('>Buy Now<');
  });
});
