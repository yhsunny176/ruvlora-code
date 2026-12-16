import { z } from 'zod';
import { discountError } from '../pricing';

/** Largest amount a `numeric(10,2)` price column holds. */
export const MAX_PRICE_BDT = 99_999_999.99;
const PRICE_TOO_LARGE = 'Amount is too large';

export const FragranceConcentrationEnum = z.enum([
  'EDT',
  'EDP',
  'Parfum',
  'Extrait de Parfum',
  'EDC',
  'Attar',
]);

export const GenderEnum = z.enum(['unisex', 'male', 'female']);

export const ScentFamilyEnum = z.enum([
  'Woody',
  'Amber / Oriental',
  'Floral',
  'Fresh / Citrus',
  'Gourmand',
  'Aromatic',
  'Spicy',
  'Oud / Leather',
  'Aquatic',
]);

export const LongevityEnum = z.enum(['moderate', 'long_lasting', 'eternal']);

export const SillageEnum = z.enum(['intimate', 'moderate', 'strong', 'enormous']);

export const StockStatusEnum = z.enum(['in_stock', 'low_stock', 'out_of_stock', 'pre_order']);

export const SeasonEnum = z.enum(['Spring', 'Summer', 'Fall', 'Winter', 'All-Season']);

export const OccasionEnum = z.enum([
  'Daily / Office',
  'Evening / Formal',
  'Date Night',
  'Casual',
  'Festive / Eid',
]);

export const NoteTierEnum = z.enum(['top', 'heart', 'base']);

export const NoteCategoryEnum = z.enum([
  'Citrus',
  'Floral',
  'Woody',
  'Oriental',
  'Fresh',
  'Gourmand',
  'Aromatic',
  'Spicy',
  'Leather',
  'Aquatic',
]);

/** Storefront shop category, set per brand (owner decision 2026-11-29). */
export const BrandCategoryEnum = z.enum(['middle-eastern', 'designer', 'niche']);

export const BrandSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2, 'Brand name must be at least 2 characters').max(150),
  slug: z
    .string()
    .min(2)
    .max(150)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be kebab-case'),
  logoUrl: z.string().url().optional().nullable(),
  description: z.string().optional().nullable(),
  countryOfOrigin: z.string().max(100).optional().nullable(),
  category: BrandCategoryEnum.optional().nullable(),
  isActive: z.boolean().default(true),
  metaTitle: z.string().max(255).optional().nullable(),
  metaDescription: z.string().optional().nullable(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});

export const FragranceNoteSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(100),
  category: NoteCategoryEnum,
  iconUrl: z.string().url().optional().nullable(),
});

export const ProductVariantTypeEnum = z.enum(['full_presentation', 'tester_unit', 'decant']);

/** One name per variant type for the storefront, cart, new orders and admin. */
export const VARIANT_TYPE_LABELS = {
  full_presentation: 'Full Presentation',
  tester_unit: 'Tester Unit',
  decant: 'Decant',
} as const satisfies Record<z.infer<typeof ProductVariantTypeEnum>, string>;

/** For tight spaces such as the type tabs under 360 px. */
export const VARIANT_TYPE_SHORT_LABELS = {
  full_presentation: 'Full Box',
  tester_unit: 'Tester',
  decant: 'Decant',
} as const satisfies Record<z.infer<typeof ProductVariantTypeEnum>, string>;

export const ProductVariantSchema = z.object({
  id: z.string().uuid().optional(),
  productId: z.string().uuid().optional(),
  variantType: ProductVariantTypeEnum.default('full_presentation'),
  sku: z.string().min(3).max(100),
  volumeMl: z.number().int().positive('Volume in ml must be positive'),
  price: z.number().positive('Price in BDT must be positive'),
  compareAtPrice: z.number().positive().optional().nullable(),
  stockQuantity: z.number().int().min(0, 'Stock cannot be negative'),
  lowStockThreshold: z.number().int().min(1).default(5),
  isActive: z.boolean().default(true),
});

export const MAX_NOTES_PER_TIER = 15;

export const ProductNoteItemSchema = z.object({
  name: z.string().trim().min(1).max(100),
  noteType: NoteTierEnum,
});

