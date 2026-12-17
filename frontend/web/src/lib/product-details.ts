import type { ProductVariantType, VARIANT_TYPE_LABELS } from '@ruvlora/shared';
import type { ShopCategory, ShopConcentration } from '@/lib/shop-constants';

export type VariantTypeLabel = (typeof VARIANT_TYPE_LABELS)[ProductVariantType];

// View-model types for the product detail page. Data comes from the live API via
// `lib/product-detail-view.ts`; no product records live in the storefront.
export type FragranceNoteCategory =
  | 'Citrus'
  | 'Floral'
  | 'Spicy'
  | 'Woody'
  | 'Amber'
  | 'Vanilla'
  | 'Gourmand'
  | 'Musk'
  | 'Oud'
  | 'Fresh'
  | 'Fruity'
  | 'Aromatic';

export interface FragranceNoteItem {
  readonly name: string;
  /** Live notes carry free-text categories from the admin; dummy data uses the union. */
  readonly category: FragranceNoteCategory | (string & {});
}

export interface FragranceNotePyramid {
  readonly top: readonly FragranceNoteItem[];
  readonly heart: readonly FragranceNoteItem[];
  readonly base: readonly FragranceNoteItem[];
}

export interface FragrancePerformance {
  /** Empty string when the product has no value; display sites skip empty labels. */
  readonly longevityLabel: string;
  readonly longevityScore: 1 | 2 | 3 | 4 | 5 | null;
  readonly sillageLabel: string;
  readonly sillageScore: 1 | 2 | 3 | 4 | 5 | null;
  readonly bestSeason: string;
  readonly bestTime: string;
}

export interface ProductVariant {
  readonly id: string;
  readonly sizeMl: number;
  readonly variantType: ProductVariantType;
  readonly formatLabel: VariantTypeLabel;
  /** Plain-text shopper note for this variant, or null. */
  readonly note: string | null;
  readonly isMain: boolean;
  /** Empty when unknown (the public API does not expose SKUs); the picker then hides it. */
  readonly sku: string;
  readonly priceBdt: number;
  readonly compareAtPriceBdt?: number;
  readonly stockQuantity: number;
}

export interface ProductGalleryImage {
  readonly id: string;
  readonly src: string;
  readonly alt: string;
  readonly caption: string;
  /** Variant this image belongs to; null = a main image (shown for every variant without its own). */
  readonly variantId: string | null;
}

export interface ProductDetail {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly brand: string;
  readonly brandSlug: string;
  /** `null` when the brand has no category set yet. */
  readonly category: Exclude<ShopCategory, 'all'> | null;
  readonly categoryLabel: string;
  readonly gender: 'male' | 'female' | 'unisex';
  readonly genderLabel: string;
  readonly concentration: ShopConcentration | (string & {});
  readonly concentrationLabel: string;
  readonly notes: readonly string[];
  readonly notePyramid: FragranceNotePyramid;
  readonly performance: FragrancePerformance;
  readonly variants: readonly ProductVariant[];
  readonly defaultSizeMl: number;
  readonly images: readonly ProductGalleryImage[];
  readonly summaryTagline: string;
  readonly storyParagraphs: readonly string[];
}
