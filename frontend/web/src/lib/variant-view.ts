import {
  ProductVariantTypeEnum,
  VARIANT_TYPE_LABELS,
  VARIANT_TYPE_SHORT_LABELS,
  type ProductVariantType,
  type VariantTypesSettings,
} from '@ruvlora/shared';
import type {
  ProductDetail,
  ProductGalleryImage,
  ProductVariant,
  VariantTypeLabel,
} from '@/lib/product-details';

export interface VariantTypeOption {
  readonly type: ProductVariantType;
  readonly label: VariantTypeLabel;
  /** For the tabs under 360 px. */
  readonly shortLabel: string;
}

export interface VariantView {
  /** Types the product has, in the order Full Presentation, Tester Unit, Decant. */
  readonly types: readonly VariantTypeOption[];
  readonly selectedType: ProductVariantType;
  readonly selectedVariant: ProductVariant;
  readonly sizesForType: readonly ProductVariant[];
  readonly galleryImages: readonly ProductGalleryImage[];
  /** Type badge next to the price; null for Full Presentation. */
  readonly badge: VariantTypeLabel | null;
  readonly sizeHeading: 'Bottle size' | 'Decant size';
  /** The type's standard text; null when it is empty. */
  readonly standardText: string | null;
  readonly note: string | null;
  readonly liveStatus: string;
}

const inStock = (v: ProductVariant): boolean => v.stockQuantity > 0;

/** Default size if in stock (the main variant first when types share it), else first in stock. */
export function getInitialVariant(product: ProductDetail): ProductVariant {
  const matches = product.variants.filter((v) => v.sizeMl === product.defaultSizeMl);
  const defaultMatch = matches.find((v) => v.isMain) ?? matches[0];
  if (defaultMatch && inStock(defaultMatch)) return defaultMatch;
  return product.variants.find(inStock) ?? defaultMatch ?? product.variants[0]!;
}

/** The variant a type tab selects: its first in-stock size, else its first size. */
export function variantForType(product: ProductDetail, type: ProductVariantType): ProductVariant {
  const ofType = product.variants.filter((v) => v.variantType === type);
  return ofType.find(inStock) ?? ofType[0] ?? getInitialVariant(product);
}

/**
 * Main images = unlinked + linked to the main variant. A non-main variant with its own images
 * shows only those; anything else shows the main images.
 */
function galleryFor(product: ProductDetail, variant: ProductVariant): ProductGalleryImage[] {
  if (!variant.isMain) {
    const own = product.images.filter((img) => img.variantId === variant.id);
    if (own.length > 0) return own;
  }
  const mainIds = new Set(product.variants.filter((v) => v.isMain).map((v) => v.id));
  const main = product.images.filter((img) => img.variantId === null || mainIds.has(img.variantId));
  // Every image is linked to a non-main variant: show them rather than an empty gallery.
  return main.length > 0 ? main : [...product.images];
}

export function buildVariantView(
  product: ProductDetail,
  selectedVariantId: string | null,
  typeCopy: VariantTypesSettings,
): VariantView {
  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? getInitialVariant(product);
  const selectedType = selectedVariant.variantType;
  const present = new Set(product.variants.map((v) => v.variantType));
  const label = VARIANT_TYPE_LABELS[selectedType];

  return {
    types: ProductVariantTypeEnum.options
      .filter((type) => present.has(type))
      .map((type) => ({
        type,
        label: VARIANT_TYPE_LABELS[type],
        shortLabel: VARIANT_TYPE_SHORT_LABELS[type],
      })),
    selectedType,
    selectedVariant,
    sizesForType: product.variants.filter((v) => v.variantType === selectedType),
    galleryImages: galleryFor(product, selectedVariant),
    badge: selectedType === 'full_presentation' ? null : label,
    sizeHeading: selectedType === 'decant' ? 'Decant size' : 'Bottle size',
    standardText: typeCopy[selectedType].trim() || null,
    note: selectedVariant.note?.trim() || null,
    liveStatus: `Selected ${label} ${selectedVariant.sizeMl} ml at ৳${selectedVariant.priceBdt.toLocaleString('en-US')}`,
  };
}
