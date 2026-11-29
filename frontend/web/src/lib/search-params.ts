import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  type inferParserType,
} from 'nuqs/server';
import {
  SHOP_BRANDS,
  SHOP_CATEGORIES,
  SHOP_CATEGORY_VALUES,
  SHOP_CONCENTRATIONS,
  SHOP_GENDER_VALUES,
  SHOP_GENDERS,
  SHOP_NOTE_FAMILIES,
  SHOP_PER_PAGE_OPTIONS,
  SHOP_PRICE_RANGES,
  SHOP_SIZES_ML,
  SHOP_SORT_OPTIONS,
  SHOP_SORT_VALUES,
  INITIAL_VISIBLE_BRANDS_COUNT,
  type ShopCategory,
  type ShopConcentration,
  type ShopGenderFilter,
  type ShopSortOption,
} from '@/lib/shop-constants';

export {
  SHOP_BRANDS,
  SHOP_CATEGORIES,
  SHOP_CATEGORY_VALUES,
  SHOP_CONCENTRATIONS,
  SHOP_GENDER_VALUES,
  SHOP_GENDERS,
  SHOP_NOTE_FAMILIES,
  SHOP_PER_PAGE_OPTIONS,
  SHOP_PRICE_RANGES,
  SHOP_SIZES_ML,
  SHOP_SORT_OPTIONS,
  SHOP_SORT_VALUES,
  INITIAL_VISIBLE_BRANDS_COUNT,
  type ShopCategory,
  type ShopConcentration,
  type ShopGenderFilter,
  type ShopSortOption,
};

export const shopSearchParamsParsers = {
  q: parseAsString.withDefault(''),
  category: parseAsStringLiteral(SHOP_CATEGORY_VALUES).withDefault('all'),
  brand: parseAsArrayOf(parseAsString).withDefault([]),
  price: parseAsArrayOf(parseAsString).withDefault([]),
  size: parseAsArrayOf(parseAsInteger).withDefault([]),
  gender: parseAsStringLiteral(SHOP_GENDER_VALUES).withDefault('all'),
  concentration: parseAsArrayOf(parseAsString).withDefault([]),
  notes: parseAsArrayOf(parseAsString).withDefault([]),
  sale: parseAsBoolean.withDefault(false),
  season: parseAsString.withDefault(''),
  view: parseAsString.withDefault(''),
  sort: parseAsStringLiteral(SHOP_SORT_VALUES).withDefault('popular'),
  perPage: parseAsInteger.withDefault(20),
  page: parseAsInteger.withDefault(1),
};

export type ShopQueryState = inferParserType<typeof shopSearchParamsParsers>;

export const DEFAULT_SHOP_QUERY_STATE: ShopQueryState = {
  q: '',
  category: 'all',
  brand: [],
  price: [],
  size: [],
  gender: 'all',
  concentration: [],
  notes: [],
  sale: false,
  season: '',
  view: '',
  sort: 'popular',
  perPage: 20,
  page: 1,
};

export type ShopFilterChipKey =
  | 'q'
  | 'category'
  | 'brand'
  | 'price'
  | 'size'
  | 'gender'
  | 'concentration'
  | 'notes'
  | 'sale'
  | 'season';

export interface ActiveShopFilterChip {
  readonly id: string;
  readonly key: ShopFilterChipKey;
  readonly value: string;
  readonly label: string;
}

const BRAND_LABEL_MAP = new Map<string, string>(
  SHOP_BRANDS.map((brand) => [brand.slug, brand.label]),
);
const CATEGORY_LABEL_MAP = new Map<ShopCategory, string>(
  SHOP_CATEGORIES.map((category) => [category.value, category.label]),
);
const PRICE_LABEL_MAP = new Map<string, string>(
  SHOP_PRICE_RANGES.map((range) => [range.id, range.label]),
);
const GENDER_LABEL_MAP = new Map<ShopGenderFilter, string>(
  SHOP_GENDERS.map((gender) => [gender.value, gender.label]),
);