export const ProductSchema = z.object({
  id: z.string().uuid().optional(),
  brandId: z.string().uuid('Valid Brand ID required'),
  name: z.string().min(2).max(255),
  slug: z
    .string()
    .min(2)
    .max(255)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be kebab-case'),
  descriptionJson: z.record(z.string(), z.any()),
  concentration: FragranceConcentrationEnum,
  gender: GenderEnum.default('unisex'),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  basePrice: z.number().positive('Base price in BDT must be positive'),
  sortOrder: z.number().int().default(0),
  metaTitle: z.string().max(255).optional().nullable(),
  metaDescription: z.string().optional().nullable(),
  ogImageUrl: z.string().url().optional().nullable(),
  canonicalUrl: z.string().url().optional().nullable(),
  noindex: z.boolean().default(false),
  notes: z.array(ProductNoteItemSchema).default([]),
  variants: z.array(ProductVariantSchema).min(1, 'Product must have at least one variant'),
});

/** No defaults, so an update never resets fields it did not send. */
const productInformationFields = z.object({
  brandId: z.string().uuid('Valid Brand ID required'),
  name: z
    .string()
    .trim()
    .min(2, 'Product name must be at least 2 characters')
    .max(255, 'Product name must be at most 255 characters'),
  slug: z
    .string()
    .trim()
    .min(2, 'URL slug must be at least 2 characters')
    .max(255)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be kebab-case'),
  concentration: FragranceConcentrationEnum,
  gender: GenderEnum,
  scentFamily: ScentFamilyEnum,
  skuPrefix: z
    .string()
    .trim()
    .max(60, 'SKU prefix must be at most 60 characters')
    .optional()
    .nullable(),
  shortDescription: z
    .string()
    .trim()
    .min(10, 'Short description must be at least 10 characters')
    .max(400, 'Short description must be at most 400 characters'),
  descriptionJson: z.record(z.string(), z.any()),
  features: z
    .array(z.string().trim().min(1, 'Highlight cannot be empty').max(200))
    .min(1, 'Add at least one highlight'),
  tags: z
    .array(z.string().trim().min(1, 'Tag cannot be empty').max(50))
    .min(1, 'Add at least one tag')
    .max(10, 'Maximum 10 tags allowed'),
  seasons: z.array(SeasonEnum).min(1, 'Select at least one season'),
  occasions: z.array(OccasionEnum).optional().nullable(),
  longevity: LongevityEnum,
  sillage: SillageEnum.optional().nullable(),
  perfumer: z.string().trim().max(150).optional().nullable(),
  releaseYear: z.number().int().min(1900).max(2100).optional().nullable(),
  stockStatus: StockStatusEnum,
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  isNewArrival: z.boolean(),
  basePrice: z.number().min(0, 'Base price cannot be negative').max(MAX_PRICE_BDT, PRICE_TOO_LARGE),
  notes: z.array(ProductNoteItemSchema).min(1, 'Assign at least one fragrance note'),
});

export const ProductInformationCreateSchema = productInformationFields.extend({
  gender: productInformationFields.shape.gender.default('unisex'),
  stockStatus: productInformationFields.shape.stockStatus.default('in_stock'),
  // A new product has no variants or images yet, so it starts as a draft.
  isActive: productInformationFields.shape.isActive.default(false),
  isFeatured: productInformationFields.shape.isFeatured.default(false),
  isNewArrival: productInformationFields.shape.isNewArrival.default(false),
  basePrice: productInformationFields.shape.basePrice.default(0),
});

export const ProductInformationUpdateSchema = productInformationFields.partial();

export const ProductDiscountTypeEnum = z.enum(['percentage', 'flat']);

function discountLeavesPrice(
  ctx: z.RefinementCtx,
  path: (string | number)[],
  ...args: Parameters<typeof discountError>
): void {
  const message = discountError(...args);
  if (message) ctx.addIssue({ code: 'custom', path, message });
}

