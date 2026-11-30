import { describe, expect, it } from 'vitest';
import {
  AdminMediaAssetSchema,
  MEDIA_MAX_BATCH_FILES,
  MEDIA_MAX_UPLOAD_BYTES,
  MediaBatchSelectionSchema,
  MediaConvertFieldsSchema,
} from '../src';

const batchId = '123e4567-e89b-42d3-a456-426614174000';

describe('MediaConvertFieldsSchema', () => {
  it('accepts a batch id, a client id and optional settings, with defaults', () => {
    const parsed = MediaConvertFieldsSchema.parse({ batchId, clientId: 'file-1_a' });
    expect(parsed).toEqual({ batchId, clientId: 'file-1_a', folder: 'products', tags: [] });
  });

  it('rejects a missing or malformed batch/client id', () => {
    expect(MediaConvertFieldsSchema.safeParse({ clientId: 'a' }).success).toBe(false);
    expect(MediaConvertFieldsSchema.safeParse({ batchId: 'x', clientId: 'a' }).success).toBe(false);
    expect(MediaConvertFieldsSchema.safeParse({ batchId, clientId: 'has space' }).success).toBe(
      false,
    );
    expect(MediaConvertFieldsSchema.safeParse({ batchId, clientId: 'a'.repeat(65) }).success).toBe(
      false,
    );
  });

  it('rejects unknown folders and roles', () => {
    expect(
      MediaConvertFieldsSchema.safeParse({ batchId, clientId: 'a', folder: 'secret' }).success,
    ).toBe(false);
    expect(
      MediaConvertFieldsSchema.safeParse({ batchId, clientId: 'a', assetRole: 'hero' }).success,
    ).toBe(false);
  });
});

describe('media limits', () => {
  it('match the owner decision: 50 files per batch, 20 MB per file', () => {
    expect(MEDIA_MAX_BATCH_FILES).toBe(50);
    expect(MEDIA_MAX_UPLOAD_BYTES).toBe(20 * 1024 * 1024);
  });
});

describe('AdminMediaAssetSchema', () => {
  it('parses a draft asset from the convert endpoint', () => {
    const asset = AdminMediaAssetSchema.parse({
      id: batchId,
      fileName: 'lion.jpg',
      displayName: 'lion',
      altText: null,
      folder: 'products',
      assetRole: 'gallery',
      tags: [],
      thumbnailUrl: 'https://cdn.test/p/1-thumb.webp',
      cardUrl: 'https://cdn.test/p/1-card.webp',
      fullUrl: 'https://cdn.test/p/1-full.webp',
      width: 4000,
      height: 3000,
      sizeBytes: 90_000,
      format: 'webp',
      usageCount: 0,
      status: 'draft',
      masterUrl: 'https://cdn.test/p/1-master.webp',
      masterWidth: 4000,
      masterHeight: 3000,
      masterSizeBytes: 600_000,
      originalSizeBytes: 4_200_000,
      encodeQuality: 82,
      createdAt: '2026-11-30T10:00:00.000Z',
      updatedAt: '2026-11-30T10:00:00.000Z',
    });
    expect(asset.status).toBe('draft');
  });
});

describe('MediaBatchSelectionSchema', () => {
  it('accepts no ids (whole batch) or up to 50 uuids', () => {
    expect(MediaBatchSelectionSchema.parse({})).toEqual({});
    expect(MediaBatchSelectionSchema.safeParse({ ids: [batchId] }).success).toBe(true);
    expect(MediaBatchSelectionSchema.safeParse({ ids: [] }).success).toBe(false);
    expect(MediaBatchSelectionSchema.safeParse({ ids: ['nope'] }).success).toBe(false);
    expect(
      MediaBatchSelectionSchema.safeParse({ ids: Array.from({ length: 51 }, () => batchId) })
        .success,
    ).toBe(false);
  });
});
