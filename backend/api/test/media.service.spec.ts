import {
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { MediaService, formatDisplayName } from '../src/modules/media/media.service';
import { R2StorageClient } from '../src/modules/media/r2-storage.client';
import { db } from '../src/database';

jest.mock('../src/database', () => ({
  db: {
    insert: jest.fn(),
    select: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    execute: jest.fn(),
  },
}));

describe('MediaService', () => {
  let service: MediaService;
  let mockR2Client: R2StorageClient;
  const mockDb = db as unknown as {
    insert: jest.Mock;
    select: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    execute: jest.Mock;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockR2Client = {
      upload: jest
        .fn()
        .mockImplementation((key: string) => Promise.resolve(`https://media.test.com/${key}`)),
      delete: jest.fn().mockResolvedValue(undefined),
    } as unknown as R2StorageClient;

    service = new MediaService(mockR2Client);
  });

  it('formats filenames into readable display names', () => {
    expect(formatDisplayName('liquid-brun_100ml-front.png')).toBe('liquid brun 100ml front');
    expect(formatDisplayName('___')).toBe('Untitled Image');
  });

  it('should reject unsupported MIME types', async () => {
    const fakeBuffer = Buffer.from('not an image');
    await expect(service.processAndUploadImage(fakeBuffer, 'text/plain')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects a corrupt image with 400 and uploads nothing', async () => {
    await expect(
      service.processAndUploadImage(Buffer.from('definitely not a jpeg'), 'image/jpeg'),
    ).rejects.toThrow(BadRequestException);
    expect(mockR2Client.upload).not.toHaveBeenCalled();
  });

  it('rejects an image over the pixel limit with 422', async () => {
    const huge = await sharp({
      create: { width: 8000, height: 6000, channels: 3, background: '#ffffff' },
    })
      .png({ compressionLevel: 1 })
      .toBuffer();
    await expect(service.processAndUploadImage(huge, 'image/png')).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(mockR2Client.upload).not.toHaveBeenCalled();
  }, 30_000);

  it('should process a valid image into 3 responsive sizes, upload to R2, and persist metadata', async () => {
    const now = new Date('2026-11-28T10:00:00Z');
    const returningMock = jest.fn().mockImplementation(async () => [
      {
        id: '11111111-1111-1111-1111-111111111111',
        fileName: 'french-avenue-liquid-brun.png',
        displayName: 'french avenue liquid brun',
        altText: 'Liquid Brun bottle',
        folder: 'products',
        assetRole: 'thumbnail',
        tags: ['Liquid Brun', 'liquid-brun'],
        thumbnailUrl: 'https://media.test.com/products/id-thumb.webp',
        cardUrl: 'https://media.test.com/products/id-card.webp',
        fullUrl: 'https://media.test.com/products/id-full.webp',
        thumbnailKey: 'products/id-thumb.webp',
        cardKey: 'products/id-card.webp',
        fullKey: 'products/id-full.webp',
        mimeType: 'image/webp',
        width: 800,
        height: 800,
        sizeBytes: 12345,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    mockDb.insert.mockReturnValue({
      values: jest.fn().mockReturnValue({ returning: returningMock }),
    });

    const testImageBuffer = await sharp({
      create: {
        width: 800,
        height: 800,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const result = await service.processAndUploadImage(testImageBuffer, 'image/png', 'products', {
      originalFileName: 'french-avenue-liquid-brun.png',
      altText: 'Liquid Brun bottle',
      assetRole: 'thumbnail',
      tags: ['Liquid Brun', 'liquid-brun'],
    });

    expect(result.id).toBe('11111111-1111-1111-1111-111111111111');
    expect(result.assetRole).toBe('thumbnail');
    expect(result.fileName).toBe('french-avenue-liquid-brun.png');
    expect(result.displayName).toBe('french avenue liquid brun');
    expect(result.thumbnailUrl).toContain('-thumb.webp');
    expect(result.cardUrl).toContain('-card.webp');
    expect(result.fullUrl).toContain('-full.webp');
    expect(result.format).toBe('webp');
    expect(result.width).toBe(800);
    expect(result.height).toBe(800);
    expect(mockR2Client.upload).toHaveBeenCalledTimes(3);
    expect(mockDb.insert).toHaveBeenCalledTimes(1);
  });

  it('stores a full-size master and records the original size and chosen quality', async () => {
    const valuesMock = jest.fn().mockReturnValue({ returning: jest.fn().mockResolvedValue([]) });
    mockDb.insert.mockReturnValue({ values: valuesMock });
    const photo = await sharp(readFileSync(join(__dirname, 'fixtures', 'photo.webp')))
      .resize(1600)
      .jpeg({ quality: 92 })
      .toBuffer();

    const result = await service.processAndUploadImage(photo, 'image/jpeg', 'products');

    const keys = (mockR2Client.upload as jest.Mock).mock.calls.map((call) => String(call[0]));
    expect(keys).toHaveLength(4);
    expect(keys.some((key) => key.endsWith('-master.webp'))).toBe(true);
    const values = valuesMock.mock.calls[0][0];
    expect(values).toMatchObject({
      status: 'ready',
      originalSizeBytes: photo.length,
      originalMime: 'image/jpeg',
      masterWidth: 1600,
      width: 1600,
    });
    expect(values.masterKey).toMatch(/-master.webp$/);
    expect(values.encodeQuality).toBeGreaterThanOrEqual(78);
    expect(values.masterSizeBytes).toBeGreaterThan(values.sizeBytes);
    expect(result.masterUrl).toContain('-master.webp');
    expect(result.originalSizeBytes).toBe(photo.length);
  }, 30_000);

  it('reuses the full copy as the master when the image is no wider than it', async () => {
    const valuesMock = jest.fn().mockReturnValue({ returning: jest.fn().mockResolvedValue([]) });
    mockDb.insert.mockReturnValue({ values: valuesMock });
    const small = await sharp(readFileSync(join(__dirname, 'fixtures', 'photo.webp')))
      .resize(900)
      .png()
      .toBuffer();

    await service.processAndUploadImage(small, 'image/png', 'products');

    expect(mockR2Client.upload).toHaveBeenCalledTimes(3);
    const values = valuesMock.mock.calls[0][0];
    expect(values.masterKey).toBe(values.fullKey);
  }, 30_000);

  it('lists media assets with pagination and product usage counts', async () => {
    const now = new Date('2026-11-28T10:00:00Z');
    const assetRow = {
      id: '22222222-2222-2222-2222-222222222222',
      fileName: 'khamrah-qahwa.webp',
      displayName: 'Lattafa Khamrah Qahwa',
      altText: 'Khamrah bottle',
      folder: 'products',
      assetRole: 'gallery',
      tags: ['Lattafa'],
      thumbnailUrl: 'https://media.test.com/products/k-thumb.webp',
      cardUrl: 'https://media.test.com/products/k-card.webp',
      fullUrl: 'https://media.test.com/products/k-full.webp',
      thumbnailKey: 'products/k-thumb.webp',
      cardKey: 'products/k-card.webp',
      fullKey: 'products/k-full.webp',
      mimeType: 'image/webp',
      width: 1000,
      height: 1000,
      sizeBytes: 54000,
      createdAt: now,
      updatedAt: now,
    };

    mockDb.select
      .mockReturnValueOnce({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue([{ count: 1 }]),
        }),
      })
      .mockReturnValueOnce({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            orderBy: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                offset: jest.fn().mockResolvedValue([assetRow]),
              }),
            }),
          }),
        }),
      });
    // A product photo uses the full image, a banner the card one: both count.
    mockDb.execute.mockResolvedValueOnce({
      rows: [
        { url: 'https://media.test.com/products/k-full.webp', count: 2 },
        { url: 'https://media.test.com/products/k-card.webp', count: 1 },
      ],
    });

    const response = await service.listMedia({
      search: 'khamrah',
      folder: 'products',
      assetRole: 'gallery',
      page: 1,
    });
    expect(response.meta.total).toBe(1);
    expect(response.data).toHaveLength(1);
    expect(response.data[0]?.assetRole).toBe('gallery');
    expect(response.data[0]?.displayName).toBe('Lattafa Khamrah Qahwa');
    expect(response.data[0]?.usageCount).toBe(3);
  });

  it('deletes all 3 R2 keys and the database record', async () => {
    const now = new Date('2026-11-28T10:00:00Z');
    const existing = {
      id: '33333333-3333-3333-3333-333333333333',
      fileName: 'oud.png',
      displayName: 'Oud Bottle',
      altText: null,
      folder: 'products',
      tags: [],
      thumbnailUrl: 'https://media.test.com/products/3-thumb.webp',
      cardUrl: 'https://media.test.com/products/3-card.webp',
      fullUrl: 'https://media.test.com/products/3-full.webp',
      thumbnailKey: 'products/3-thumb.webp',
      cardKey: 'products/3-card.webp',
      fullKey: 'products/3-full.webp',
      mimeType: 'image/webp',
      width: 600,
      height: 600,
      sizeBytes: 20000,
      createdAt: now,
      updatedAt: now,
    };

    mockDb.select.mockReturnValueOnce({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([existing]),
        }),
      }),
    });
    mockDb.delete.mockReturnValueOnce({
      where: jest.fn().mockResolvedValue(undefined),
    });

    const res = await service.deleteMedia(existing.id);
    expect(res).toEqual({ deleted: true, id: existing.id });
    expect(mockR2Client.delete).toHaveBeenCalledTimes(3);
    expect(mockR2Client.delete).toHaveBeenCalledWith('products/3-thumb.webp');
    expect(mockR2Client.delete).toHaveBeenCalledWith('products/3-card.webp');
    expect(mockR2Client.delete).toHaveBeenCalledWith('products/3-full.webp');
    expect(mockDb.delete).toHaveBeenCalledTimes(1);
  });

  it('also deletes the master copy when there is one', async () => {
    const now = new Date('2026-11-28T10:00:00Z');
    mockDb.select.mockReturnValueOnce({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([
            {
              id: '44444444-4444-4444-4444-444444444444',
              thumbnailKey: 'products/4-thumb.webp',
              cardKey: 'products/4-card.webp',
              fullKey: 'products/4-full.webp',
              masterKey: 'products/4-master.webp',
              createdAt: now,
              updatedAt: now,
            },
          ]),
        }),
      }),
    });
    mockDb.delete.mockReturnValueOnce({ where: jest.fn().mockResolvedValue(undefined) });

    await service.deleteMedia('44444444-4444-4444-4444-444444444444');
    expect(mockR2Client.delete).toHaveBeenCalledTimes(4);
    expect(mockR2Client.delete).toHaveBeenCalledWith('products/4-master.webp');
  });

  it('throws NotFoundException when deleting missing media', async () => {
    mockDb.select.mockReturnValueOnce({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([]),
        }),
      }),
    });

    await expect(service.deleteMedia('missing-id')).rejects.toThrow(NotFoundException);
  });

  it('accepts clean SVG brand logo uploads and rejects unsafe SVG containing scripts', async () => {
    const unsafeSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    await expect(
      service.processAndUploadImage(unsafeSvg, 'image/svg+xml', 'brands'),
    ).rejects.toThrow(BadRequestException);

    const safeSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"><rect width="100" height="40"/></svg>',
    );
    const now = new Date('2026-11-28T10:00:00Z');
    mockDb.insert.mockReturnValueOnce({
      values: jest.fn().mockReturnValue({
        returning: jest.fn().mockResolvedValue([
          {
            id: '44444444-4444-4444-4444-444444444444',
            fileName: 'lattafa.svg',
            displayName: 'lattafa',
            altText: 'Lattafa Logo',
            folder: 'brands',
            assetRole: 'general',
            tags: ['Lattafa'],
            thumbnailUrl: 'https://media.test.com/brands/lattafa.svg',
            cardUrl: 'https://media.test.com/brands/lattafa.svg',
            fullUrl: 'https://media.test.com/brands/lattafa.svg',
            thumbnailKey: 'brands/lattafa.svg',
            cardKey: 'brands/lattafa.svg',
            fullKey: 'brands/lattafa.svg',
            mimeType: 'image/svg+xml',
            width: 400,
            height: 200,
            sizeBytes: safeSvg.length,
            createdAt: now,
            updatedAt: now,
          },
        ]),
      }),
    });

    const result = await service.processAndUploadImage(safeSvg, 'image/svg+xml', 'brands', {
      originalFileName: 'lattafa.svg',
      altText: 'Lattafa Logo',
      tags: ['Lattafa'],
    });

    expect(result.format).toBe('svg');
    expect(result.fullUrl).toContain('brands/');
    expect(mockR2Client.upload).toHaveBeenCalledTimes(1);
  });
});
