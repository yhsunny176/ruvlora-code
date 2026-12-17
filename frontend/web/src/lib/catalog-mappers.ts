import {
  VARIANT_TYPE_LABELS,
  type BrandCategory,
  type PublicImage,
  type PublicProductDetail,
  type PublicProductSummary,
  type PublicStockState,
  type PublicVariant,
} from '@ruvlora/shared';
import type { StorefrontProduct } from '@/components/product/product-card';
import type { VariantTypeLabel } from '@/lib/product-details';

/** Neutral image used only when a product has no usable image URL. */
export const CATALOG_IMAGE_PLACEHOLDER = '/products/placeholder.svg';

// ---------------------------------------------------------------------------
// View models (live catalog). Built only from API data; nothing is invented.
// ---------------------------------------------------------------------------

export interface CatalogListItem extends StorefrontProduct {
  readonly brandSlug: string;
  readonly brandCategory: BrandCategory | null;
  readonly gender: string;
  readonly concentration: string;
  readonly scentFamily: string | null;
  readonly sizesMl: readonly number[];
  readonly defaultSizeMl: number;
  /** Real variant UUID a card adds to the cart; `null` when the product has no variants. */
  readonly defaultVariantId: string | null;
  readonly defaultFormatLabel: CatalogVariant['formatLabel'];
  readonly stockState: PublicStockState;
  readonly inStock: boolean;
  readonly discountPercent: number;
  readonly isFeatured: boolean;
  readonly isNewArrival: boolean;
  readonly isBestSeller: boolean;
  readonly createdAt: string;
}

export interface CatalogVariant {
  readonly id: string;
  readonly sizeMl: number;
  readonly variantType: PublicVariant['variantType'];
  readonly formatLabel: VariantTypeLabel;
  readonly note: string | null;
  readonly variantName: string | null;
  readonly priceBdt: number;
  readonly compareAtPriceBdt?: number;
  readonly stockState: PublicStockState;
  readonly inStock: boolean;
  readonly isMain: boolean;
}

export interface CatalogImage {
  readonly id: string;
  readonly src: string;
  readonly alt: string;
  /** Linked variant UUID; null = a main image. */
  readonly variantId: string | null;
}

export interface CatalogNote {
  readonly name: string;
  readonly category: string;
}

export interface CatalogPerformance {
  readonly longevityLabel: string | null;
  readonly longevityScore: number | null;
  readonly sillageLabel: string | null;
  readonly sillageScore: number | null;
  readonly bestSeason: string | null;
}

