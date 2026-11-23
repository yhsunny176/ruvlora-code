import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { R2StorageClient } from './r2-storage.client';

export interface ProcessedMediaResult {
  id: string;
  thumbnailUrl: string;
  cardUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  format: string;
}

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(private r2Client: R2StorageClient) {}

  async processAndUploadImage(
    buffer: Buffer,
    mimeType: string,
    folder: 'products' | 'brands' | 'banners' = 'products',
  ): Promise<ProcessedMediaResult> {
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      throw new BadRequestException(
        `Unsupported image format: ${mimeType}. Allowed: JPG, PNG, WebP, AVIF`,
      );
    }

    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestException('Image file size exceeds the 10MB limit');
    }

    const image = sharp(buffer);
    const metadata = await image.metadata();

    if (!metadata.width || !metadata.height) {
      throw new BadRequestException('Invalid or corrupt image file');
    }

    const fileId = randomUUID();

    // 1. Generate 3 responsive tiers in WebP with optimal compression
    const [thumbBuffer, cardBuffer, fullBuffer] = await Promise.all([
      // Thumbnail: 150px width
      sharp(buffer)
        .resize(150, null, { withoutEnlargement: true, fit: 'inside' })
        .webp({ quality: 80, effort: 4 })
        .toBuffer(),

      // Card / Listing: 600px width
      sharp(buffer)
        .resize(600, null, { withoutEnlargement: true, fit: 'inside' })
        .webp({ quality: 85, effort: 4 })
        .toBuffer(),

      // Full Product Page & Zoom: 1200px width
      sharp(buffer)
        .resize(1200, null, { withoutEnlargement: true, fit: 'inside' })
        .webp({ quality: 90, effort: 4 })
        .toBuffer(),
    ]);

    // 2. Upload all 3 sizes to Cloudflare R2 in parallel
    const [thumbnailUrl, cardUrl, fullUrl] = await Promise.all([
      this.r2Client.upload(`${folder}/${fileId}-thumb.webp`, thumbBuffer, 'image/webp'),
      this.r2Client.upload(`${folder}/${fileId}-card.webp`, cardBuffer, 'image/webp'),
      this.r2Client.upload(`${folder}/${fileId}-full.webp`, fullBuffer, 'image/webp'),
    ]);

    this.logger.log(`Successfully processed and uploaded responsive images for ID: ${fileId}`);

    return {
      id: fileId,
      thumbnailUrl,
      cardUrl,
      fullUrl,
      width: metadata.width,
      height: metadata.height,
      format: 'webp',
    };
  }
}