export const AdminVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  variantType: ProductVariantTypeEnum.default('full_presentation'),
  variantName: z.string().trim().max(120).optional().nullable(),
  sku: z.string().trim().min(2, 'SKU must be at least 2 characters').max(100),
  volumeMl: z.number().int().positive('Bottle size (ml) must be positive'),
  purchasePrice: z.number().min(0).max(MAX_PRICE_BDT, PRICE_TOO_LARGE).optional().nullable(),
  price: z.number().min(0, 'Selling price cannot be negative').max(MAX_PRICE_BDT, PRICE_TOO_LARGE),
  compareAtPrice: z.number().min(0).max(MAX_PRICE_BDT, PRICE_TOO_LARGE).optional().nullable(),
  discountType: ProductDiscountTypeEnum.optional().nullable(),
  discountValue: z.number().min(0).max(MAX_PRICE_BDT, PRICE_TOO_LARGE).optional().nullable(),
  stockQuantity: z.number().int().min(0, 'Stock cannot be negative').default(0),
  lowStockThreshold: z.number().int().min(1).default(5),
  isActive: z.boolean().default(true),
  isMain: z.boolean().default(false),
  /** Plain text shown to shoppers under the type text; '' clears it. */
  note: z
    .string()
    .trim()
    .max(280, 'Note must be at most 280 characters')
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
});

export const AdminImageInputSchema = z.object({
  id: z.string().uuid().optional(),
  variantId: z.string().uuid().optional().nullable(),
  variantSku: z.string().trim().max(100).optional().nullable(),
  imageUrl: z.string().trim().min(1, 'Image URL is required'),
  altText: z.string().trim().max(255).default(''),
  sortOrder: z.number().int().min(0).default(0),
  isPrimary: z.boolean().default(false),
});

