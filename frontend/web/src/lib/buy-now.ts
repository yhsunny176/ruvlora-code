import type { ProductDetail } from '@/lib/product-details';
import type { CartItemInput } from '@/stores/cart-store';

export interface BuyNowRequest {
  readonly sizeMl?: number | undefined;
  readonly qty?: number | undefined;
}

/**
 * Picks the variant for a `/checkout?buyNow=<slug>&size=&qty=` deep link: the requested
 * size, else the default size, else any in-stock variant. Returns `null` when the
 * product is sold out, so checkout never adds an item that cannot be ordered.
 */
export function resolveBuyNowCartItem(
  product: ProductDetail,
  request: BuyNowRequest,
): CartItemInput | null {
  const inStock = product.variants.filter((variant) => variant.stockQuantity > 0);
  const chosen =
    (request.sizeMl !== undefined
      ? inStock.find((variant) => variant.sizeMl === request.sizeMl)
      : undefined) ??
    inStock.find((variant) => variant.sizeMl === product.defaultSizeMl) ??
    inStock[0];
  if (!chosen) return null;

  const requestedQty =
    request.qty !== undefined && Number.isFinite(request.qty) ? Math.floor(request.qty) : 1;
  const quantity = Math.min(Math.max(1, requestedQty), chosen.stockQuantity);
  const image = product.images[0];

  return {
    productId: product.id,
    variantId: chosen.id,
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    concentration: product.concentrationLabel,
    sizeMl: chosen.sizeMl,
    formatLabel: chosen.formatLabel,
    priceBdt: chosen.priceBdt,
    compareAtPriceBdt: chosen.compareAtPriceBdt,
    imageSrc: image?.src ?? '/products/placeholder.svg',
    imageAlt: image?.alt ?? product.name,
    quantity,
    maxStock: chosen.stockQuantity,
  };
}
