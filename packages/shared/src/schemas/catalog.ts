import { z } from 'zod';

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

export const ProductVariantSchema = z.object({
  id: z.string().uuid().optional(),
  productId: z.string().uuid().optional(),
  sku: z.string().min(3).max(100),
  volumeMl: z.number().int().positive('Volume in ml must be positive'),
  price: z.number().positive('Price in BDT must be positive'),
  compareAtPrice: z.number().positive().optional().nullable(),
  stockQuantity: z.number().int().min(0, 'Stock cannot be negative'),
  lowStockThreshold: z.number().int().min(1).default(5),
  isActive: z.boolean().default(true),
});

export const ProductNoteItemSchema = z.object({
  noteId: z.string().uuid(),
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

export const ProductInformationCreateSchema = z.object({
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
  gender: GenderEnum.default('unisex'),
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
    .min(1, 'Add at least one tag'),
  seasons: z.array(SeasonEnum).min(1, 'Select at least one season'),
  occasions: z.array(OccasionEnum).optional().nullable(),
  longevity: LongevityEnum,
  sillage: SillageEnum.optional().nullable(),
  perfumer: z.string().trim().max(150).optional().nullable(),
  releaseYear: z.number().int().min(1900).max(2100).optional().nullable(),
  stockStatus: StockStatusEnum.default('in_stock'),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  basePrice: z.number().min(0, 'Base price cannot be negative').default(0),
  notes: z.array(ProductNoteItemSchema).min(1, 'Assign at least one fragrance note'),
});

export const ProductInformationUpdateSchema = ProductInformationCreateSchema.partial();
