/**
 * Variant pricing rules shared by the admin editor, the public catalog and order creation,
 * so the price a shopper sees is the price they are charged.
 *
 * `price` is the variant's selling price; an optional discount (percentage or flat BDT)
 * is taken off it. A flat discount is capped at the price, percentage reductions round
 * to whole taka.
 */

export type DiscountKind = 'percentage' | 'flat';

export function computeNetVariantPrice(
  sellingPrice: number,
  discountType: DiscountKind | string | null | undefined,
  discountValue: number | null | undefined,
): number {
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) return 0;
  const value = Number(discountValue);
  if (!Number.isFinite(value) || value <= 0) return sellingPrice;
  let reduction = 0;
  if (discountType === 'percentage') reduction = Math.round((sellingPrice * value) / 100);
  else if (discountType === 'flat') reduction = value;
  return Math.max(0, sellingPrice - Math.min(sellingPrice, reduction));
}

/** A discount must leave something to pay (a ৳0 sale is a gift line); null when it does. */
export function discountError(
  sellingPrice: number | null | undefined,
  discountType: DiscountKind | string | null | undefined,
  discountValue: number | null | undefined,
): string | null {
  if (!discountType || !discountValue || !sellingPrice) return null;
  if (discountType === 'percentage' && discountValue >= 100) {
    return 'Percentage discount must be below 100%';
  }
  if (discountType === 'flat' && discountValue >= sellingPrice) {
    return 'Flat discount must be below the selling price';
  }
  return null;
}

export interface VariantPricingInput {
  readonly price: number;
  readonly compareAtPrice: number | null;
  readonly discountType: DiscountKind | string | null;
  readonly discountValue: number | null;
}

export interface VariantPricing {
  /** What the customer pays. */
  readonly price: number;
  /** Struck-through "was" price, only when it is above `price`. */
  readonly compareAtPrice: number | null;
}

export function resolveVariantPricing(input: VariantPricingInput): VariantPricing {
  const net = computeNetVariantPrice(input.price, input.discountType, input.discountValue);
  const wasCandidates = [input.compareAtPrice ?? 0, net < input.price ? input.price : 0];
  const was = Math.max(...wasCandidates);
  return { price: net, compareAtPrice: was > net ? was : null };
}
