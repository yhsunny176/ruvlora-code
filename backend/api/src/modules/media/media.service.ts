import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../../database';
import { mediaAssets, productImages } from '../../database/schema';
import { R2StorageClient } from './r2-storage.client';
import { loadSharp } from './sharp-loader';
import { MAX_INPUT_PIXELS, encodeImage, type EncodeResult } from './image-encoder';
import { mediaEncodeLimiter } from './encode-limiter';

export type MediaFolder = 'products' | 'brands' | 'banners';
export type MediaAssetRole = 'thumbnail' | 'gallery' | 'general';

export interface ProcessedMediaResult {
  id: string;
  fileName: string;
  displayName: string;
  altText: string | null;
  folder: MediaFolder;
  assetRole: MediaAssetRole;
  tags: string[];
  thumbnailUrl: string;
  cardUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  format: string;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UploadMediaMetadata {
  originalFileName?: string | undefined;
  displayName?: string | undefined;
  altText?: string | null | undefined;
  assetRole?: MediaAssetRole | undefined;
  tags?: string[] | undefined;
}

export interface ListMediaFilters {
  search?: string | undefined;
  folder?: string | undefined;
  assetRole?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface ListMediaResponse {
  data: ProcessedMediaResult[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface UpdateMediaPatch {
  displayName?: string | undefined;
  altText?: string | null | undefined;
  assetRole?: MediaAssetRole | undefined;
  tags?: string[] | undefined;
}

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export function formatDisplayName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');
  const normalized = withoutExt.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (normalized || 'Untitled Image').slice(0, 255);
}

function normalizeTags(tags?: string[]): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const tag of tags) {
    const trimmed = tag.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed.slice(0, 60));
    }
  }
  return cleaned.slice(0, 20);
}

function resolveAssetRole(rawRole: unknown, folder: MediaFolder): MediaAssetRole {
  if (rawRole === 'thumbnail' || rawRole === 'gallery' || rawRole === 'general') {
    return rawRole;
  }
  return folder === 'products' ? 'gallery' : 'general';
}

