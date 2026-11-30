import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { MediaService } from '../src/modules/media/media.service';
import { R2StorageClient } from '../src/modules/media/r2-storage.client';
import { db } from '../src/database';

jest.mock('../src/database', () => ({
  db: { insert: jest.fn(), select: jest.fn(), update: jest.fn(), delete: jest.fn() },
}));

const mockDb = db as unknown as { insert: jest.Mock; select: jest.Mock };
const target = { batchId: '123e4567-e89b-42d3-a456-426614174000', clientId: 'file-1' };
const now = new Date('2026-11-30T10:00:00Z');

function draftRow(overrides: Record<string, unknown> = {}) {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    fileName: 'lion.jpg',
    displayName: 'lion',
    altText: null,
    folder: 'products',
    assetRole: 'gallery',
    tags: [],
    thumbnailUrl: 'https://cdn.test/products/5-thumb.webp',
    cardUrl: 'https://cdn.test/products/5-card.webp',
    fullUrl: 'https://cdn.test/products/5-full.webp',
    thumbnailKey: 'products/5-thumb.webp',
    cardKey: 'products/5-card.webp',
    fullKey: 'products/5-full.webp',
    mimeType: 'image/webp',
    width: 1600,
    height: 893,
    sizeBytes: 50_000,
    status: 'draft',
    batchId: target.batchId,
    clientId: target.clientId,
    originalSizeBytes: 300_000,
    originalMime: 'image/jpeg',
    encodeQuality: 82,
    masterUrl: 'https://cdn.test/products/5-master.webp',
    masterKey: 'products/5-master.webp',
    masterWidth: 1600,
    masterHeight: 893,
    masterSizeBytes: 70_000,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function selectReturns(...results: unknown[][]): void {
  for (const rows of results) {
    mockDb.select.mockReturnValueOnce({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({ limit: jest.fn().mockResolvedValue(rows) }),
      }),
    });
  }
}

describe('MediaService.convertToDraft', () => {
  jest.setTimeout(30_000);
  let r2: { upload: jest.Mock; delete: jest.Mock };
  let service: MediaService;
  let photo: Buffer;

  beforeAll(async () => {
    photo = await sharp(readFileSync(join(__dirname, 'fixtures', 'photo.webp')))
      .resize(1600)
      .jpeg({ quality: 92 })
      .toBuffer();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    r2 = {
      upload: jest.fn(async (key: string) => `https://cdn.test/${key}`),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    service = new MediaService(r2 as unknown as R2StorageClient);
  });

  it('returns the existing draft for a repeated batch/client id without re-encoding', async () => {
    selectReturns([draftRow()]);
    const result = await service.convertToDraft(photo, 'image/jpeg', 'products', {}, target);
    expect(result.id).toBe('55555555-5555-4555-8555-555555555555');
    expect(result.status).toBe('draft');
    expect(r2.upload).not.toHaveBeenCalled();
    expect(mockDb.insert).not.toHaveBeenCalled();
  });

  it('stores a new upload as a draft tagged with its batch and client id', async () => {
    selectReturns([]);
    const values = jest.fn().mockReturnValue({
      returning: jest.fn().mockImplementation(async () => [draftRow()]),
    });
    mockDb.insert.mockReturnValue({ values });

    const result = await service.convertToDraft(photo, 'image/jpeg', 'products', {}, target);

    expect(values.mock.calls[0][0]).toMatchObject({
      status: 'draft',
      batchId: target.batchId,
      clientId: target.clientId,
    });
    expect(r2.upload).toHaveBeenCalledTimes(4);
    expect(result.status).toBe('draft');
  });

  it('deletes the uploaded files when the database write fails', async () => {
    selectReturns([]);
    mockDb.insert.mockReturnValue({
      values: jest.fn().mockReturnValue({
        returning: jest.fn().mockRejectedValue(new Error('connection reset')),
      }),
    });

    await expect(
      service.convertToDraft(photo, 'image/jpeg', 'products', {}, target),
    ).rejects.toThrow('connection reset');

    const uploaded = r2.upload.mock.calls.map((call) => call[0]).sort();
    const deleted = r2.delete.mock.calls.map((call) => call[0]).sort();
    expect(deleted).toEqual(uploaded);
  });

  it('returns the winner when the same file is converted twice at once', async () => {
    selectReturns([], [draftRow({ id: '66666666-6666-4666-8666-666666666666' })]);
    const duplicate = Object.assign(new Error('duplicate key value'), {
      cause: { code: '23505' },
    });
    mockDb.insert.mockReturnValue({
      values: jest.fn().mockReturnValue({ returning: jest.fn().mockRejectedValue(duplicate) }),
    });

    const result = await service.convertToDraft(photo, 'image/jpeg', 'products', {}, target);

    expect(result.id).toBe('66666666-6666-4666-8666-666666666666');
    expect(r2.delete).toHaveBeenCalledTimes(r2.upload.mock.calls.length);
  });
});
