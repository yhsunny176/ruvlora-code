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
