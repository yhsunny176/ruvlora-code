import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  type inferParserType,
} from 'nuqs';

export const SHOP_CATEGORY_VALUES = ['all', 'middle-eastern', 'designer', 'niche'] as const;
export type ShopCategory = (typeof SHOP_CATEGORY_VALUES)[number];

export const SHOP_CATEGORIES: readonly { readonly value: ShopCategory; readonly label: string }[] =
  [
    { value: 'all', label: 'All Categories' },
    { value: 'middle-eastern', label: 'Middle Eastern' },
    { value: 'designer', label: 'Designer' },
    { value: 'niche', label: 'Niche' },
  ] as const;

export const SHOP_BRANDS: readonly { readonly slug: string; readonly label: string }[] = [
  { slug: 'afnan', label: 'Afnan' },
  { slug: 'ahmed-al-maghribi', label: 'Ahmed Al Maghribi' },
  { slug: 'al-haramain', label: 'Al Haramain' },
  { slug: 'arabiyat-prestige', label: 'Arabiyat Prestige' },
  { slug: 'armaf', label: 'Armaf' },
  { slug: 'amouage', label: 'Amouage' },
  { slug: 'french-avenue', label: 'French Avenue' },
  { slug: 'khadlaj', label: 'Khadlaj' },
  { slug: 'lattafa', label: 'Lattafa' },
  { slug: 'rasasi', label: 'Rasasi' },
  { slug: 'rayhaan', label: 'Rayhaan' },
  { slug: 'dior', label: 'Dior' },
  { slug: 'parfums-de-marly', label: 'Parfums de Marly' },
  { slug: 'xerjoff', label: 'Xerjoff' },
] as const;

export const INITIAL_VISIBLE_BRANDS_COUNT = 7;

export const SHOP_PRICE_RANGES: readonly {
  readonly id: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
}[] = [
  { id: '500-1499', label: '৳500 to ৳1,499', min: 500, max: 1499 },
  { id: '1500-1999', label: '৳1,500 to ৳1,999', min: 1500, max: 1999 },
  { id: '2000-2999', label: '৳2,000 to ৳2,999', min: 2000, max: 2999 },
  { id: '3000-4999', label: '৳3,000 to ৳4,999', min: 3000, max: 4999 },
  { id: '5000-9999', label: '৳5,000 to ৳9,999', min: 5000, max: 9999 },
  { id: '10000-29999', label: '৳10,000 to ৳29,999', min: 10000, max: 29999 },
  { id: '30000-59999', label: '৳30,000 to ৳59,999', min: 30000, max: 59999 },
  { id: '60000-100000', label: '৳60,000 to ৳100,000', min: 60000, max: 100000 },
] as const;

export const SHOP_SIZES_ML: readonly number[] = [10, 50, 100, 150, 200] as const;

export const SHOP_GENDER_VALUES = ['all', 'male', 'female', 'unisex'] as const;
export type ShopGenderFilter = (typeof SHOP_GENDER_VALUES)[number];

export const SHOP_GENDERS: readonly { readonly value: ShopGenderFilter; readonly label: string }[] =
  [
    { value: 'all', label: 'All Genders' },
    { value: 'male', label: 'Men' },
    { value: 'female', label: 'Women' },
    { value: 'unisex', label: 'Unisex' },
  ] as const;

export const SHOP_CONCENTRATIONS = ['EDP', 'EDT', 'Parfum', 'Extrait de Parfum', 'Attar'] as const;
export type ShopConcentration = (typeof SHOP_CONCENTRATIONS)[number];

export const SHOP_NOTE_FAMILIES = [
  'Woody',
  'Amber',
  'Vanilla',
  'Oud',
  'Citrus',
  'Floral',
  'Spicy',
  'Fresh',
  'Gourmand',
  'Musk',
] as const;

export const SHOP_SORT_VALUES = [
  'popular',
  'newest',
  'best-selling',
  'price-asc',
  'price-desc',
  'discount',
] as const;
export type ShopSortOption = (typeof SHOP_SORT_VALUES)[number];

export const SHOP_SORT_OPTIONS: readonly {
  readonly value: ShopSortOption;
  readonly label: string;
}[] = [
  { value: 'popular', label: 'Most Popular' },
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'best-selling', label: 'Best Selling' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'discount', label: 'Biggest Discount' },
] as const;

export const SHOP_PER_PAGE_OPTIONS = [12, 20, 40] as const;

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

export function getActiveFilterChips(state: ShopQueryState): ActiveShopFilterChip[] {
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
      label: `Brand: ${getBrandLabel(slug)}`,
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
