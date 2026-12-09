import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  index,
  smallint,
  uniqueIndex,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { products } from './catalog';
import { customers } from './orders';
import { adminUsers } from './auth';

// Site Settings (DB-driven, cached with Next.js revalidate tag)
export const siteSettings = pgTable('site_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  key: varchar('key', { length: 100 }).notNull().unique(),
  valueJson: jsonb('value_json').notNull(),
  updatedBy: uuid('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 301 Redirects Manager
export const redirects = pgTable(
  'redirects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourcePath: varchar('source_path', { length: 500 }).notNull().unique(),
    targetPath: varchar('target_path', { length: 500 }).notNull(),
    statusCode: integer('status_code').default(301).notNull(), // 301 or 302
    isActive: boolean('is_active').default(true).notNull(),
    hitCount: integer('hit_count').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_redirects_source').on(table.sourcePath)],
);

// Blocked Entities (Fraud Prevention for COD)
export const blockedEntities = pgTable(
  'blocked_entities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    type: varchar('type', { length: 20 }).notNull(), // 'phone' | 'ip'
    value: varchar('value', { length: 100 }).notNull().unique(),
    reason: text('reason'),
    blockedBy: uuid('blocked_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_blocked_type_val').on(table.type, table.value)],
);

// Admin Audit Logs
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminId: uuid('admin_id').notNull(),
    action: varchar('action', { length: 100 }).notNull(),
    entity: varchar('entity', { length: 100 }).notNull(),
    entityId: uuid('entity_id'),
    diffJson: jsonb('diff_json'),
    ipAddress: varchar('ip_address', { length: 45 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_audit_logs_admin_created').on(table.adminId, table.createdAt)],
);

// Scheduled / Background Jobs Table (Postgres queue)
export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobType: varchar('job_type', { length: 100 }).notNull(),
    payloadJson: jsonb('payload_json'),
    status: varchar('status', { length: 30 }).default('pending').notNull(), // 'pending', 'processing', 'completed', 'failed'
    attempts: integer('attempts').default(0).notNull(),
    maxAttempts: integer('max_attempts').default(3).notNull(),
    errorMessage: text('error_message'),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_jobs_status_sched').on(table.status, table.scheduledAt)],
);

// Banners
export const banners = pgTable(
  'banners',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: varchar('title', { length: 255 }).notNull(),
    subtitle: varchar('subtitle', { length: 255 }),
    linkUrl: text('link_url'),
    desktopImageUrl: text('desktop_image_url').notNull(),
    mobileImageUrl: text('mobile_image_url'),
    buttonText: varchar('button_text', { length: 50 }),
    displayLocation: varchar('display_location', { length: 50 }).default('hero').notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    validFrom: timestamp('valid_from', { withTimezone: true }),
    validUntil: timestamp('valid_until', { withTimezone: true }),
  },
  (table) => [index('idx_banners_location_active').on(table.displayLocation, table.isActive)],
);

// CMS Pages (Tiptap structured JSON)
export const cmsPages = pgTable(
  'cms_pages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: varchar('title', { length: 255 }).notNull(),
    slug: varchar('slug', { length: 255 }).notNull().unique(),
    contentJson: jsonb('content_json').notNull(),
    isPublished: boolean('is_published').default(false).notNull(),
    metaTitle: varchar('meta_title', { length: 255 }),
    metaDescription: text('meta_description'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_cms_pages_slug').on(table.slug)],
);

// Reviews Table
export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    customerName: varchar('customer_name', { length: 150 }).notNull(),
    customerPhone: varchar('customer_phone', { length: 20 }),
    rating: integer('rating').notNull(), // 1 to 5
    comment: text('comment'),
    city: varchar('city', { length: 40 }),
    isVerifiedPurchase: boolean('is_verified_purchase').default(false).notNull(),
    status: varchar('status', { length: 30 }).default('pending').notNull(), // 'pending', 'approved', 'rejected'
    source: varchar('source', { length: 20 }).default('customer').notNull(), // 'customer' | 'admin' (manual entry)
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    createdBy: uuid('created_by').references(() => adminUsers.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_reviews_product_status').on(table.productId, table.status),
    check('chk_reviews_source', sql`${table.source} in ('customer', 'admin')`),
  ],
);

// Media Assets (Cloudflare R2 Library)
export const mediaAssets = pgTable(
  'media_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fileName: varchar('file_name', { length: 255 }).notNull(),
    displayName: varchar('display_name', { length: 255 }).notNull(),
    altText: varchar('alt_text', { length: 255 }),
    folder: varchar('folder', { length: 50 }).default('products').notNull(),
    assetRole: varchar('asset_role', { length: 40 }).default('gallery').notNull(),
    tags: jsonb('tags').$type<string[]>().default([]).notNull(),
    thumbnailUrl: text('thumbnail_url').notNull(),
    cardUrl: text('card_url').notNull(),
    fullUrl: text('full_url').notNull(),
    thumbnailKey: text('thumbnail_key').notNull(),
    cardKey: text('card_key').notNull(),
    fullKey: text('full_key').notNull(),
    mimeType: varchar('mime_type', { length: 50 }).default('image/webp').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    // Bulk converter: 'draft' until the admin saves it; drafts never reach the library or storefront.
    status: varchar('status', { length: 16 }).default('ready').notNull(),
    batchId: uuid('batch_id'),
    clientId: varchar('client_id', { length: 64 }),
    originalSizeBytes: integer('original_size_bytes'),
    originalMime: varchar('original_mime', { length: 50 }),
    // WebP quality chosen by the encoder; null for lossless output and pre-converter rows.
    encodeQuality: smallint('encode_quality'),
    // Compressed copy at the exact uploaded width/height (null for pre-converter rows).
    masterUrl: text('master_url'),
    masterKey: text('master_key'),
    masterWidth: integer('master_width'),
    masterHeight: integer('master_height'),
    masterSizeBytes: integer('master_size_bytes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_media_assets_batch_client').on(table.batchId, table.clientId),
    index('idx_media_assets_status_created').on(table.status, table.createdAt),
    index('idx_media_assets_folder').on(table.folder),
    index('idx_media_assets_role').on(table.assetRole),
    index('idx_media_assets_created_at').on(table.createdAt),
    index('idx_media_assets_display_name_trgm').using(
      'gin',
      sql`${table.displayName} gin_trgm_ops`,
    ),
  ],
);
