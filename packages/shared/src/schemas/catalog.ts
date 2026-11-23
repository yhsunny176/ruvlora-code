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