export const AdminFaqInputSchema = z.object({
  id: z.string().uuid().optional(),
  question: z.string().trim().min(3, 'Question is required'),
  answer: z.string().trim().min(3, 'Answer is required'),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

const WorkspaceBaseFields = {
  brandId: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(2, 'Product name must be at least 2 characters').max(255),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be kebab-case')
    .max(255)
    .optional()
    .nullable(),
  concentration: FragranceConcentrationEnum.optional().default('EDP'),
  gender: GenderEnum.optional().default('unisex'),
  scentFamily: ScentFamilyEnum.optional().nullable(),
  longevity: LongevityEnum.optional().nullable(),
  sillage: SillageEnum.optional().nullable(),
  seasons: z.array(SeasonEnum).optional().default([]),
  occasions: z.array(OccasionEnum).optional().nullable(),
  skuPrefix: z.string().trim().max(60).optional().nullable(),
  shortDescription: z.string().trim().max(400).optional().nullable(),
  descriptionJson: z.record(z.string(), z.any()).optional(),
  features: z.array(z.string().trim()).optional().default([]),
  tags: z.array(z.string().trim()).max(10, 'Maximum 10 tags allowed').optional().default([]),
  stockStatus: StockStatusEnum.optional().default('in_stock'),
  isFeatured: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(false),
  notes: z.array(ProductNoteItemSchema).optional().default([]),
  basePurchasePrice: z.number().min(0).max(MAX_PRICE_BDT, PRICE_TOO_LARGE).optional().nullable(),
  basePrice: z.number().min(0).max(MAX_PRICE_BDT, PRICE_TOO_LARGE).optional().default(0),
  discountType: ProductDiscountTypeEnum.optional().nullable(),
  discountValue: z.number().min(0).max(MAX_PRICE_BDT, PRICE_TOO_LARGE).optional().nullable(),
  metaTitle: z.string().trim().max(255).optional().nullable(),
  metaDescription: z.string().trim().optional().nullable(),
  variants: z.array(AdminVariantInputSchema).optional(),
  images: z.array(AdminImageInputSchema).optional(),
  faqs: z.array(AdminFaqInputSchema).optional(),
  relatedProductIds: z.array(z.string().uuid()).optional(),
};

export const ProductWorkspaceDraftSchema = z.object({
  ...WorkspaceBaseFields,
  saveMode: z.literal('draft'),
});

export const ProductWorkspacePublishSchema = z.object({
  ...WorkspaceBaseFields,
  saveMode: z.literal('publish'),
  brandId: z.string().uuid('Brand is required before publishing'),
  slug: z
    .string()
    .trim()
    .min(2, 'URL slug is required')
    .max(255)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be kebab-case'),
  scentFamily: ScentFamilyEnum,
  longevity: LongevityEnum,
  seasons: z.array(SeasonEnum).min(1, 'Select at least one season'),
  shortDescription: z
    .string()
    .trim()
    .min(10, 'Short description must be at least 10 characters')
    .max(400),
  descriptionJson: z.record(z.string(), z.any()),
  features: z.array(z.string().trim().min(1)).min(1, 'Add at least one feature highlight'),
  tags: z
    .array(z.string().trim().min(1))
    .min(1, 'Add at least one tag')
    .max(10, 'Maximum 10 tags allowed'),
  notes: z.array(ProductNoteItemSchema).min(1, 'Assign at least one fragrance note'),
  basePurchasePrice: z
    .number()
    .positive('Base purchase price must be greater than 0')
    .max(MAX_PRICE_BDT, PRICE_TOO_LARGE),
  basePrice: z
    .number()
    .positive('Base selling price must be greater than 0')
    .max(MAX_PRICE_BDT, PRICE_TOO_LARGE),
  metaTitle: z.string().trim().min(2, 'Meta title is required').max(255),
  metaDescription: z.string().trim().min(10, 'Meta description must be at least 10 characters'),
  variants: z
    .array(
      AdminVariantInputSchema.extend({
        price: z
          .number()
          .positive('Variant selling price must be greater than 0')
          .max(MAX_PRICE_BDT, PRICE_TOO_LARGE),
      }),
    )
    .min(
      1,
      'Add at least one variant (Full Presentation, Tester Unit, or Decant) before publishing',
    ),
  images: z
    .array(
      AdminImageInputSchema.extend({
        altText: z.string().trim().min(2, 'Image alt text is required'),
      }),
    )
    .min(1, 'Upload a thumbnail image before publishing')
    .refine((imgs) => imgs.some((img) => img.isPrimary), {
      message: 'A primary thumbnail image is required',
    }),
});

export const ProductWorkspaceSaveSchema = z
  .discriminatedUnion('saveMode', [ProductWorkspaceDraftSchema, ProductWorkspacePublishSchema])
  .superRefine((p, ctx) => {
    discountLeavesPrice(ctx, ['discountValue'], p.basePrice, p.discountType, p.discountValue);
    p.variants?.forEach((v, i) =>
      discountLeavesPrice(
        ctx,
        ['variants', i, 'discountValue'],
        v.price,
        v.discountType,
        v.discountValue,
      ),
    );
  });

// ---------------------------------------------------------------------------
// ADMIN PRODUCT LIST
// ---------------------------------------------------------------------------

/** Stock state derived from active variants (not the stored `stock_status` column). */
export const AdminStockStateEnum = z.enum(['in_stock', 'low_stock', 'out_of_stock']);

export const AdminProductListQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((value) => (value ? value : undefined)),
  status: z.enum(['all', 'active', 'draft']).default('all'),
  stockState: AdminStockStateEnum.optional(),
  brandId: z.string().uuid().optional(),
  concentration: FragranceConcentrationEnum.optional(),
  gender: GenderEnum.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const AdminProductBulkStatusSchema = z.object({
  ids: z
    .array(z.string().uuid())
    .min(1, 'Select at least one product')
    .max(100, 'Select at most 100 products')
    .transform((ids) => [...new Set(ids)]),
  isActive: z.boolean(),
});

/** Most products one bulk-import request may create; the admin client sends larger files in chunks. */
export const MAX_BULK_IMPORT_PRODUCTS = 50;

/** CSV bulk import: each product is saved as a draft (images are added later in the editor). */
export const AdminProductBulkImportSchema = z.object({
  products: z
    .array(ProductWorkspaceDraftSchema)
    .min(1, 'Add at least one product')
    .max(MAX_BULK_IMPORT_PRODUCTS, `Send at most ${MAX_BULK_IMPORT_PRODUCTS} products per request`),
});

export const AdminProductBulkImportResultSchema = z.object({
  created: z.array(
    z.object({
      index: z.number().int(),
      id: z.string().uuid(),
      name: z.string(),
      slug: z.string(),
    }),
  ),
  failed: z.array(z.object({ index: z.number().int(), name: z.string(), error: z.string() })),
});

// ---------------------------------------------------------------------------
// PUBLIC STOREFRONT CATALOG
// ---------------------------------------------------------------------------

/** Query-string boolean: only `true`/`1` enable a flag; anything else leaves it unset. */
const QueryFlag = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((value) => (value === true || value === 'true' || value === '1' ? true : undefined));

const QueryText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

export const PublicProductSortEnum = z.enum([
  'popular',
  'newest',
  'best_selling',
  'price_asc',
  'price_desc',
  'discount',
]);

export const MAX_PUBLIC_NOTE_FILTERS = 10;
export const MAX_PUBLIC_LIST_FILTERS = 20;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Multi-value query param: accepts `a,b` or repeated `x=a&x=b`, trims, drops empties and
 * duplicates, then validates each entry. An empty list becomes `undefined` (no filter).
 */
const splitQueryList =
  (normalize: (entry: string) => string) =>
  (value: unknown): unknown => {
    if (value === undefined || value === null) return undefined;
    const raw = Array.isArray(value) ? value : [value];
    if (!raw.every((entry) => typeof entry === 'string')) return value;
    const entries = (raw as string[])
      .flatMap((entry) => entry.split(','))
      .map((entry) => normalize(entry.trim()))
      .filter(Boolean);
    return entries.length > 0 ? [...new Set(entries)] : undefined;
  };

const queryList = <T extends z.ZodType>(
  item: T,
  max: number,
  normalize: (entry: string) => string = (entry) => entry,
) => z.preprocess(splitQueryList(normalize), z.array(item).max(max).optional());

const slugItem = z.string().max(150).regex(SLUG_PATTERN, 'Invalid slug');
const lower = (entry: string) => entry.toLowerCase();

/** Price bracket `min-max` in whole BDT, e.g. `1500-1999`. */
export const PublicPriceRangeSchema = z
  .string()
  .regex(/^\d{1,7}-\d{1,7}$/, 'Price range must look like 1500-1999')
  .transform((value) => {
    const [min, max] = value.split('-').map(Number) as [number, number];
    return { min, max };
  })
  .refine((range) => range.min <= range.max, 'Price range min must not exceed max');

/** Case-insensitive season (`winter`, `all-season`) normalised to the stored value. */
const QuerySeason = z
  .string()
  .trim()
  .optional()
  .transform((value) => {
    if (!value) return undefined;
    return (
      SeasonEnum.options.find((season) => season.toLowerCase() === value.toLowerCase()) ?? value
    );
  })
  .pipe(SeasonEnum.optional());

export const PublicProductListQuerySchema = z
  .object({
    search: QueryText(120),
    /** Only these products (wishlist page); inactive ones simply drop out. */
    ids: queryList(z.string().uuid(), 50),
    brand: queryList(slugItem, MAX_PUBLIC_LIST_FILTERS, lower),
    notes: queryList(slugItem, MAX_PUBLIC_NOTE_FILTERS, lower),
    category: BrandCategoryEnum.optional(),
    /** `male` / `female` also include unisex products (shop behaviour); `unisex` is exact. */
    gender: GenderEnum.optional(),
    concentration: queryList(FragranceConcentrationEnum, FragranceConcentrationEnum.options.length),
    size: queryList(z.coerce.number().int().min(1).max(1000), 10),
    price: queryList(PublicPriceRangeSchema, 10),
    sale: QueryFlag,
    season: QuerySeason,
    scentFamily: ScentFamilyEnum.optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    bestSeller: QueryFlag,
    newArrival: QueryFlag,
    featured: QueryFlag,
    sort: PublicProductSortEnum.default('popular'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice must not exceed maxPrice',
    path: ['minPrice'],
  });

/** Public stock state; raw stock counts are never exposed to the storefront. */
export const PublicStockStateEnum = AdminStockStateEnum;

export const PublicVariantSchema = z.object({
  id: z.string().uuid(),
  variantType: ProductVariantTypeEnum,
  variantName: z.string().nullable(),
  volumeMl: z.number().int(),
  price: z.number(),
  compareAtPrice: z.number().nullable(),
  isMain: z.boolean(),
  stockState: PublicStockStateEnum,
  // Defaults keep older API responses parseable.
  note: z.string().nullable().default(null),
});

export const PublicImageSchema = z.object({
  url: z.string(),
  alt: z.string().nullable(),
  /** Linked variant; null = shown for every variant. */
  variantId: z.string().uuid().nullable().default(null),
});

export const PublicBrandRefSchema = z.object({
  name: z.string(),
  slug: z.string(),
  category: BrandCategoryEnum.nullable(),
});

export const PublicProductSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  brand: PublicBrandRefSchema.nullable(),
  concentration: z.string(),
  gender: z.string(),
  scentFamily: z.string().nullable(),
  /** Lowest active variant price (falls back to base price when no variants exist). */
  price: z.number(),
  compareAtPrice: z.number().nullable(),
  sizesMl: z.array(z.number().int()),
  /**
   * The variant a product card adds to the cart: cheapest in-stock variant, else the
   * cheapest overall. `null` when the product has no active variants (or an older API omits it).
   */
  defaultVariant: PublicVariantSchema.nullable().default(null),
  primaryImage: PublicImageSchema.nullable(),
  stockState: PublicStockStateEnum,
  isFeatured: z.boolean(),
  isNewArrival: z.boolean(),
  isBestSeller: z.boolean(),
  createdAt: z.string(),
});

export const PublicProductListResponseSchema = z.object({
  data: z.array(PublicProductSummarySchema),
  meta: z.object({
    page: z.number().int(),
    limit: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  }),
});

export const PublicNoteSchema = z.object({
  name: z.string(),
  slug: z.string(),
  category: z.string(),
  iconUrl: z.string().nullable(),
});

export const PublicProductDetailSchema = PublicProductSummarySchema.extend({
  shortDescription: z.string().nullable(),
  /** Tiptap JSON document; render with a renderer, never as raw HTML. */
  descriptionJson: z.unknown(),
  features: z.array(z.string()),
  tags: z.array(z.string()),
  seasons: z.array(z.string()),
  occasions: z.array(z.string()),
  longevity: z.string().nullable(),
  sillage: z.string().nullable(),
  perfumer: z.string().nullable(),
  releaseYear: z.number().int().nullable(),
  seo: z.object({
    metaTitle: z.string().nullable(),
    metaDescription: z.string().nullable(),
    ogImageUrl: z.string().nullable(),
    canonicalUrl: z.string().nullable(),
    noindex: z.boolean(),
  }),
  variants: z.array(PublicVariantSchema),
  images: z.array(PublicImageSchema),
  notePyramid: z.object({
    top: z.array(PublicNoteSchema),
    heart: z.array(PublicNoteSchema),
    base: z.array(PublicNoteSchema),
  }),
  faqs: z.array(z.object({ id: z.string().uuid(), question: z.string(), answer: z.string() })),
  related: z.array(PublicProductSummarySchema),
});

export const PublicBrandSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  logoUrl: z.string().nullable(),
  description: z.string().nullable(),
  countryOfOrigin: z.string().nullable(),
  category: BrandCategoryEnum.nullable(),
  productCount: z.number().int(),
});

export type BrandCategory = z.infer<typeof BrandCategoryEnum>;
export type PublicProductSort = z.infer<typeof PublicProductSortEnum>;
export type PublicProductListQuery = z.infer<typeof PublicProductListQuerySchema>;
export type PublicStockState = z.infer<typeof PublicStockStateEnum>;
export type PublicVariant = z.infer<typeof PublicVariantSchema>;
export type PublicImage = z.infer<typeof PublicImageSchema>;
export type PublicProductSummary = z.infer<typeof PublicProductSummarySchema>;
export type PublicProductListResponse = z.infer<typeof PublicProductListResponseSchema>;
export type PublicNote = z.infer<typeof PublicNoteSchema>;
export type PublicProductDetail = z.infer<typeof PublicProductDetailSchema>;
export type PublicBrand = z.infer<typeof PublicBrandSchema>;
