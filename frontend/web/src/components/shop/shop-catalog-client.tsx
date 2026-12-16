'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { debounce, useQueryStates } from 'nuqs';
import { ShopFilterDrawer } from '@/components/shop/filter-drawer';
import { ShopFilterSidebar } from '@/components/shop/filter-sidebar';
import { ShopProductCard } from '@/components/shop/shop-product-card';
import { trackAddToCart } from '@/lib/meta/funnel-events';
import { trackMetaEvent } from '@/lib/meta/pixel-client';
import {
  DEFAULT_SHOP_QUERY_STATE,
  SHOP_PER_PAGE_OPTIONS,
  SHOP_SORT_OPTIONS,
  getActiveFilterChips,
  getShopBreadcrumbLabel,
  getShopPageTitle,
  hasActiveShopFilters,
  shopSearchParamsParsers,
  type ActiveShopFilterChip,
  type ShopCategory,
  type ShopGenderFilter,
  type ShopSortOption,
} from '@/lib/search-params';
import type { CatalogPage, CatalogResult } from '@/lib/catalog-api';
import type { CatalogListItem } from '@/lib/catalog-mappers';
import type { ShopBrandOption } from '@/lib/shop-query';
import { cn } from '@/lib/utils';
import { buildCardCartItemInput, useCartStore } from '@/stores/cart-store';

gsap.registerPlugin(useGSAP, ScrollTrigger);

function toggleArrayValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function buildPaginationItems(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const items: (number | 'ellipsis')[] = [1];
  if (currentPage > 3) {
    items.push('ellipsis');
  }
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let page = start; page <= end; page += 1) {
    items.push(page);
  }
  if (currentPage < totalPages - 2) {
    items.push('ellipsis');
  }
  items.push(totalPages);
  return items;
}

const SEARCH_DEBOUNCE_MS = 350;
const SEARCH_TRACK_SETTLE_MS = 1000;

export interface ShopCatalogClientProps {
  /** Server-fetched page for the current URL state; never dummy data. */
  catalog: CatalogResult<CatalogPage>;
  /** Brands with published products, for the Brands filter. */
  brands: readonly ShopBrandOption[];
}

/**
 * Interactive `/shop` catalog client. Filters live in the URL (`nuqs`); every change
 * re-renders the server page, which fetches the matching products from the API.
 */
