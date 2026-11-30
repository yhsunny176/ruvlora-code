import { z } from 'zod';

/** Owner decision (2026-11-30): at most 50 files per bulk batch, 20 MB per file. */
export const MEDIA_MAX_BATCH_FILES = 50;
export const MEDIA_MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export const MediaFolderEnum = z.enum(['products', 'brands', 'banners']);
export const MediaAssetRoleEnum = z.enum(['thumbnail', 'gallery', 'general']);
export const MediaAssetStatusEnum = z.enum(['draft', 'ready']);

/**
 * Multipart fields sent with each file to `POST /admin/media/convert`. `batchId` groups one
 * converter session; `clientId` identifies the file within it so a retry never duplicates.
 */
export const MediaConvertFieldsSchema = z.object({
  batchId: z.string().uuid('A valid batch id is required'),
  clientId: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,64}$/, 'clientId must be 1-64 letters, digits, "-" or "_"'),
  folder: MediaFolderEnum.default('products'),
  assetRole: MediaAssetRoleEnum.optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  displayName: z.string().trim().min(1).max(255).optional(),
  altText: z.string().trim().max(255).optional(),
});

/** A media library asset as returned by the admin media endpoints. */
export const AdminMediaAssetSchema = z.object({
  id: z.string().uuid(),
  fileName: z.string(),
  displayName: z.string(),
  altText: z.string().nullable(),
  folder: MediaFolderEnum,
  assetRole: MediaAssetRoleEnum,
  tags: z.array(z.string()),
  thumbnailUrl: z.string(),
  cardUrl: z.string(),
  fullUrl: z.string(),
  width: z.number().int(),
  height: z.number().int(),
  sizeBytes: z.number().int(),
  format: z.string(),
  usageCount: z.number().int(),
  status: MediaAssetStatusEnum,
  masterUrl: z.string().nullable(),
  masterWidth: z.number().int().nullable(),
  masterHeight: z.number().int().nullable(),
  masterSizeBytes: z.number().int().nullable(),
  originalSizeBytes: z.number().int().nullable(),
  encodeQuality: z.number().int().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type MediaFolder = z.infer<typeof MediaFolderEnum>;
export type MediaAssetRole = z.infer<typeof MediaAssetRoleEnum>;
export type MediaAssetStatus = z.infer<typeof MediaAssetStatusEnum>;
export type MediaConvertFields = z.infer<typeof MediaConvertFieldsSchema>;
export type AdminMediaAsset = z.infer<typeof AdminMediaAssetSchema>;

/** Body of the batch commit/discard routes: all drafts of the batch, or only these ids. */
export const MediaBatchSelectionSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(MEDIA_MAX_BATCH_FILES).optional(),
});

export type MediaBatchSelection = z.infer<typeof MediaBatchSelectionSchema>;
