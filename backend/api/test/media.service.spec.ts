import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { MediaService } from '../src/modules/media/media.service';
import { R2StorageClient } from '../src/modules/media/r2-storage.client';

describe('MediaService', () => {
  let service: MediaService;
  let mockR2Client: R2StorageClient;

  beforeEach(() => {
    mockR2Client = {
      upload: jest
        .fn()
        .mockImplementation((key: string) => Promise.resolve(`https://media.test.com/${key}`)),
    } as unknown as R2StorageClient;

    service = new MediaService(mockR2Client);
  });

  it('should reject unsupported MIME types', async () => {
    const fakeBuffer = Buffer.from('not an image');
    await expect(service.processAndUploadImage(fakeBuffer, 'text/plain')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('should process a valid image into 3 responsive sizes and upload to R2', async () => {
    // Generate a valid 800x800 test image using sharp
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

    const result = await service.processAndUploadImage(testImageBuffer, 'image/png');

    expect(result).toHaveProperty('id');
    expect(result.thumbnailUrl).toContain('-thumb.webp');
    expect(result.cardUrl).toContain('-card.webp');
    expect(result.fullUrl).toContain('-full.webp');
    expect(result.format).toBe('webp');
    expect(result.width).toBe(800);
    expect(result.height).toBe(800);

    // Verify R2 upload was invoked 3 times (thumb, card, full)
    expect(mockR2Client.upload).toHaveBeenCalledTimes(3);
  });
});
