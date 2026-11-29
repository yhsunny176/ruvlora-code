import {
  FragranceConcentrationEnum,
  SeasonEnum,
  type PublicBrand,
  type PublicProductSort,
} from '@ruvlora/shared';
import type { CatalogListQuery } from '@/lib/catalog-api';
import {
  SHOP_PER_PAGE_OPTIONS,
  type ShopQueryState,
  type ShopSortOption,
} from '@/lib/search-params';

export interface ShopBrandOption {
  readonly slug: string;
  readonly label: string;
}

const SORT_TO_API: Record<ShopSortOption, PublicProductSort> = {
  popular: 'popular',
  newest: 'newest',
  'best-selling': 'best_selling',
  'price-asc': 'price_asc',
  'price-desc': 'price_desc',
  discount: 'discount',
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PRICE_RANGE = /^(\d{1,7})-(\d{1,7})$/;
const DEFAULT_PER_PAGE = 20;

const unique = <T>(values: readonly T[]): T[] => [...new Set(values)];

function toPriceRanges(ids: readonly string[]): { min: number; max: number }[] {
  return unique(ids).flatMap((id) => {
    const match = PRICE_RANGE.exec(id.trim());
    if (!match) return [];
    const min = Number(match[1]);
    const max = Number(match[2]);
    return min <= max ? [{ min, max }] : [];
  });
}

function toSeason(value: string) {
  const wanted = value.trim().toLowerCase();
  return wanted ? SeasonEnum.options.find((season) => season.toLowerCase() === wanted) : undefined;
}

/**
 * Shop URL state -> public catalog query. Values a shopper could only get by editing the URL
 * by hand are dropped here, so a bad link shows broader results instead of an error page.
 */
export function toCatalogListQuery(state: ShopQueryState): CatalogListQuery {
  const query: CatalogListQuery = {};

  const search = state.q.trim();
  if (search) query.search = search.slice(0, 120);
  if (state.category !== 'all') query.category = state.category;

  const brand = unique(state.brand.map((slug) => slug.trim().toLowerCase())).filter((slug) =>
    SLUG.test(slug),
  );
  if (brand.length > 0) query.brand = brand.slice(0, 20);

  const price = toPriceRanges(state.price);
  if (price.length > 0) query.price = price.slice(0, 10);

  const size = unique(state.size).filter((ml) => Number.isInteger(ml) && ml > 0 && ml <= 1000);
  if (size.length > 0) query.size = size.slice(0, 10);

  if (state.gender !== 'all') query.gender = state.gender;

  const concentration = unique(state.concentration).flatMap((value) => {
    const parsed = FragranceConcentrationEnum.safeParse(value);
    return parsed.success ? [parsed.data] : [];
  });
  if (concentration.length > 0) query.concentration = concentration;

  const notes = unique(state.notes.map((note) => note.trim().toLowerCase())).filter((note) =>
    SLUG.test(note),
  );
  if (notes.length > 0) query.notes = notes.slice(0, 10);

  if (state.sale) query.sale = true;
  const season = toSeason(state.season);
  if (season) query.season = season;

  query.sort = SORT_TO_API[state.sort] ?? 'popular';
  query.page = Number.isInteger(state.page) && state.page > 0 ? state.page : 1;
  query.limit = (SHOP_PER_PAGE_OPTIONS as readonly number[]).includes(state.perPage)
    ? state.perPage
    : DEFAULT_PER_PAGE;
  return query;
}

export function toShopBrandOptions(brands: readonly PublicBrand[]): ShopBrandOption[] {
  return brands.map((brand) => ({ slug: brand.slug, label: brand.name }));
}
