import type { ProductDiscountType, ProductVariantType } from '@ruvlora/shared';
import { slugifyText } from '@/lib/admin-products-client';

export interface VariantTypeMeta {
  type: ProductVariantType;
  label: string;
  shortLabel: string;
  skuCode: string;
  description: string;
  sizes: readonly number[];
  defaultSize: number;
}

export const VARIANT_TYPES_ORDER: readonly ProductVariantType[] = [
  'full_presentation',
  'tester_unit',
  'decant',
];

export const VARIANT_TYPE_CONFIG: Record<ProductVariantType, VariantTypeMeta> = {
  full_presentation: {
    type: 'full_presentation',
    label: 'Full Presentation',
    shortLabel: 'Full Box',
    skuCode: 'FP',
    description: 'Sealed retail box & original bottle',
    sizes: [30, 50, 75, 100, 125, 150, 200],
    defaultSize: 100,
  },
  tester_unit: {
    type: 'tester_unit',
    label: 'Tester Unit',
    shortLabel: 'Tester',
    skuCode: 'TU',
    description: 'Authentic full-size bottle, plain/tester box',
    sizes: [50, 75, 100, 125, 200],
    defaultSize: 100,
  },
  decant: {
    type: 'decant',
    label: 'Decant',
    shortLabel: 'Decant',
    skuCode: 'DC',
    description: 'Hand-decanted travel atomizer vial',
    sizes: [2, 3, 5, 10, 15, 30],
    defaultSize: 10,
  },
};

export function getVariantTypeLabel(type: ProductVariantType): string {
  return VARIANT_TYPE_CONFIG[type].label;
}

export function getVariantTypeShortLabel(type: ProductVariantType): string {
  return VARIANT_TYPE_CONFIG[type].shortLabel;
}

export function formatDefaultVariantName(type: ProductVariantType, volumeMl: number): string {
  return `${VARIANT_TYPE_CONFIG[type].label} — ${volumeMl} ml`;
}

export function buildSuggestedVariantSku(
  productName: string,
  skuPrefix: string,
  concentration: string,
  type: ProductVariantType,
  volumeMl: number,
): string {
  const prefix =
    skuPrefix.trim().toUpperCase() ||
    slugifyText(productName || 'RUVLORA')
      .toUpperCase()
      .replace(/-/g, '')
      .slice(0, 8);
  const concCode = concentration.replace(/\s+/g, '').toUpperCase().slice(0, 4);
  const typeCode = VARIANT_TYPE_CONFIG[type].skuCode;
  return `${prefix}-${concCode}-${typeCode}-${volumeMl}`;
}

export function computeNetVariantPrice(
  sellingPrice: number,
  discountType: ProductDiscountType,
  discountValue: number,
): number {
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) return 0;
  if (!Number.isFinite(discountValue) || discountValue <= 0) return sellingPrice;
  const reduction =
    discountType === 'percentage'
      ? Math.round((sellingPrice * discountValue) / 100)
      : discountValue;
  return Math.max(0, sellingPrice - Math.min(sellingPrice, reduction));
}
