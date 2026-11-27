import type { StorefrontProduct } from '@/components/product/product-card';
import { SHOP_PRICE_RANGES, type ShopCategory, type ShopConcentration } from '@/lib/shop-constants';
import type { ShopQueryState } from '@/lib/search-params';

export interface ShopProduct extends StorefrontProduct {
  readonly brandSlug: string;
  readonly category: Exclude<ShopCategory, 'all'>;
  readonly gender: 'male' | 'female' | 'unisex';
  readonly concentration: ShopConcentration;
  readonly sizesMl: readonly number[];
  readonly defaultSizeMl: number;
  readonly notes: readonly string[];
  readonly season?: 'winter' | 'summer' | 'all-season';
  readonly isBestSeller?: boolean;
  readonly isNewArrival?: boolean;
  readonly popularityScore: number;
}

const IMG_LIQUID_BRUN = '/products/product-luquid-brun-french-avenue.webp';
const IMG_RAYHAAN_LION = '/products/product-rayhaan-lion.webp';

export const SHOP_CATALOG_PRODUCTS: readonly ShopProduct[] = [
  {
    id: 'shop-afnan-supremacy-collectors-edition',
    name: "Afnan Supremacy Collector's Edition",
    slug: 'afnan-supremacy-collectors-edition',
    brand: 'Afnan',
    brandSlug: 'afnan',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'EDP',
    sizesMl: [10, 100, 150],
    defaultSizeMl: 100,
    notes: ['Citrus', 'Woody', 'Amber', 'Musk'],
    season: 'all-season',
    isBestSeller: true,
    isNewArrival: true,
    popularityScore: 99,
    priceBdt: 5300,
    compareAtPriceBdt: 6390,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: "Afnan Supremacy Collector's Edition Eau de Parfum bottle",
  },
  {
    id: 'shop-french-avenue-liquid-brun',
    name: 'French Avenue Liquid Brun',
    slug: 'french-avenue-liquid-brun',
    brand: 'French Avenue',
    brandSlug: 'french-avenue',
    category: 'middle-eastern',
    gender: 'unisex',
    concentration: 'EDP',
    sizesMl: [10, 50, 100],
    defaultSizeMl: 100,
    notes: ['Vanilla', 'Spicy', 'Gourmand', 'Woody'],
    season: 'winter',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 98,
    priceBdt: 2750,
    compareAtPriceBdt: 3300,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'French Avenue Liquid Brun Eau de Parfum bottle',
  },
  {
    id: 'shop-rayhaan-lion',
    name: 'Rayhaan Lion Eau de Parfum',
    slug: 'rayhaan-lion',
    brand: 'Rayhaan',
    brandSlug: 'rayhaan',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Citrus', 'Spicy', 'Amber', 'Woody'],
    season: 'winter',
    isBestSeller: true,
    isNewArrival: true,
    popularityScore: 96,
    priceBdt: 3150,
    compareAtPriceBdt: 3600,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Rayhaan Lion black and gold medallion perfume bottle',
  },
  {
    id: 'shop-armaf-club-de-nuit-intense-man',
    name: 'Armaf Club de Nuit Intense Man',
    slug: 'armaf-club-de-nuit-intense-man',
    brand: 'Armaf',
    brandSlug: 'armaf',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'Parfum',
    sizesMl: [100, 150, 200],
    defaultSizeMl: 150,
    notes: ['Citrus', 'Woody', 'Musk'],
    season: 'all-season',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 95,
    priceBdt: 4850,
    compareAtPriceBdt: 5850,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Armaf Club de Nuit Intense Man Limited Edition bottle',
  },
  {
    id: 'shop-lattafa-khamrah-qahwa',
    name: 'Lattafa Khamrah Qahwa',
    slug: 'lattafa-khamrah-qahwa',
    brand: 'Lattafa',
    brandSlug: 'lattafa',
    category: 'middle-eastern',
    gender: 'unisex',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Gourmand', 'Vanilla', 'Spicy', 'Amber'],
    season: 'winter',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 94,
    priceBdt: 2890,
    compareAtPriceBdt: 3500,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Lattafa Khamrah Qahwa warm spiced perfume bottle',
  },
  {
    id: 'shop-al-haramain-amber-oud-gold',
    name: 'Al Haramain Amber Oud Gold Edition',
    slug: 'al-haramain-amber-oud-gold',
    brand: 'Al Haramain',
    brandSlug: 'al-haramain',
    category: 'middle-eastern',
    gender: 'unisex',
    concentration: 'Extrait de Parfum',
    sizesMl: [10, 50, 100, 200],
    defaultSizeMl: 100,
    notes: ['Amber', 'Vanilla', 'Musk', 'Fresh'],
    season: 'all-season',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 93,
    priceBdt: 5400,
    compareAtPriceBdt: 6500,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Al Haramain Amber Oud Gold Edition bottle',
  },
  {
    id: 'shop-ahmed-al-maghribi-kaaf',
    name: 'Ahmed Al Maghribi Kaaf Extrait',
    slug: 'ahmed-al-maghribi-kaaf',
    brand: 'Ahmed Al Maghribi',
    brandSlug: 'ahmed-al-maghribi',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'Extrait de Parfum',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Fresh', 'Citrus', 'Woody', 'Musk'],
    season: 'summer',
    isBestSeller: true,
    isNewArrival: true,
    popularityScore: 92,
    priceBdt: 2450,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Ahmed Al Maghribi Kaaf Extrait bottle',
  },
  {
    id: 'shop-rasasi-hawas-ice',
    name: 'Rasasi Hawas Ice for Him',
    slug: 'rasasi-hawas-ice',
    brand: 'Rasasi',
    brandSlug: 'rasasi',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Fresh', 'Citrus', 'Amber', 'Musk'],
    season: 'summer',
    isBestSeller: true,
    isNewArrival: true,
    popularityScore: 91,
    priceBdt: 4200,
    compareAtPriceBdt: 5100,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Rasasi Hawas Ice for Him perfume bottle',
  },
  {
    id: 'shop-french-avenue-after-effect',
    name: 'French Avenue After Effect',
    slug: 'french-avenue-after-effect',
    brand: 'French Avenue',
    brandSlug: 'french-avenue',
    category: 'middle-eastern',
    gender: 'unisex',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Spicy', 'Vanilla', 'Woody', 'Amber'],
    season: 'winter',
    isBestSeller: false,
    isNewArrival: true,
    popularityScore: 89,
    priceBdt: 3100,
    compareAtPriceBdt: 4400,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'French Avenue After Effect bottle',
  },
  {
    id: 'shop-arabiyat-prestige-marwa',
    name: 'Arabiyat Prestige Marwa Velvet',
    slug: 'arabiyat-prestige-marwa-velvet',
    brand: 'Arabiyat Prestige',
    brandSlug: 'arabiyat-prestige',
    category: 'middle-eastern',
    gender: 'female',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Floral', 'Vanilla', 'Musk'],
    season: 'all-season',
    isBestSeller: false,
    isNewArrival: true,
    popularityScore: 88,
    priceBdt: 2650,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Arabiyat Prestige Marwa Velvet feminine perfume bottle',
  },
  {
    id: 'shop-afnan-9pm-rebel',
    name: 'Afnan 9PM Rebel Eau de Parfum',
    slug: 'afnan-9pm-rebel',
    brand: 'Afnan',
    brandSlug: 'afnan',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Gourmand', 'Woody', 'Amber', 'Vanilla'],
    season: 'winter',
    isBestSeller: true,
    isNewArrival: true,
    popularityScore: 87,
    priceBdt: 3450,
    compareAtPriceBdt: 4150,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Afnan 9PM Rebel perfume bottle',
  },
  {
    id: 'shop-amouage-reflection-man',
    name: 'Amouage Reflection Man',
    slug: 'amouage-reflection-man',
    brand: 'Amouage',
    brandSlug: 'amouage',
    category: 'niche',
    gender: 'male',
    concentration: 'EDP',
    sizesMl: [10, 50, 100],
    defaultSizeMl: 100,
    notes: ['Floral', 'Woody', 'Spicy', 'Musk'],
    season: 'all-season',
    isBestSeller: false,
    isNewArrival: false,
    popularityScore: 86,
    priceBdt: 34500,
    compareAtPriceBdt: 39000,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Amouage Reflection Man niche fragrance bottle',
  },
  {
    id: 'shop-amouage-guidance',
    name: 'Amouage Guidance Eau de Parfum',
    slug: 'amouage-guidance',
    brand: 'Amouage',
    brandSlug: 'amouage',
    category: 'niche',
    gender: 'female',
    concentration: 'EDP',
    sizesMl: [10, 50, 100],
    defaultSizeMl: 100,
    notes: ['Floral', 'Amber', 'Woody', 'Vanilla'],
    season: 'winter',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 85,
    priceBdt: 38900,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Amouage Guidance luxury niche bottle',
  },
  {
    id: 'shop-parfums-de-marly-althair',
    name: 'Parfums de Marly Althaïr',
    slug: 'parfums-de-marly-althair',
    brand: 'Parfums de Marly',
    brandSlug: 'parfums-de-marly',
    category: 'niche',
    gender: 'male',
    concentration: 'EDP',
    sizesMl: [10, 50, 100, 150],
    defaultSizeMl: 100,
    notes: ['Vanilla', 'Spicy', 'Woody', 'Amber'],
    season: 'winter',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 84,
    priceBdt: 32500,
    compareAtPriceBdt: 36500,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Parfums de Marly Althair niche perfume bottle',
  },
  {
    id: 'shop-parfums-de-marly-delina',
    name: 'Parfums de Marly Delina Exclusif',
    slug: 'parfums-de-marly-delina-exclusif',
    brand: 'Parfums de Marly',
    brandSlug: 'parfums-de-marly',
    category: 'niche',
    gender: 'female',
    concentration: 'Parfum',
    sizesMl: [10, 50, 100],
    defaultSizeMl: 50,
    notes: ['Floral', 'Vanilla', 'Oud', 'Musk'],
    season: 'all-season',
    isBestSeller: false,
    isNewArrival: true,
    popularityScore: 83,
    priceBdt: 35800,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Parfums de Marly Delina Exclusif bottle',
  },
  {
    id: 'shop-xerjoff-naxos',
    name: 'Xerjoff XJ 1861 Naxos',
    slug: 'xerjoff-xj-1861-naxos',
    brand: 'Xerjoff',
    brandSlug: 'xerjoff',
    category: 'niche',
    gender: 'unisex',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Citrus', 'Vanilla', 'Gourmand', 'Spicy'],
    season: 'winter',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 82,
    priceBdt: 28500,
    compareAtPriceBdt: 32500,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Xerjoff Naxos luxury perfume bottle',
  },
  {
    id: 'shop-xerjoff-alexandria-ii',
    name: 'Xerjoff Alexandria II Extrait',
    slug: 'xerjoff-alexandria-ii-extrait',
    brand: 'Xerjoff',
    brandSlug: 'xerjoff',
    category: 'niche',
    gender: 'unisex',
    concentration: 'Extrait de Parfum',
    sizesMl: [50, 100],
    defaultSizeMl: 100,
    notes: ['Oud', 'Woody', 'Amber', 'Floral'],
    season: 'winter',
    isBestSeller: false,
    isNewArrival: true,
    popularityScore: 81,
    priceBdt: 64500,
    compareAtPriceBdt: 72000,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Xerjoff Alexandria II Extrait bottle',
  },
  {
    id: 'shop-dior-sauvage-elixir',
    name: 'Dior Sauvage Elixir',
    slug: 'dior-sauvage-elixir',
    brand: 'Dior',
    brandSlug: 'dior',
    category: 'designer',
    gender: 'male',
    concentration: 'Parfum',
    sizesMl: [10, 50, 100],
    defaultSizeMl: 100,
    notes: ['Spicy', 'Woody', 'Amber'],
    season: 'winter',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 80,
    priceBdt: 21500,
    compareAtPriceBdt: 25900,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Dior Sauvage Elixir designer fragrance bottle',
  },
  {
    id: 'shop-dior-miss-dior-blooming',
    name: 'Dior Miss Dior Blooming Bouquet',
    slug: 'dior-miss-dior-blooming-bouquet',
    brand: 'Dior',
    brandSlug: 'dior',
    category: 'designer',
    gender: 'female',
    concentration: 'EDT',
    sizesMl: [50, 100, 150],
    defaultSizeMl: 100,
    notes: ['Floral', 'Fresh', 'Musk'],
    season: 'summer',
    isBestSeller: false,
    isNewArrival: false,
    popularityScore: 79,
    priceBdt: 16800,
    compareAtPriceBdt: 19200,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Dior Miss Dior Blooming Bouquet Eau de Toilette',
  },
  {
    id: 'shop-khadlaj-island-vanilla-dunes',
    name: 'Khadlaj Island Vanilla Dunes',
    slug: 'khadlaj-island-vanilla-dunes',
    brand: 'Khadlaj',
    brandSlug: 'khadlaj',
    category: 'middle-eastern',
    gender: 'unisex',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Vanilla', 'Gourmand', 'Amber'],
    season: 'winter',
    isBestSeller: false,
    isNewArrival: true,
    popularityScore: 78,
    priceBdt: 2950,
    compareAtPriceBdt: 3550,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Khadlaj Island Vanilla Dunes perfume bottle',
  },
  {
    id: 'shop-lattafa-yara-tous',
    name: 'Lattafa Yara Tous Eau de Parfum',
    slug: 'lattafa-yara-tous',
    brand: 'Lattafa',
    brandSlug: 'lattafa',
    category: 'middle-eastern',
    gender: 'female',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Floral', 'Vanilla', 'Musk'],
    season: 'summer',
    isBestSeller: true,
    isNewArrival: false,
    popularityScore: 77,
    priceBdt: 2150,
    compareAtPriceBdt: 2600,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Lattafa Yara Tous Eau de Parfum bottle',
  },
  {
    id: 'shop-armaf-club-de-nuit-woman',
    name: 'Armaf Club de Nuit Woman',
    slug: 'armaf-club-de-nuit-woman',
    brand: 'Armaf',
    brandSlug: 'armaf',
    category: 'middle-eastern',
    gender: 'female',
    concentration: 'EDP',
    sizesMl: [100, 200],
    defaultSizeMl: 100,
    notes: ['Floral', 'Citrus', 'Vanilla'],
    season: 'all-season',
    isBestSeller: false,
    isNewArrival: false,
    popularityScore: 76,
    priceBdt: 3600,
    compareAtPriceBdt: 4350,
    imageSrc: IMG_LIQUID_BRUN,
    imageAlt: 'Armaf Club de Nuit Woman bottle',
  },
  {
    id: 'shop-ahmed-al-maghribi-bin-sheikh',
    name: 'Ahmed Al Maghribi Bin Sheikh Attar',
    slug: 'ahmed-al-maghribi-bin-sheikh',
    brand: 'Ahmed Al Maghribi',
    brandSlug: 'ahmed-al-maghribi',
    category: 'middle-eastern',
    gender: 'unisex',
    concentration: 'Attar',
    sizesMl: [10, 50],
    defaultSizeMl: 10,
    notes: ['Oud', 'Amber', 'Floral', 'Musk'],
    season: 'winter',
    isBestSeller: false,
    isNewArrival: true,
    popularityScore: 75,
    priceBdt: 1350,
    compareAtPriceBdt: 1650,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Ahmed Al Maghribi Bin Sheikh Attar bottle',
  },
  {
    id: 'shop-rayhaan-pacific-aura',
    name: 'Rayhaan Pacific Aura',
    slug: 'rayhaan-pacific-aura',
    brand: 'Rayhaan',
    brandSlug: 'rayhaan',
    category: 'middle-eastern',
    gender: 'male',
    concentration: 'EDP',
    sizesMl: [10, 100],
    defaultSizeMl: 100,
    notes: ['Citrus', 'Fresh', 'Woody'],
    season: 'summer',
    isBestSeller: false,
    isNewArrival: true,
    popularityScore: 74,
    priceBdt: 1890,
    imageSrc: IMG_RAYHAAN_LION,
    imageAlt: 'Rayhaan Pacific Aura fresh citrus perfume bottle',
  },
] as const;

