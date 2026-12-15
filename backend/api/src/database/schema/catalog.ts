import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  numeric,
  integer,
  timestamp,
  jsonb,
  primaryKey,
  index,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Brands Table
export const brands = pgTable(
  'brands',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 150 }).notNull(),
    slug: varchar('slug', { length: 150 }).notNull().unique(),
    logoUrl: text('logo_url'),
    description: text('description'),
    countryOfOrigin: varchar('country_of_origin', { length: 100 }),
    category: varchar('category', { length: 30 }),
    isActive: boolean('is_active').default(true).notNull(),
    metaTitle: varchar('meta_title', { length: 255 }),
    metaDescription: text('meta_description'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_brands_name_trgm').using('gin', sql`${table.name} gin_trgm_ops`),
    index('idx_brands_slug').on(table.slug),
  ],
);

// Fragrance Notes Table
export const fragranceNotes = pgTable(
  'fragrance_notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 100 }).notNull().unique(),
    slug: varchar('slug', { length: 100 }).notNull().unique(),
    category: varchar('category', { length: 50 }).notNull(),
    iconUrl: text('icon_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_notes_name_trgm').using('gin', sql`${table.name} gin_trgm_ops`),
    index('idx_notes_category').on(table.category),
  ],
);

// Products Table
export const products = pgTable(
  'products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    brandId: uuid('brand_id').references(() => brands.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 255 }).notNull(),
    slug: varchar('slug', { length: 255 }).notNull().unique(),
    shortDescription: text('short_description'),
    descriptionJson: jsonb('description_json').notNull(),
    features: jsonb('features').$type<string[]>().default([]).notNull(),
    concentration: varchar('concentration', { length: 50 }).notNull(),
    gender: varchar('gender', { length: 20 }).default('unisex').notNull(),
    scentFamily: varchar('scent_family', { length: 60 }),
    skuPrefix: varchar('sku_prefix', { length: 60 }),
    tags: jsonb('tags').$type<string[]>().default([]).notNull(),
    seasons: jsonb('seasons').$type<string[]>().default([]).notNull(),
    occasions: jsonb('occasions').$type<string[]>().default([]).notNull(),
    longevity: varchar('longevity', { length: 40 }),
    sillage: varchar('sillage', { length: 40 }),
    perfumer: varchar('perfumer', { length: 150 }),
    releaseYear: integer('release_year'),
    isActive: boolean('is_active').default(true).notNull(),
    isFeatured: boolean('is_featured').default(false).notNull(),
    isNewArrival: boolean('is_new_arrival').default(false).notNull(),
    stockStatus: varchar('stock_status', { length: 30 }).default('in_stock').notNull(),
    basePurchasePrice: numeric('base_purchase_price', { precision: 10, scale: 2 }),
    basePrice: numeric('base_price', { precision: 10, scale: 2 }).notNull(),
    discountType: varchar('discount_type', { length: 20 }),
    discountValue: numeric('discount_value', { precision: 10, scale: 2 }),
    sortOrder: integer('sort_order').default(0).notNull(),
    metaTitle: varchar('meta_title', { length: 255 }),
    metaDescription: text('meta_description'),
    ogImageUrl: text('og_image_url'),
    canonicalUrl: text('canonical_url'),
    noindex: boolean('noindex').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_products_name_trgm').using('gin', sql`${table.name} gin_trgm_ops`),
    index('idx_products_brand_id').on(table.brandId),
    index('idx_products_slug').on(table.slug),
    index('idx_products_is_active_featured').on(table.isActive, table.isFeatured),
  ],
);

// Product Notes Association (Pyramid: Top, Heart, Base)
export const productNotes = pgTable(
  'product_notes',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    noteId: uuid('note_id')
      .notNull()
      .references(() => fragranceNotes.id, { onDelete: 'cascade' }),
    noteType: varchar('note_type', { length: 20 }).notNull(), // 'top' | 'heart' | 'base'
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.noteId, table.noteType] }),
    index('idx_product_notes_product_id').on(table.productId),
    index('idx_product_notes_note_id').on(table.noteId),
  ],
);

// Product Variants (SKU, variant type, ml, BDT price, stock)
export const productVariants = pgTable(
  'product_variants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    variantType: varchar('variant_type', { length: 40 }).default('full_presentation').notNull(),
    variantName: varchar('variant_name', { length: 120 }),
    note: text('note'),
    sku: varchar('sku', { length: 100 }).notNull().unique(),
    volumeMl: integer('volume_ml').notNull(),
    purchasePrice: numeric('purchase_price', { precision: 10, scale: 2 }),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    compareAtPrice: numeric('compare_at_price', { precision: 10, scale: 2 }),
    discountType: varchar('discount_type', { length: 20 }),
    discountValue: numeric('discount_value', { precision: 10, scale: 2 }),
    stockQuantity: integer('stock_quantity').default(0).notNull(),
    lowStockThreshold: integer('low_stock_threshold').default(5).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    isMain: boolean('is_main').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_variants_product_id').on(table.productId),
    index('idx_variants_sku').on(table.sku),
    index('idx_variants_stock').on(table.stockQuantity),
  ],
);

// Product Images (WebP/AVIF from Cloudflare R2)
export const productImages = pgTable(
  'product_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    imageUrl: text('image_url').notNull(),
    altText: varchar('alt_text', { length: 255 }),
    sortOrder: integer('sort_order').default(0).notNull(),
    isPrimary: boolean('is_primary').default(false).notNull(),
  },
  (table) => [
    index('idx_product_images_product_id').on(table.productId),
    index('idx_product_images_sort').on(table.productId, table.sortOrder),
  ],
);

// Collections / Gift Sets
export const collections = pgTable(
  'collections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 150 }).notNull().unique(),
    name: varchar('name', { length: 150 }).notNull(),
    description: text('description'),
    isGiftSet: boolean('is_gift_set').default(false).notNull(),
    bannerUrl: text('banner_url'),
    isActive: boolean('is_active').default(true).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
  },
  (table) => [index('idx_collections_slug').on(table.slug)],
);

export const collectionProducts = pgTable(
  'collection_products',
  {
    collectionId: uuid('collection_id')
      .notNull()
      .references(() => collections.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').default(0).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.collectionId, table.productId] }),
    index('idx_col_prod_col_id').on(table.collectionId),
  ],
);

// Product FAQs
export const productFaqs = pgTable(
  'product_faqs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    question: text('question').notNull(),
    answer: text('answer').notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_product_faqs_product_id').on(table.productId)],
);

// Related Products
export const relatedProducts = pgTable(
  'related_products',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    relatedProductId: uuid('related_product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').default(0).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.relatedProductId] }),
    index('idx_related_products_product_id').on(table.productId),
  ],
);
