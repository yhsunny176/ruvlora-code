import type { PublicBrand } from '@ruvlora/shared';
import type {
  BrandDirectoryLink,
  BrandOfTheMonthConfig,
} from '@/components/layout/brands-mega-menu';
import {
  fetchCatalogProducts,
  fetchPublishedBrands,
  type CatalogFetchOptions,
} from '@/lib/catalog-api';
import type { CatalogListItem } from '@/lib/catalog-mappers';

/** Brands listed under "Featured" in the Brands menu. */
export const BRANDS_MENU_FEATURED_LIMIT = 5;

/** Best sellers scanned to pick the featured brands. */
const BEST_SELLER_SCAN = 24;

export interface BrandsMenuData {
  readonly featured: readonly BrandDirectoryLink[];
  /** `null` hides the spotlight (empty store or API down). */
  readonly brandOfTheMonth: BrandOfTheMonthConfig | null;
}

export const EMPTY_BRANDS_MENU: BrandsMenuData = { featured: [], brandOfTheMonth: null };

function brandHref(slug: string): string {
  return `/shop?brand=${encodeURIComponent(slug)}`;
}

/**
 * Featured = brands of the best-selling live products, topped up with published brands by
 * product count then name. Brand of the Month = brand of the #1 product, with its image.
 */
export function buildBrandsMenu(
  bestSellers: readonly CatalogListItem[],
  publishedBrands: readonly PublicBrand[],
): BrandsMenuData {
  const featured: BrandDirectoryLink[] = [];
  const seen = new Set<string>();
  const add = (slug: string, name: string): void => {
    if (!slug || !name || seen.has(slug) || featured.length >= BRANDS_MENU_FEATURED_LIMIT) return;
    seen.add(slug);
    featured.push({ id: slug, name, slug, href: brandHref(slug) });
  };

  const branded = bestSellers.filter((product) => product.brandSlug && product.brand);
  for (const product of branded) add(product.brandSlug, product.brand);

  const byCount = publishedBrands
    .filter((brand) => brand.productCount > 0)
    .sort((a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name));
  for (const brand of byCount) add(brand.slug, brand.name);

  const top = branded[0];
  const brandOfTheMonth: BrandOfTheMonthConfig | null = top
    ? {
        name: top.brand,
        slug: top.brandSlug,
        href: brandHref(top.brandSlug),
        imageSrc: top.imageSrc,
        imageAlt: `${top.brand} — Brand of the Month`,
        ctaLabel: 'Explore Now',
      }
    : null;

  return { featured, brandOfTheMonth };
}

/** Live Brands menu data; any API failure gives an empty menu, never invented brands. */
export async function fetchBrandsMenu(options: CatalogFetchOptions = {}): Promise<BrandsMenuData> {
  const [products, brands] = await Promise.all([
    fetchCatalogProducts({ sort: 'best_selling', limit: BEST_SELLER_SCAN }, options),
    fetchPublishedBrands(options),
  ]);
  if (!products.ok && !brands.ok) return EMPTY_BRANDS_MENU;
  return buildBrandsMenu(products.ok ? products.data.items : [], brands.ok ? brands.data : []);
}