export function getDiscountPercent(priceBdt: number, compareAtPriceBdt?: number): number {
  if (!compareAtPriceBdt || compareAtPriceBdt <= priceBdt) {
    return 0;
  }
  return Math.round(((compareAtPriceBdt - priceBdt) / compareAtPriceBdt) * 100);
}

const PRICE_RANGE_MAP = new Map(SHOP_PRICE_RANGES.map((range) => [range.id, range]));

export interface FilteredShopResult {
  readonly items: readonly ShopProduct[];
  readonly totalCount: number;
  readonly totalPages: number;
  readonly currentPage: number;
  readonly pageItems: readonly ShopProduct[];
}

export function filterAndSortShopProducts(
  products: readonly ShopProduct[],
  state: ShopQueryState,
): FilteredShopResult {
  const normalizedQuery = state.q.trim().toLowerCase();
  const normalizedSeason = state.season.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (normalizedQuery.length > 0) {
      const searchable = [
        product.name,
        product.brand,
        product.concentration,
        product.category,
        ...product.notes,
      ]
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(normalizedQuery)) {
        return false;
      }
    }

    if (state.category !== 'all' && product.category !== state.category) {
      return false;
    }

    if (state.brand.length > 0 && !state.brand.includes(product.brandSlug)) {
      return false;
    }

    if (state.price.length > 0) {
      const matchesAnyBracket = state.price.some((rangeId) => {
        const range = PRICE_RANGE_MAP.get(rangeId);
        if (!range) {
          return false;
        }
        return product.priceBdt >= range.min && product.priceBdt <= range.max;
      });
      if (!matchesAnyBracket) {
        return false;
      }
    }

    if (
      state.size.length > 0 &&
      !state.size.some((requestedMl) => product.sizesMl.includes(requestedMl))
    ) {
      return false;
    }

    if (state.gender !== 'all') {
      if (state.gender === 'unisex') {
        if (product.gender !== 'unisex') {
          return false;
        }
      } else if (product.gender !== state.gender && product.gender !== 'unisex') {
        return false;
      }
    }

    if (state.concentration.length > 0 && !state.concentration.includes(product.concentration)) {
      return false;
    }

    if (state.notes.length > 0) {
      const lowerNotes = product.notes.map((note) => note.toLowerCase());
      const hasNoteMatch = state.notes.some((selected) =>
        lowerNotes.includes(selected.toLowerCase()),
      );
      if (!hasNoteMatch) {
        return false;
      }
    }

    if (state.sale && getDiscountPercent(product.priceBdt, product.compareAtPriceBdt) === 0) {
      return false;
    }

    if (normalizedSeason.length > 0 && product.season !== normalizedSeason) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (state.sort) {
      case 'price-asc':
        return a.priceBdt - b.priceBdt;
      case 'price-desc':
        return b.priceBdt - a.priceBdt;
      case 'discount':
        return (
          getDiscountPercent(b.priceBdt, b.compareAtPriceBdt) -
          getDiscountPercent(a.priceBdt, a.compareAtPriceBdt)
        );
      case 'newest': {
        const aNew = a.isNewArrival ? 1 : 0;
        const bNew = b.isNewArrival ? 1 : 0;
        if (bNew !== aNew) {
          return bNew - aNew;
        }
        return b.popularityScore - a.popularityScore;
      }
      case 'best-selling': {
        const aBest = a.isBestSeller ? 1 : 0;
        const bBest = b.isBestSeller ? 1 : 0;
        if (bBest !== aBest) {
          return bBest - aBest;
        }
        return b.popularityScore - a.popularityScore;
      }
      case 'popular':
      default:
        return b.popularityScore - a.popularityScore;
    }
  });

  const safePerPage = state.perPage > 0 ? state.perPage : 20;
  const totalCount = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / safePerPage));
  const currentPage = Math.min(Math.max(1, state.page), totalPages);
  const startIndex = (currentPage - 1) * safePerPage;
  const pageItems = sorted.slice(startIndex, startIndex + safePerPage);

  return {
    items: sorted,
    totalCount,
    totalPages,
    currentPage,
    pageItems,
  };
}