function mapMediaRow(row: typeof mediaAssets.$inferSelect, usageCount = 0): ProcessedMediaResult {
  const folder = (
    row.folder === 'brands' || row.folder === 'banners' ? row.folder : 'products'
  ) as MediaFolder;
  const assetRole = resolveAssetRole(row.assetRole, folder);
  return {
    id: row.id,
    fileName: row.fileName,
    displayName: row.displayName,
    altText: row.altText ?? null,
    folder,
    assetRole,
    tags: Array.isArray(row.tags) ? row.tags : [],
    thumbnailUrl: row.thumbnailUrl,
    cardUrl: row.cardUrl,
    fullUrl: row.fullUrl,
    width: row.width,
    height: row.height,
    sizeBytes: row.sizeBytes,
    format: row.mimeType === 'image/svg+xml' ? 'svg' : 'webp',
    usageCount,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(private r2Client: R2StorageClient) {}

  async processAndUploadImage(
    buffer: Buffer,
    mimeType: string,
    folder: MediaFolder = 'products',
    uploadMeta?: UploadMediaMetadata,
  ): Promise<ProcessedMediaResult> {
    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestException('Image file size exceeds the 10MB limit');
    }

    if (mimeType === 'image/svg+xml') {
      if (folder !== 'brands') {
        throw new BadRequestException('SVG uploads are only permitted for brand logos');
      }
      return this.processAndUploadBrandSvg(buffer, uploadMeta);
    }

    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      throw new BadRequestException(
        `Unsupported image format: ${mimeType}. Allowed: JPG, PNG, WebP, AVIF (plus SVG for brand logos)`,
      );
    }

    const sharp = await loadSharp();
    // Master copies are stored once media_assets has columns for them (MC-4).
    const encoded = await this.encodeOrReject(() =>
      mediaEncodeLimiter.run(() => encodeImage(sharp, buffer, folder, { includeMaster: false })),
    );
    const metadata = { width: encoded.width, height: encoded.height };
    const thumbBuffer = encoded.tiers.thumb.buffer;
    const cardBuffer = encoded.tiers.card.buffer;
    const fullBuffer = encoded.tiers.full.buffer;

    const fileId = randomUUID();
    const thumbnailKey = `${folder}/${fileId}-thumb.webp`;
    const cardKey = `${folder}/${fileId}-card.webp`;
    const fullKey = `${folder}/${fileId}-full.webp`;

    // Upload the 3 copies to Cloudflare R2 in parallel
    const [thumbnailUrl, cardUrl, fullUrl] = await Promise.all([
      this.r2Client.upload(thumbnailKey, thumbBuffer, 'image/webp'),
      this.r2Client.upload(cardKey, cardBuffer, 'image/webp'),
      this.r2Client.upload(fullKey, fullBuffer, 'image/webp'),
    ]);

    const originalFileName = (uploadMeta?.originalFileName?.trim() || `${fileId}.webp`).slice(
      0,
      255,
    );
    const displayName = (
      uploadMeta?.displayName?.trim() || formatDisplayName(originalFileName)
    ).slice(0, 255);
    const altText = uploadMeta?.altText?.trim() ? uploadMeta.altText.trim().slice(0, 255) : null;
    const assetRole = resolveAssetRole(uploadMeta?.assetRole, folder);
    const tags = normalizeTags(uploadMeta?.tags);

    const [inserted] = await db
      .insert(mediaAssets)
      .values({
        id: fileId,
        fileName: originalFileName,
        displayName,
        altText,
        folder,
        assetRole,
        tags,
        thumbnailUrl,
        cardUrl,
        fullUrl,
        thumbnailKey,
        cardKey,
        fullKey,
        mimeType: 'image/webp',
        width: metadata.width,
        height: metadata.height,
        sizeBytes: fullBuffer.length,
      })
      .returning();

    this.logger.log(
      `Media ${fileId}: ${encoded.originalBytes} B -> ${fullBuffer.length} B full, q${encoded.quality}${encoded.lossless ? ' lossless' : ''}, ${Math.round(encoded.durationMs)} ms`,
    );

    if (inserted) {
      return mapMediaRow(inserted, 0);
    }

    const nowIso = new Date().toISOString();
    return {
      id: fileId,
      fileName: originalFileName,
      displayName,
      altText,
      folder,
      assetRole,
      tags,
      thumbnailUrl,
      cardUrl,
      fullUrl,
      width: metadata.width,
      height: metadata.height,
      sizeBytes: fullBuffer.length,
      format: 'webp',
      usageCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  /** Runs the encoder and turns image problems into 400/422 instead of a 500. */
  private async encodeOrReject(run: () => Promise<EncodeResult>): Promise<EncodeResult> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      const message = error instanceof Error ? error.message : String(error);
      if (/pixel limit/i.test(message)) {
        throw new UnprocessableEntityException(
          `Image is too large: the limit is ${Math.round(MAX_INPUT_PIXELS / 1_000_000)} megapixels`,
        );
      }
      this.logger.warn(`Image could not be decoded: ${message}`);
      throw new BadRequestException('Invalid or corrupt image file');
    }
  }

  async listMedia(filters: ListMediaFilters): Promise<ListMediaResponse> {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(60, Math.max(1, Number(filters.limit) || 24));
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [];

    if (
      filters.folder &&
      (filters.folder === 'products' || filters.folder === 'brands' || filters.folder === 'banners')
    ) {
      conditions.push(eq(mediaAssets.folder, filters.folder));
    }

    if (
      filters.assetRole &&
      (filters.assetRole === 'thumbnail' ||
        filters.assetRole === 'gallery' ||
        filters.assetRole === 'general')
    ) {
      conditions.push(eq(mediaAssets.assetRole, filters.assetRole));
    }

    const trimmedSearch = filters.search?.trim();
    if (trimmedSearch) {
      const pattern = `%${trimmedSearch}%`;
      const searchCond = or(
        ilike(mediaAssets.displayName, pattern),
        ilike(mediaAssets.fileName, pattern),
        ilike(mediaAssets.altText, pattern),
        sql`CAST(${mediaAssets.tags} AS TEXT) ILIKE ${pattern}`,
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult, rows] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(mediaAssets)
        .where(whereClause),
      db
        .select()
        .from(mediaAssets)
        .where(whereClause)
        .orderBy(desc(mediaAssets.createdAt))
        .limit(limit)
        .offset(offset),
    ]);

    const total = countResult[0]?.count ?? 0;
    const usageCounts = await this.getUsageCounts(rows);

    return {
      data: rows.map((row) =>
        mapMediaRow(row, (usageCounts.get(row.fullUrl) ?? 0) + (usageCounts.get(row.cardUrl) ?? 0)),
      ),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async updateMedia(id: string, patch: UpdateMediaPatch): Promise<ProcessedMediaResult> {
    const [existing] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
    if (!existing) {
      throw new NotFoundException(`Media asset ${id} not found`);
    }

    const nextDisplayName =
      patch.displayName !== undefined
        ? (patch.displayName.trim() || existing.displayName).slice(0, 255)
        : existing.displayName;
    const nextAltText =
      patch.altText !== undefined
        ? patch.altText?.trim()
          ? patch.altText.trim().slice(0, 255)
          : null
        : existing.altText;
    const nextAssetRole =
      patch.assetRole !== undefined
        ? patch.assetRole
        : resolveAssetRole(
            existing.assetRole,
            (existing.folder === 'brands' || existing.folder === 'banners'
              ? existing.folder
              : 'products') as MediaFolder,
          );
    const nextTags = patch.tags !== undefined ? normalizeTags(patch.tags) : existing.tags;

    const [updated] = await db
      .update(mediaAssets)
      .set({
        displayName: nextDisplayName,
        altText: nextAltText,
        assetRole: nextAssetRole,
        tags: nextTags,
        updatedAt: new Date(),
      })
      .where(eq(mediaAssets.id, id))
      .returning();

    const record = updated ?? existing;
    const usageCounts = await this.getUsageCounts([record]);
    return mapMediaRow(
      record,
      (usageCounts.get(record.fullUrl) ?? 0) + (usageCounts.get(record.cardUrl) ?? 0),
    );
  }

  async deleteMedia(id: string): Promise<{ deleted: boolean; id: string }> {
    const [existing] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
    if (!existing) {
      throw new NotFoundException(`Media asset ${id} not found`);
    }

    await Promise.all(
      Array.from(new Set([existing.thumbnailKey, existing.cardKey, existing.fullKey])).map((key) =>
        this.r2Client.delete(key),
      ),
    );

    await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
    this.logger.log(`Deleted media asset ${id} from R2 and database`);

    return { deleted: true, id };
  }

  private async processAndUploadBrandSvg(
    buffer: Buffer,
    uploadMeta?: UploadMediaMetadata,
  ): Promise<ProcessedMediaResult> {
    const svgText = buffer.toString('utf8');
    const lower = svgText.toLowerCase();
    if (
      !lower.includes('<svg') ||
      lower.includes('<script') ||
      lower.includes('javascript:') ||
      /\son[a-z]+\s*=/.test(lower)
    ) {
      throw new BadRequestException('Invalid or unsafe SVG logo file');
    }

    const fileId = randomUUID();
    const svgKey = `brands/${fileId}.svg`;
    const svgUrl = await this.r2Client.upload(svgKey, buffer, 'image/svg+xml');

    const originalFileName = (uploadMeta?.originalFileName?.trim() || `${fileId}.svg`).slice(
      0,
      255,
    );
    const displayName = (
      uploadMeta?.displayName?.trim() || formatDisplayName(originalFileName)
    ).slice(0, 255);
    const altText = uploadMeta?.altText?.trim() ? uploadMeta.altText.trim().slice(0, 255) : null;
    const tags = normalizeTags(uploadMeta?.tags);

    const [inserted] = await db
      .insert(mediaAssets)
      .values({
        id: fileId,
        fileName: originalFileName,
        displayName,
        altText,
        folder: 'brands',
        assetRole: 'general',
        tags,
        thumbnailUrl: svgUrl,
        cardUrl: svgUrl,
        fullUrl: svgUrl,
        thumbnailKey: svgKey,
        cardKey: svgKey,
        fullKey: svgKey,
        mimeType: 'image/svg+xml',
        width: 400,
        height: 200,
        sizeBytes: buffer.length,
      })
      .returning();

    this.logger.log(`Successfully uploaded brand SVG logo for ID: ${fileId}`);

    if (inserted) {
      return mapMediaRow(inserted, 0);
    }

    const nowIso = new Date().toISOString();
    return {
      id: fileId,
      fileName: originalFileName,
      displayName,
      altText,
      folder: 'brands',
      assetRole: 'general',
      tags,
      thumbnailUrl: svgUrl,
      cardUrl: svgUrl,
      fullUrl: svgUrl,
      width: 400,
      height: 200,
      sizeBytes: buffer.length,
      format: 'svg',
      usageCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  private async getUsageCounts(
    rows: Array<typeof mediaAssets.$inferSelect>,
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (rows.length === 0) return counts;

    const urls = Array.from(new Set(rows.flatMap((r) => [r.fullUrl, r.cardUrl])));
    if (urls.length === 0) return counts;

    const matches = await db
      .select({
        imageUrl: productImages.imageUrl,
        count: sql<number>`count(*)::int`,
      })
      .from(productImages)
      .where(inArray(productImages.imageUrl, urls))
      .groupBy(productImages.imageUrl);

    for (const row of matches) {
      counts.set(row.imageUrl, row.count);
    }
    return counts;
  }
}
