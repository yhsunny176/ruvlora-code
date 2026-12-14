import type {
  MenCollectionProduct,
  MenScentFamily,
} from '@/components/home/men-collection-section';
import type {
  WomenCollectionProduct,
  WomenScentFamily,
} from '@/components/home/women-collection-section';
import {
  fetchCatalogProducts,
  type CatalogFetchOptions,
  type CatalogListQuery,
} from '@/lib/catalog-api';
import type { CatalogListItem } from '@/lib/catalog-mappers';
import type { HomeSectionId } from '@/lib/home-layout';

/** Cards per landing-page section (the 4-column grids show two rows). */
export const HOME_SECTION_LIMIT = 8;

export interface HomeCatalog {
  readonly bestSelling: readonly CatalogListItem[];
  readonly winter: readonly CatalogListItem[];
  readonly men: readonly (CatalogListItem & MenCollectionProduct)[];
  readonly women: readonly (CatalogListItem & WomenCollectionProduct)[];
}

const MEN_FAMILIES: Record<string, Exclude<MenScentFamily, 'all'>> = {
  Woody: 'oud-wood',
  'Oud / Leather': 'oud-wood',
  Spicy: 'warm-spiced',
  'Amber / Oriental': 'warm-spiced',
  Gourmand: 'warm-spiced',
  'Fresh / Citrus': 'fresh-citrus',
  Aquatic: 'fresh-citrus',
  Aromatic: 'fresh-citrus',
};

const WOMEN_FAMILIES: Record<string, Exclude<WomenScentFamily, 'all'>> = {
  Floral: 'floral-musk',
  Gourmand: 'sweet-gourmand',
  'Amber / Oriental': 'warm-amber',
  Woody: 'warm-amber',
  'Oud / Leather': 'warm-amber',
  Spicy: 'warm-amber',
};

/** A family with no matching tab returns undefined: the product shows under "All" only. */
export function toMenFamily(
  scentFamily: string | null,
): Exclude<MenScentFamily, 'all'> | undefined {
  return scentFamily ? MEN_FAMILIES[scentFamily] : undefined;
}

export function toWomenFamily(
  scentFamily: string | null,
): Exclude<WomenScentFamily, 'all'> | undefined {
  return scentFamily ? WOMEN_FAMILIES[scentFamily] : undefined;
}

async function listOrEmpty(
  query: CatalogListQuery,
  options: CatalogFetchOptions,
): Promise<readonly CatalogListItem[]> {
  const result = await fetchCatalogProducts({ ...query, limit: HOME_SECTION_LIMIT }, options);
  return result.ok ? result.data.items : [];
}

/**
 * Live products for the landing page. A failed or empty list yields `[]` so the page can hide
 * that section; dummy products are never shown in place of the catalog. Lists for sections not
 * in `include` (hidden by the admin) are not requested.
 */
export async function fetchHomeCatalog(
  options: CatalogFetchOptions = {},
  include?: readonly HomeSectionId[],
): Promise<HomeCatalog> {
  const list = (id: HomeSectionId, query: CatalogListQuery) =>
    !include || include.includes(id) ? listOrEmpty(query, options) : Promise.resolve([]);
  const [bestSelling, winter, men, women] = await Promise.all([
    list('best_selling', { sort: 'best_selling' }),
    list('seasonal', { season: 'Winter', sort: 'popular' }),
    list('men', { gender: 'male', sort: 'popular' }),
    list('women', { gender: 'female', sort: 'popular' }),
  ]);

  return {
    bestSelling,
    winter,
    men: men.map((product) => {
      const family = toMenFamily(product.scentFamily);
      return family ? { ...product, family } : product;
    }),
    women: women.map((product) => {
      const family = toWomenFamily(product.scentFamily);
      return family ? { ...product, family } : product;
    }),
  };
}

/** True when no landing section has a product (empty store or API down). */
export function isHomeCatalogEmpty(home: HomeCatalog): boolean {
  return (
    home.bestSelling.length === 0 &&
    home.winter.length === 0 &&
    home.men.length === 0 &&
    home.women.length === 0
  );
}