export function getBrandLabel(slug: string): string {
  return (
    BRAND_LABEL_MAP.get(slug) ??
    slug
      .split('-')
      .map((part) => (part ? `${part[0]!.toUpperCase()}${part.slice(1)}` : ''))
      .join(' ')
  );
}

export function getActiveFilterChips(
  state: ShopQueryState,
  brandLabels?: ReadonlyMap<string, string>,
): ActiveShopFilterChip[] {
  const chips: ActiveShopFilterChip[] = [];

  if (state.q.trim().length > 0) {
    chips.push({
      id: `q:${state.q.trim()}`,
      key: 'q',
      value: state.q.trim(),
      label: `Search: “${state.q.trim()}”`,
    });
  }

  if (state.category !== 'all') {
    chips.push({
      id: `category:${state.category}`,
      key: 'category',
      value: state.category,
      label: `Category: ${CATEGORY_LABEL_MAP.get(state.category) ?? state.category}`,
    });
  }

  for (const slug of state.brand) {
    chips.push({
      id: `brand:${slug}`,
      key: 'brand',
      value: slug,
      label: `Brand: ${brandLabels?.get(slug) ?? getBrandLabel(slug)}`,
    });
  }

  for (const priceId of state.price) {
    chips.push({
      id: `price:${priceId}`,
      key: 'price',
      value: priceId,
      label: `Price: ${PRICE_LABEL_MAP.get(priceId) ?? priceId}`,
    });
  }

  for (const ml of state.size) {
    chips.push({
      id: `size:${ml}`,
      key: 'size',
      value: String(ml),
      label: `Size: ${ml} ml`,
    });
  }

  if (state.gender !== 'all') {
    chips.push({
      id: `gender:${state.gender}`,
      key: 'gender',
      value: state.gender,
      label: `Gender: ${GENDER_LABEL_MAP.get(state.gender) ?? state.gender}`,
    });
  }

  for (const conc of state.concentration) {
    chips.push({
      id: `concentration:${conc}`,
      key: 'concentration',
      value: conc,
      label: `Concentration: ${conc}`,
    });
  }

  for (const note of state.notes) {
    chips.push({
      id: `notes:${note}`,
      key: 'notes',
      value: note,
      label: `Note: ${note}`,
    });
  }

  if (state.sale) {
    chips.push({
      id: 'sale:true',
      key: 'sale',
      value: 'true',
      label: 'On Sale',
    });
  }

  if (state.season.trim().length > 0) {
    const seasonTitle = `${state.season.trim()[0]!.toUpperCase()}${state.season.trim().slice(1)}`;
    chips.push({
      id: `season:${state.season.trim()}`,
      key: 'season',
      value: state.season.trim(),
      label: `Season: ${seasonTitle}`,
    });
  }

  return chips;
}

export function hasActiveShopFilters(state: ShopQueryState): boolean {
  return getActiveFilterChips(state).length > 0;
}

export function getShopPageTitle(state: ShopQueryState): string {
  if (state.sale) {
    return 'Signature Fragrance Offers & Sale';
  }
  if (state.season.toLowerCase() === 'winter') {
    return 'Winter’s Most Wanted Scents';
  }
  if (state.gender === 'male') {
    return 'The Gentleman’s Collection';
  }
  if (state.gender === 'female') {
    return 'Her Signature Scent Collection';
  }
  if (state.sort === 'newest') {
    return 'New Arrivals in Fragrances';
  }
  if (state.view === 'brands') {
    return 'Curated Fragrance Houses “For You”';
  }
  return 'Our Collection of Perfumes “For You”';
}

export function getShopBreadcrumbLabel(state: ShopQueryState): string {
  if (state.category !== 'all') {
    return CATEGORY_LABEL_MAP.get(state.category) ?? 'All Products';
  }
  if (state.gender === 'male') {
    return 'Men';
  }
  if (state.gender === 'female') {
    return 'Women';
  }
  if (state.sale) {
    return 'Sale';
  }
  if (state.season.toLowerCase() === 'winter') {
    return 'Winter Collection';
  }
  if (state.brand.length === 1) {
    return getBrandLabel(state.brand[0]!);
  }
  return 'All Products';
}