export interface CatalogProductDetail extends CatalogListItem {
  readonly genderLabel: string;
  readonly concentrationLabel: string;
  readonly shortDescription: string | null;
  readonly storyParagraphs: readonly string[];
  readonly features: readonly string[];
  readonly tags: readonly string[];
  readonly seasons: readonly string[];
  readonly occasions: readonly string[];
  readonly perfumer: string | null;
  readonly releaseYear: number | null;
  readonly performance: CatalogPerformance;
  readonly notes: readonly string[];
  readonly notePyramid: {
    readonly top: readonly CatalogNote[];
    readonly heart: readonly CatalogNote[];
    readonly base: readonly CatalogNote[];
  };
  readonly variants: readonly CatalogVariant[];
  readonly images: readonly CatalogImage[];
  readonly faqs: readonly {
    readonly id: string;
    readonly question: string;
    readonly answer: string;
  }[];
  readonly related: readonly CatalogListItem[];
  readonly seo: PublicProductDetail['seo'];
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

const GENDER_LABELS: Record<string, string> = { male: 'Men', female: 'Women', unisex: 'Unisex' };

const CONCENTRATION_LABELS: Record<string, string> = {
  EDP: 'Eau de Parfum',
  EDT: 'Eau de Toilette',
  EDC: 'Eau de Cologne',
  Parfum: 'Parfum',
  'Extrait de Parfum': 'Extrait de Parfum',
  Attar: 'Concentrated Attar',
};

const LONGEVITY: Record<string, { label: string; score: number }> = {
  moderate: { label: 'Moderate', score: 3 },
  long_lasting: { label: 'Long Lasting', score: 4 },
  eternal: { label: 'Eternal', score: 5 },
};

const SILLAGE: Record<string, { label: string; score: number }> = {
  intimate: { label: 'Intimate', score: 2 },
  moderate: { label: 'Moderate', score: 3 },
  strong: { label: 'Strong', score: 4 },
  enormous: { label: 'Enormous', score: 5 },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Absolute http(s) URLs and site-local paths pass through; bare R2 keys are joined onto
 * `NEXT_PUBLIC_MEDIA_URL`. Anything else (other schemes, keys without a base) yields null.
 */
export function resolveMediaUrl(
  url: string | null | undefined,
  mediaBaseUrl: string | undefined,
): string | null {
  const value = url?.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//')) return null;
  const base = mediaBaseUrl?.trim().replace(/\/+$/, '');
  return base ? `${base}/${value.replace(/^\/+/, '')}` : null;
}

function higherThan(price: number, compareAt: number | null): number | undefined {
  return compareAt !== null && compareAt > price ? compareAt : undefined;
}

function discountPercent(price: number, compareAt: number | undefined): number {
  return compareAt ? Math.round(((compareAt - price) / compareAt) * 100) : 0;
}

function imageOrPlaceholder(image: PublicImage | null, mediaBaseUrl: string | undefined) {
  return resolveMediaUrl(image?.url, mediaBaseUrl) ?? CATALOG_IMAGE_PLACEHOLDER;
}

function collectText(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const record = node as { text?: unknown; content?: unknown };
  if (typeof record.text === 'string') return record.text;
  return Array.isArray(record.content) ? record.content.map(collectText).join('') : '';
}

/** Plain-text paragraphs from a Tiptap document. Text is never parsed as HTML. */
export function extractStoryParagraphs(doc: unknown): string[] {
  if (!doc || typeof doc !== 'object') return [];
  const content = (doc as { content?: unknown }).content;
  if (!Array.isArray(content)) return [];

  const paragraphs: string[] = [];
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const { type, content: children } = node as { type?: unknown; content?: unknown };
    if (type === 'paragraph' || type === 'heading' || type === 'blockquote') {
      const text = collectText(node).trim();
      if (text) paragraphs.push(text);
      return;
    }
    if (Array.isArray(children)) children.forEach(visit);
  };
  content.forEach(visit);
  return paragraphs;
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

export function toCatalogListItem(
  product: PublicProductSummary,
  mediaBaseUrl: string | undefined,
): CatalogListItem {
  // Cards show the price of the variant they add to the cart.
  const sold = product.defaultVariant;
  const price = sold?.price ?? product.price;
  const compareAt = higherThan(price, sold ? sold.compareAtPrice : product.compareAtPrice);
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    brand: product.brand?.name ?? '',
    brandSlug: product.brand?.slug ?? '',
    brandCategory: product.brand?.category ?? null,
    priceBdt: price,
    ...(compareAt !== undefined ? { compareAtPriceBdt: compareAt } : {}),
    imageSrc: imageOrPlaceholder(product.primaryImage, mediaBaseUrl),
    imageAlt: product.primaryImage?.alt?.trim() || product.name,
    gender: product.gender,
    concentration: product.concentration,
    scentFamily: product.scentFamily,
    sizesMl: product.sizesMl,
    defaultSizeMl: sold?.volumeMl ?? product.sizesMl[0] ?? 0,
    defaultVariantId: sold?.id ?? null,
    defaultFormatLabel: VARIANT_TYPE_LABELS[sold?.variantType ?? 'full_presentation'],
    // A card sells one variant: when that one is sold out, so is the card.
    stockState: sold?.stockState === 'out_of_stock' ? 'out_of_stock' : product.stockState,
    inStock: product.stockState !== 'out_of_stock' && sold?.stockState !== 'out_of_stock',
    discountPercent: discountPercent(price, compareAt),
    isFeatured: product.isFeatured,
    isNewArrival: product.isNewArrival,
    isBestSeller: product.isBestSeller,
    createdAt: product.createdAt,
  };
}

function toCatalogVariant(variant: PublicVariant): CatalogVariant {
  const compareAt = higherThan(variant.price, variant.compareAtPrice);
  return {
    id: variant.id,
    sizeMl: variant.volumeMl,
    variantType: variant.variantType,
    formatLabel: VARIANT_TYPE_LABELS[variant.variantType],
    note: variant.note ?? null,
    variantName: variant.variantName,
    priceBdt: variant.price,
    ...(compareAt !== undefined ? { compareAtPriceBdt: compareAt } : {}),
    stockState: variant.stockState,
    inStock: variant.stockState !== 'out_of_stock',
    isMain: variant.isMain,
  };
}

function pickDefaultSize(variants: readonly CatalogVariant[], fallback: number): number {
  const main = variants.find((v) => v.isMain && v.inStock);
  return (main ?? variants.find((v) => v.inStock) ?? variants[0])?.sizeMl ?? fallback;
}

export function toCatalogProductDetail(
  product: PublicProductDetail,
  mediaBaseUrl: string | undefined,
): CatalogProductDetail {
  const base = toCatalogListItem(product, mediaBaseUrl);
  const variants = product.variants.map(toCatalogVariant);
  const toNotes = (notes: PublicProductDetail['notePyramid']['top']) =>
    notes.map((n) => ({ name: n.name, category: n.category }));

  const images = product.images.flatMap((image, index) => {
    const src = resolveMediaUrl(image.url, mediaBaseUrl);
    return src
      ? [
          {
            id: `${product.id}-${index}`,
            src,
            alt: image.alt?.trim() || product.name,
            variantId: image.variantId ?? null,
          },
        ]
      : [];
  });

  const longevity = product.longevity ? LONGEVITY[product.longevity] : undefined;
  const sillage = product.sillage ? SILLAGE[product.sillage] : undefined;

  return {
    ...base,
    defaultSizeMl: pickDefaultSize(variants, base.defaultSizeMl),
    genderLabel: GENDER_LABELS[product.gender] ?? product.gender,
    concentrationLabel: CONCENTRATION_LABELS[product.concentration] ?? product.concentration,
    shortDescription: product.shortDescription,
    storyParagraphs: extractStoryParagraphs(product.descriptionJson),
    features: product.features,
    tags: product.tags,
    seasons: product.seasons,
    occasions: product.occasions,
    perfumer: product.perfumer,
    releaseYear: product.releaseYear,
    performance: {
      longevityLabel: longevity?.label ?? null,
      longevityScore: longevity?.score ?? null,
      sillageLabel: sillage?.label ?? null,
      sillageScore: sillage?.score ?? null,
      bestSeason: product.seasons.length > 0 ? product.seasons.join(', ') : null,
    },
    notes: [
      ...product.notePyramid.top,
      ...product.notePyramid.heart,
      ...product.notePyramid.base,
    ].map((n) => n.name),
    notePyramid: {
      top: toNotes(product.notePyramid.top),
      heart: toNotes(product.notePyramid.heart),
      base: toNotes(product.notePyramid.base),
    },
    variants,
    images,
    faqs: product.faqs,
    related: product.related.map((item) => toCatalogListItem(item, mediaBaseUrl)),
    seo: product.seo,
  };
}