export function ShopCatalogClient({ catalog, brands }: ShopCatalogClientProps): React.JSX.Element {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [queryState, setQueryState] = useQueryStates(shopSearchParamsParsers, {
    shallow: false,
    clearOnDefault: true,
    startTransition,
  });

  const [favoriteIds, setFavoriteIds] = React.useState<Set<string>>(() => new Set());
  const [searchInput, setSearchInput] = React.useState(queryState.q);
  const addItem = useCartStore((state) => state.addItem);

  React.useEffect(() => {
    setSearchInput(queryState.q);
  }, [queryState.q]);

  // One Search per settled query: covers header submits, shop submits and live typing.
  const lastTrackedSearch = React.useRef('');
  React.useEffect(() => {
    const searchString = queryState.q.trim().slice(0, 200);
    if (!searchString || searchString === lastTrackedSearch.current) return;
    const timer = window.setTimeout(() => {
      lastTrackedSearch.current = searchString;
      trackMetaEvent('Search', { search_string: searchString });
    }, SEARCH_TRACK_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [queryState.q]);

  const pageItems: readonly CatalogListItem[] = catalog.ok ? catalog.data.items : [];
  const totalCount = catalog.ok ? catalog.data.total : 0;
  const totalPages = catalog.ok ? Math.max(1, catalog.data.totalPages) : 1;
  const currentPage = catalog.ok ? Math.min(catalog.data.page, totalPages) : 1;

  const brandLabels = React.useMemo(
    () => new Map(brands.map((brand) => [brand.slug, brand.label])),
    [brands],
  );
  const activeChips = React.useMemo(
    () => getActiveFilterChips(queryState, brandLabels),
    [queryState, brandLabels],
  );
  const hasFilters = hasActiveShopFilters(queryState);
  const pageTitle = getShopPageTitle(queryState);
  const breadcrumbLabel = getShopBreadcrumbLabel(queryState);
  const paginationItems = React.useMemo(
    () => buildPaginationItems(currentPage, totalPages),
    [currentPage, totalPages],
  );

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-shop-header-animate="true"]', {
          y: 12,
          opacity: 0,
          duration: 0.5,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });

        ScrollTrigger.batch('[data-shop-grid-item="true"]', {
          batchMax: 4,
          start: 'top 92%',
          once: true,
          onEnter: (batch) => {
            gsap.fromTo(
              batch,
              { y: 14, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: 0.5,
                stagger: 0.045,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
              },
            );
          },
        });
      });

      return () => mm.revert();
    },
    { scope: containerRef },
  );

  const handleToggleFavorite = (product: CatalogListItem): void => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(product.id)) {
        next.delete(product.id);
      } else {
        next.add(product.id);
      }
      return next;
    });
  };

  const handleAddToCart = (product: CatalogListItem): void => {
    if (!product.inStock) return;
    const cartInput = buildCardCartItemInput(product);
    addItem(cartInput);
    trackAddToCart(cartInput);
  };

  const handleSearchTyping = (next: string): void => {
    setSearchInput(next);
    void setQueryState(
      { q: next, page: 1 },
      { limitUrlUpdates: debounce(next.trim() === '' ? 0 : SEARCH_DEBOUNCE_MS) },
    );
  };

  const handleCategoryChange = (category: ShopCategory): void => {
    void setQueryState({ category, page: 1 });
  };

  const handleToggleBrand = (slug: string): void => {
    void setQueryState({ brand: toggleArrayValue(queryState.brand, slug), page: 1 });
  };

  const handleTogglePriceRange = (rangeId: string): void => {
    void setQueryState({ price: toggleArrayValue(queryState.price, rangeId), page: 1 });
  };

  const handleToggleSize = (sizeMl: number): void => {
    void setQueryState({ size: toggleArrayValue(queryState.size, sizeMl), page: 1 });
  };

  const handleGenderChange = (gender: ShopGenderFilter): void => {
    void setQueryState({ gender, page: 1 });
  };

  const handleToggleConcentration = (concentration: string): void => {
    void setQueryState({
      concentration: toggleArrayValue(queryState.concentration, concentration),
      page: 1,
    });
  };

  const handleToggleNote = (note: string): void => {
    void setQueryState({ notes: toggleArrayValue(queryState.notes, note), page: 1 });
  };

  const handleClearAll = (): void => {
    setSearchInput('');
    void setQueryState({
      ...DEFAULT_SHOP_QUERY_STATE,
      sort: queryState.sort,
      perPage: queryState.perPage,
    });
  };

  const handleRemoveChip = (chip: ActiveShopFilterChip): void => {
    switch (chip.key) {
      case 'q':
        setSearchInput('');
        void setQueryState({ q: '', page: 1 });
        break;
      case 'category':
        void setQueryState({ category: 'all', page: 1 });
        break;
      case 'brand':
        void setQueryState({
          brand: queryState.brand.filter((item) => item !== chip.value),
          page: 1,
        });
        break;
      case 'price':
        void setQueryState({
          price: queryState.price.filter((item) => item !== chip.value),
          page: 1,
        });
        break;
      case 'size':
        void setQueryState({
          size: queryState.size.filter((item) => String(item) !== chip.value),
          page: 1,
        });
        break;
      case 'gender':
        void setQueryState({ gender: 'all', page: 1 });
        break;
      case 'concentration':
        void setQueryState({
          concentration: queryState.concentration.filter((item) => item !== chip.value),
          page: 1,
        });
        break;
      case 'notes':
        void setQueryState({
          notes: queryState.notes.filter((item) => item !== chip.value),
          page: 1,
        });
        break;
      case 'sale':
        void setQueryState({ sale: false, page: 1 });
        break;
      case 'season':
        void setQueryState({ season: '', page: 1 });
        break;
    }
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void setQueryState({ q: searchInput.trim(), page: 1 });
  };

  return (
    <div
      ref={containerRef}
      data-shop-catalog="true"
      className="mx-auto w-full max-w-[1440px] px-3 pt-4 pb-16 sm:px-6 sm:pt-6 md:px-8 lg:px-12 lg:pt-7 lg:pb-20 xl:px-20"
    >
      {/* Top Row: Breadcrumb aligned with sidebar + Editorial Title aligned with catalog */}
      <div
        data-shop-header-animate="true"
        className="border-hairline mb-4 flex flex-col gap-2 border-b pb-3.5 sm:mb-5 sm:gap-3 sm:pb-4 lg:mb-7 lg:flex-row lg:items-baseline lg:gap-10 lg:pb-5"
      >
        <nav aria-label="Breadcrumb" className="shrink-0 lg:w-[244px]">
          <ol className="text-secondary flex flex-wrap items-center gap-1.5 font-sans text-[12px] sm:text-[13px]">
            <li>
              <Link
                href="/"
                className="hover:text-brand focus-visible:outline-focus rounded-[2px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="text-muted">
              &gt;
            </li>
            <li>
              <Link
                href="/shop"
                className="hover:text-brand focus-visible:outline-focus rounded-[2px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Shop
              </Link>
            </li>
            <li aria-hidden="true" className="text-muted">
              &gt;
            </li>
            <li aria-current="page" className="text-brand font-medium">
              {breadcrumbLabel}
            </li>
          </ol>
        </nav>

        <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
          <h1 className="text-brand font-serif text-[24px] leading-[1.15] font-normal tracking-[-0.01em] sm:text-[28px] lg:text-[32px]">
            {pageTitle}
          </h1>
          <span className="text-secondary shrink-0 font-sans text-[12.5px] tabular-nums lg:hidden">
            {totalCount} {totalCount === 1 ? 'item' : 'items'}
          </span>
        </div>
      </div>

      {/* Main Content: Left Desktop Filter Sidebar + Right Product Catalog */}
      <div className="flex items-start gap-8 xl:gap-10">
        <ShopFilterSidebar
          state={queryState}
          brands={brands}
          hasActiveFilters={hasFilters}
          onCategoryChange={handleCategoryChange}
          onToggleBrand={handleToggleBrand}
          onTogglePriceRange={handleTogglePriceRange}
          onToggleSize={handleToggleSize}
          onGenderChange={handleGenderChange}
          onToggleConcentration={handleToggleConcentration}
          onToggleNote={handleToggleNote}
          onClearAll={handleClearAll}
        />

        <section aria-labelledby="shop-catalog-heading" className="min-w-0 flex-1">
          {/* Product cards are h3: this keeps the outline h1 → h2 → h3 when the sidebar is hidden. */}
          <h2 id="shop-catalog-heading" className="sr-only">
            Perfume catalog
          </h2>
          {/* Mobile & Tablet Toolbar (Live Search + Filter Drawer + Sort) */}
          <div data-shop-mobile-toolbar="true" className="space-y-2.5 lg:hidden">
            <form
              role="search"
              aria-label="Filter catalog by keyword on mobile"
              onSubmit={handleSearchSubmit}
              data-shop-mobile-search="true"
              className="relative flex h-[44px] w-full items-center"
            >
              <Search
                aria-hidden="true"
                className="text-muted pointer-events-none absolute left-3.5 h-4 w-4"
              />
              <input
                type="search"
                name="mobileShopSearch"
                value={searchInput}
                onChange={(event) => handleSearchTyping(event.target.value)}
                placeholder="Try Searching “Liquid Brun”"
                aria-label="Search within collection on mobile"
                className="border-input-border bg-surface-elevated text-primary placeholder:text-placeholder focus:border-focus h-full w-full rounded-[4px] border pr-9 pl-10 font-sans text-[14px] transition-colors duration-150 focus:outline-none"
              />
              {searchInput.length > 0 ? (
                <button
                  type="button"
                  aria-label="Clear mobile search query"
                  onClick={() => {
                    setSearchInput('');
                    void setQueryState({ q: '', page: 1 });
                  }}
                  className="text-muted hover:text-brand absolute right-2 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors duration-150"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </form>

            <div className="grid grid-cols-2 gap-2.5">
              <ShopFilterDrawer
                state={queryState}
                brands={brands}
                hasActiveFilters={hasFilters}
                activeFilterCount={activeChips.length}
                totalCount={totalCount}
                onCategoryChange={handleCategoryChange}
                onToggleBrand={handleToggleBrand}
                onTogglePriceRange={handleTogglePriceRange}
                onToggleSize={handleToggleSize}
                onGenderChange={handleGenderChange}
                onToggleConcentration={handleToggleConcentration}
                onToggleNote={handleToggleNote}
                onClearAll={handleClearAll}
              />

              <div className="relative flex items-center">
                <select
                  aria-label="Sort products on mobile"
                  value={queryState.sort}
                  onChange={(event) => {
                    void setQueryState({
                      sort: event.target.value as ShopSortOption,
                      page: 1,
                    });
                  }}
                  className="border-hairline bg-surface-elevated text-brand focus:border-focus h-[44px] w-full cursor-pointer appearance-none rounded-[4px] border pr-8 pl-3 font-sans text-[13.5px] font-medium focus:outline-none"
                >
                  {SHOP_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="text-muted pointer-events-none absolute right-2.5 h-4 w-4"
                />
              </div>
            </div>
          </div>

          {/* Desktop Toolbar Row: Search + Showing Per Page + Sort by */}
          <div className="hidden lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-4">
            <form
              role="search"
              aria-label="Filter catalog by keyword"
              onSubmit={handleSearchSubmit}
              className="relative flex h-[40px] w-full max-w-[300px] items-center"
            >
              <Search
                aria-hidden="true"
                className="text-muted pointer-events-none absolute left-3 h-4 w-4"
              />
              <input
                type="search"
                name="shopSearch"
                value={searchInput}
                onChange={(event) => handleSearchTyping(event.target.value)}
                placeholder="Try Searching “Liquid Brun”"
                aria-label="Search within collection"
                className="border-input-border bg-surface text-primary placeholder:text-placeholder focus:border-focus focus:bg-surface-elevated h-full w-full rounded-[4px] border pr-8 pl-9 font-sans text-[13.5px] transition-colors duration-150 focus:outline-none"
              />
              {searchInput.length > 0 ? (
                <button
                  type="button"
                  aria-label="Clear search query"
                  onClick={() => {
                    setSearchInput('');
                    void setQueryState({ q: '', page: 1 });
                  }}
                  className="text-muted hover:text-brand absolute right-2 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors duration-150"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </form>

            <div className="flex flex-wrap items-center gap-6 font-sans text-[13px]">
              <label className="text-secondary flex items-center gap-2">
                <span>Showing</span>
                <select
                  aria-label="Products per page"
                  value={queryState.perPage}
                  onChange={(event) => {
                    void setQueryState({ perPage: Number(event.target.value), page: 1 });
                  }}
                  className="border-hairline bg-surface-elevated text-brand focus:border-focus h-[36px] cursor-pointer rounded-[4px] border px-2.5 text-[13px] font-medium focus:outline-none"
                >
                  {SHOP_PER_PAGE_OPTIONS.map((count) => (
                    <option key={count} value={count}>
                      {count}
                    </option>
                  ))}
                </select>
                <span>Per Page</span>
              </label>

              <label className="text-secondary flex items-center gap-2">
                <span>Sort by:</span>
                <select
                  aria-label="Sort products"
                  value={queryState.sort}
                  onChange={(event) => {
                    void setQueryState({
                      sort: event.target.value as ShopSortOption,
                      page: 1,
                    });
                  }}
                  className="border-hairline bg-surface-elevated text-brand focus:border-focus h-[36px] cursor-pointer rounded-[4px] border px-3 text-[13px] font-medium focus:outline-none"
                >
                  {SHOP_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Active Filter Chips & Total Count Row */}
          <div
            className={cn(
              'items-center justify-between gap-3 lg:mt-4 lg:flex',
              activeChips.length > 0 ? 'mt-3 flex' : 'hidden',
            )}
          >
            <div className="flex min-w-0 flex-1 scrollbar-none flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 lg:flex-wrap lg:overflow-visible lg:pb-0">
              {activeChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  data-active-filter-chip="true"
                  onClick={() => handleRemoveChip(chip)}
                  aria-label={`Remove ${chip.label} filter`}
                  className="border-hairline bg-surface-subtle text-primary hover:border-accent-gold ease-editorial focus-visible:outline-focus inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 font-sans text-[12px] whitespace-nowrap transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 lg:py-1"
                >
                  <span>{chip.label}</span>
                  <X aria-hidden="true" className="text-muted h-3 w-3" />
                </button>
              ))}
              {activeChips.length > 1 ? (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="text-badge-discount hover:text-brand inline-flex min-h-7 shrink-0 cursor-pointer items-center px-1 font-sans text-[12px] font-medium whitespace-nowrap lg:hidden"
                >
                  Clear all
                </button>
              ) : null}
            </div>

            <p
              data-shop-results-count="true"
              className="text-secondary ml-auto hidden shrink-0 font-sans text-[13px] tabular-nums lg:block"
            >
              {totalCount} {totalCount === 1 ? 'Product' : 'Products'} Found
            </p>
          </div>

          {/* Catalog Product Grid, Error, Empty Catalog or No-Results State */}
          {!catalog.ok ? (
            <div
              role="alert"
              data-shop-error-state="true"
              className="border-hairline bg-surface-subtle mt-6 flex flex-col items-center justify-center rounded-[4px] border px-5 py-12 text-center sm:mt-8 sm:px-6 sm:py-16"
            >
              <p className="text-brand font-serif text-[22px] leading-tight font-normal sm:text-[26px]">
                We couldn’t load the collection
              </p>
              <p className="text-secondary mt-2 max-w-[420px] font-sans text-[14px]">
                Something went wrong on our side. Please try again in a moment.
              </p>
              <button
                type="button"
                onClick={() => startTransition(() => router.refresh())}
                className="bg-brand hover:bg-accent-gold ease-editorial focus-visible:outline-focus mt-6 inline-flex h-[44px] cursor-pointer items-center justify-center rounded-[4px] px-6 font-sans text-[14px] font-medium text-white transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]"
              >
                Try Again
              </button>
            </div>
          ) : pageItems.length > 0 ? (
            <div
              data-shop-product-grid="true"
              aria-busy={isPending}
              className={cn(
                'mt-4 grid grid-cols-2 gap-x-3 gap-y-6 transition-opacity duration-200 sm:mt-5 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 lg:mt-6 xl:grid-cols-4',
                isPending && 'opacity-60',
              )}
            >
              {pageItems.map((product) => (
                <div key={product.id} data-shop-grid-item="true" className="min-w-0">
                  <ShopProductCard
                    product={product}
                    isFavorite={favoriteIds.has(product.id)}
                    onToggleFavorite={handleToggleFavorite}
                    onAddToCart={handleAddToCart}
                  />
                </div>
              ))}
            </div>
          ) : !hasFilters ? (
            <div
              data-shop-empty-catalog="true"
              className="border-hairline bg-surface-subtle mt-6 flex flex-col items-center justify-center rounded-[4px] border px-5 py-12 text-center sm:mt-8 sm:px-6 sm:py-16"
            >
              <p className="text-brand font-serif text-[22px] leading-tight font-normal sm:text-[26px]">
                New fragrances are on their way
              </p>
              <p className="text-secondary mt-2 max-w-[420px] font-sans text-[14px]">
                Our collection is being prepared. Please check back soon.
              </p>
            </div>
          ) : (
            <div
              data-shop-empty-state="true"
              className="border-hairline bg-surface-subtle mt-6 flex flex-col items-center justify-center rounded-[4px] border px-5 py-12 text-center sm:mt-8 sm:px-6 sm:py-16"
            >
              <p className="text-brand font-serif text-[22px] leading-tight font-normal sm:text-[26px]">
                No fragrances match those filters
              </p>
              <p className="text-secondary mt-2 max-w-[420px] font-sans text-[14px]">
                Try removing one or more brand, price bracket, or bottle size filters to explore our
                full collection.
              </p>
              <button
                type="button"
                onClick={handleClearAll}
                className="bg-brand hover:bg-accent-gold ease-editorial focus-visible:outline-focus mt-6 inline-flex h-[44px] cursor-pointer items-center justify-center rounded-[4px] px-6 font-sans text-[14px] font-medium text-white transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]"
              >
                Reset All Filters
              </button>
            </div>
          )}

          {/* Pagination Bar (only when there are products to page through) */}
          {catalog.ok && pageItems.length > 0 ? (
            <div
              data-shop-pagination="true"
              className="border-hairline mt-9 flex flex-col items-center justify-between gap-3 border-t pt-5 sm:mt-12 sm:flex-row sm:gap-4 sm:pt-6"
            >
              <p className="text-secondary font-sans text-[13px] tabular-nums">
                Showing {currentPage} of {totalPages} {totalPages === 1 ? 'page' : 'pages'}
              </p>

              <nav aria-label="Pagination" className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={currentPage <= 1}
                  onClick={() => void setQueryState({ page: Math.max(1, currentPage - 1) })}
                  className="border-hairline bg-surface-elevated text-primary hover:border-accent-gold ease-editorial focus-visible:outline-focus inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[4px] border transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {paginationItems.map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${idx}`}
                      aria-hidden="true"
                      className="text-muted inline-flex h-10 min-w-[28px] items-center justify-center font-sans text-[13px] sm:h-9"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      aria-label={`Page ${item}`}
                      aria-current={item === currentPage ? 'page' : undefined}
                      onClick={() => void setQueryState({ page: item })}
                      className={cn(
                        'ease-editorial focus-visible:outline-focus inline-flex h-10 min-w-[40px] cursor-pointer items-center justify-center rounded-[4px] border px-2 font-sans text-[13px] tabular-nums transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 sm:h-9 sm:min-w-[36px]',
                        item === currentPage
                          ? 'border-accent-gold text-accent-gold bg-surface-elevated font-semibold'
                          : 'border-hairline bg-surface-elevated text-secondary hover:border-accent-gold hover:text-brand font-normal',
                      )}
                    >
                      {item}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  aria-label="Next page"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    void setQueryState({ page: Math.min(totalPages, currentPage + 1) })
                  }
                  className="border-hairline bg-surface-elevated text-primary hover:border-accent-gold ease-editorial focus-visible:outline-focus inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[4px] border transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
