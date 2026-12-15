import {
  VARIANT_TYPE_LABELS,
  VARIANT_TYPE_SHORT_LABELS,
  type ProductVariantType,
} from '@ruvlora/shared';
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

/** Same limit as `AdminVariantInputSchema.note`. */
export const VARIANT_NOTE_MAX = 280;

export const VARIANT_TYPES_ORDER: readonly ProductVariantType[] = [
  'full_presentation',
  'tester_unit',
  'decant',
];

export const VARIANT_TYPE_CONFIG: Record<ProductVariantType, VariantTypeMeta> = {
  full_presentation: {
    type: 'full_presentation',
    label: VARIANT_TYPE_LABELS.full_presentation,
    shortLabel: VARIANT_TYPE_SHORT_LABELS.full_presentation,
    skuCode: 'FP',
    description: 'Sealed retail box & original bottle',
    sizes: [30, 50, 75, 100, 125, 150, 200],
    defaultSize: 100,
  },
  tester_unit: {
    type: 'tester_unit',
    label: VARIANT_TYPE_LABELS.tester_unit,
    shortLabel: VARIANT_TYPE_SHORT_LABELS.tester_unit,
    skuCode: 'TU',
    description: 'Authentic full-size bottle, plain/tester box',
    sizes: [50, 75, 100, 125, 200],
    defaultSize: 100,
  },
  decant: {
    type: 'decant',
    label: VARIANT_TYPE_LABELS.decant,
    shortLabel: VARIANT_TYPE_SHORT_LABELS.decant,
    skuCode: 'DC',
    description: 'Hand-decanted travel atomizer vial',
    sizes: [15, 20, 25, 30],
    defaultSize: 15,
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

/** Shared with the public catalog and order creation, so admin previews match checkout. */
export { computeNetVariantPrice } from '@ruvlora/shared';
