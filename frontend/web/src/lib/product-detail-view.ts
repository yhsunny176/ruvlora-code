import type { BrandCategory } from '@ruvlora/shared';
import type { CatalogProductDetail, CatalogVariant } from '@/lib/catalog-mappers';
import type { ProductDetail, ProductVariant } from '@/lib/product-details';

/**
 * Live catalog product -> the `ProductDetail` shape the PDP components render.
 * Data the public API does not expose (SKU, exact stock counts) is left empty
 * so the components hide it; nothing is invented.
 */

const CATEGORY_LABELS: Record<BrandCategory, string> = {
  'middle-eastern': 'Middle Eastern',
  designer: 'Designer',
  niche: 'Niche',
};

/** Matches the cart's default per-line cap; the API only reports a stock state. */
const AVAILABLE_STOCK_CAP = 10;

type Score = 1 | 2 | 3 | 4 | 5;

function toScore(value: number | null): Score | null {
  return value !== null && Number.isInteger(value) && value >= 1 && value <= 5
    ? (value as Score)
    : null;
}

function toGender(value: string): ProductDetail['gender'] {
  return value === 'male' || value === 'female' ? value : 'unisex';
}

function toVariant(variant: CatalogVariant): ProductVariant {
  return {
    id: variant.id,
    sizeMl: variant.sizeMl,
    variantType: variant.variantType,
    formatLabel: variant.formatLabel,
    note: variant.note,
    isMain: variant.isMain,
    sku: '',
    priceBdt: variant.priceBdt,
    ...(variant.compareAtPriceBdt !== undefined
      ? { compareAtPriceBdt: variant.compareAtPriceBdt }
      : {}),
    stockQuantity: variant.inStock ? AVAILABLE_STOCK_CAP : 0,
  };
}

export function toProductDetailView(product: CatalogProductDetail): ProductDetail {
  const variants = [...product.variants].sort((a, b) => a.sizeMl - b.sizeMl).map(toVariant);
  const images =
    product.images.length > 0
      ? product.images.map((image) => ({ ...image, caption: image.alt }))
      : [
          {
            id: `${product.id}-primary`,
            src: product.imageSrc,
            alt: product.imageAlt,
            caption: product.imageAlt,
            variantId: null,
          },
        ];

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    brand: product.brand,
    brandSlug: product.brandSlug,
    category: product.brandCategory,
    categoryLabel: product.brandCategory ? CATEGORY_LABELS[product.brandCategory] : '',
    gender: toGender(product.gender),
    genderLabel: product.genderLabel,
    concentration: product.concentration,
    concentrationLabel: product.concentrationLabel,
    notes: product.notes,
    notePyramid: product.notePyramid,
    performance: {
      longevityLabel: product.performance.longevityLabel ?? '',
      longevityScore: toScore(product.performance.longevityScore),
      sillageLabel: product.performance.sillageLabel ?? '',
      sillageScore: toScore(product.performance.sillageScore),
      bestSeason: product.performance.bestSeason ?? '',
      bestTime: '',
    },
    variants,
    defaultSizeMl: product.defaultSizeMl,
    images,
    summaryTagline: product.shortDescription?.trim() ?? '',
    storyParagraphs: product.storyParagraphs,
  };
}
