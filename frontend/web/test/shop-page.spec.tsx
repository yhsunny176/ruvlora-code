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
import {
  DEFAULT_SHOP_QUERY_STATE,
  SHOP_BRANDS,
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
    const html = renderToStaticMarkup(
      <NuqsTestingAdapter searchParams="?brand=afnan,french-avenue&size=100">
        <ShopCatalogClient />
      </NuqsTestingAdapter>,
    );

    // Breadcrumb & Page Heading
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('Home');
    expect(html).toContain('Shop');
    expect(html).toContain('All Products');
    expect(html).toContain('Our Collection of Perfumes “For You”');

    // Desktop Filter Sidebar
    expect(html).toContain('data-shop-filter-sidebar="true"');
    expect(html).toContain('Filters');
    expect(html).toContain('Clear All');
    for (const category of SHOP_CATEGORIES) {
      expect(html).toContain(category.label);
    }
    for (const brand of SHOP_BRANDS.slice(0, 7)) {
      expect(html).toContain(brand.label);
    }
    expect(html).toContain('+7 More');
    for (const price of SHOP_PRICE_RANGES) {
      expect(html).toContain(price.label);
    }
    for (const ml of SHOP_SIZES_ML) {
      expect(html).toContain(`${ml} ml`);
    }
    expect(html).toContain('Gender');
    expect(html).toContain('Concentration');
    expect(html).toContain('Fragrance Notes');

    // Mobile Utility Bar (Live Search + vaul Filter Drawer Trigger + Mobile Sort Select) & Desktop Toolbar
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
    expect(html).toContain('Products Found');

    // Product Cards & Pagination (2-col mobile grid -> 3-col lg -> 4-col xl)
    expect(html).toContain('data-shop-product-grid="true"');
    expect(html).toContain('grid-cols-2');
    expect(html).toContain('data-shop-product-card="true"');
    expect(html).toContain('aspect-[4/5]');
    expect(html).toContain('sm:aspect-[302/320]');
    expect(html).toContain('Buy Now');
    expect(html).toContain('data-shop-add-to-cart="true"');
    expect(html).toContain('data-discount-badge="true"');
    expect(html).toContain('data-shop-pagination="true"');
    expect(html).toContain('Showing 1 of 1 page');
  });
});
