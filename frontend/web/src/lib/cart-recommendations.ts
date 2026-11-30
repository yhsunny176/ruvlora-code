import { fetchCatalogProducts, type CatalogFetchOptions } from '@/lib/catalog-api';
import type { CatalogListItem } from '@/lib/catalog-mappers';

/** Cards in the cart page "You May Also Like" row. */
export const CART_RECOMMENDATION_LIMIT = 4;

/** Products fetched so the row can still fill after removing the ones already in the bag. */
export const CART_RECOMMENDATION_POOL_SIZE = 12;

/**
 * Popular live products for the cart page. A failed or unconfigured API yields `[]` so the
 * page hides the row; dummy products are never shown, because checkout rejects them.
 */
export async function fetchCartRecommendationPool(
  options: CatalogFetchOptions = {},
): Promise<readonly CatalogListItem[]> {
  const result = await fetchCatalogProducts(
    { sort: 'popular', limit: CART_RECOMMENDATION_POOL_SIZE },
    options,
  );
  return result.ok ? result.data.items : [];
}

/** Products not already in the bag, in-stock first, API order otherwise. */
export function pickCartRecommendations(
  pool: readonly CatalogListItem[],
  cartProductIds: readonly string[],
): CatalogListItem[] {
  const inBag = new Set(cartProductIds);
  const candidates = pool.filter((product) => !inBag.has(product.id));
  return [
    ...candidates.filter((product) => product.inStock),
    ...candidates.filter((product) => !product.inStock),
  ].slice(0, CART_RECOMMENDATION_LIMIT);
}
