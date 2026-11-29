import { ProductWorkspacePublishSchema } from '@ruvlora/shared';

type Numeric = string | number | null | undefined;

interface ReadinessVariant {
  id?: string;
  variantType: string;
  variantName?: string | null;
  sku: string;
  volumeMl: number;
  purchasePrice?: Numeric;
  price: Numeric;
  compareAtPrice?: Numeric;
  discountType?: string | null;
  discountValue?: Numeric;
  stockQuantity: number;
  lowStockThreshold: number;
  isActive: boolean;
  isMain: boolean;
}

interface ReadinessImage {
  id?: string;
  variantId?: string | null;
  imageUrl: string;
  altText?: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

/** The subset of a hydrated admin product record that publishing is validated against. */
export interface PublishReadinessRecord {
  brandId: string | null;
  name: string;
  slug: string;
  concentration: string;
  gender: string;
  scentFamily: string | null;
  longevity: string | null;
  seasons: string[];
  occasions?: string[] | null;
  skuPrefix: string | null;
  shortDescription: string | null;
  descriptionJson: unknown;
  features: string[];
  tags: string[];
  stockStatus: string;
  isFeatured: boolean;
  isNewArrival: boolean;
  notes: Array<{ name: string; noteType: string }>;
  basePurchasePrice: Numeric;
  basePrice: Numeric;
  discountType: string | null;
  discountValue: Numeric;
  metaTitle: string | null;
  metaDescription: string | null;
  variants: ReadinessVariant[];
  images: ReadinessImage[];
}

const FIELD_LABELS: Record<string, string> = {
  brandId: 'Brand',
  scentFamily: 'Scent family',
  longevity: 'Longevity',
  shortDescription: 'Short description',
  basePurchasePrice: 'Base purchase price',
  basePrice: 'Base selling price',
  metaTitle: 'Meta title',
  metaDescription: 'Meta description',
};

function describeIssue(issue: { message: string; path: PropertyKey[] }): string {
  // Zod reports a missing field with a generic message; name the field instead.
  if (!issue.message.startsWith('Invalid input')) return issue.message;
  const field = String(issue.path[0] ?? '');
  return `${FIELD_LABELS[field] ?? field} is required`;
}

const toNumber = (value: Numeric): number | null =>
  value === null || value === undefined || value === '' ? null : Number(value);

/**
 * Runs a stored product through the same schema the editor's Publish button uses, so bulk
 * publishing from the product list cannot put an incomplete fragrance on the storefront.
 * Returns the unique blocker messages; an empty array means the product can be published.
 */
export function getPublishBlockers(record: PublishReadinessRecord): string[] {
  const result = ProductWorkspacePublishSchema.safeParse({
    saveMode: 'publish',
    brandId: record.brandId ?? undefined,
    name: record.name,
    slug: record.slug,
    concentration: record.concentration,
    gender: record.gender,
    scentFamily: record.scentFamily ?? undefined,
    longevity: record.longevity ?? undefined,
    seasons: record.seasons,
    occasions: record.occasions ?? null,
    skuPrefix: record.skuPrefix,
    shortDescription: record.shortDescription ?? undefined,
    descriptionJson: record.descriptionJson ?? undefined,
    features: record.features,
    tags: record.tags,
    stockStatus: record.stockStatus,
    isFeatured: record.isFeatured,
    isNewArrival: record.isNewArrival,
    notes: record.notes.map(({ name, noteType }) => ({ name, noteType })),
    basePurchasePrice: toNumber(record.basePurchasePrice) ?? undefined,
    basePrice: toNumber(record.basePrice) ?? undefined,
    discountType: record.discountType,
    discountValue: toNumber(record.discountValue),
    metaTitle: record.metaTitle ?? undefined,
    metaDescription: record.metaDescription ?? undefined,
    variants: record.variants.map((variant) => ({
      ...variant,
      purchasePrice: toNumber(variant.purchasePrice),
      price: toNumber(variant.price) ?? 0,
      compareAtPrice: toNumber(variant.compareAtPrice),
      discountValue: toNumber(variant.discountValue),
    })),
    images: record.images.map((image) => ({ ...image, altText: image.altText ?? '' })),
  });

  if (result.success) return [];
  return [...new Set(result.error.issues.map(describeIssue))];
}
