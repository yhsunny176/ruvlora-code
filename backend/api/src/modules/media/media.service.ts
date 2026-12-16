import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, desc, eq, ilike, inArray, lt, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../../database';
import { banners, brands, mediaAssets, productImages } from '../../database/schema';
import { R2StorageClient } from './r2-storage.client';
import { loadSharp } from './sharp-loader';
import { MAX_INPUT_PIXELS, encodeImage, type EncodeResult } from './image-encoder';
import { mediaEncodeLimiter } from './encode-limiter';
import { MEDIA_MAX_UPLOAD_BYTES } from '@ruvlora/shared';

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
  /** 'draft' until saved from the bulk converter; the library only lists 'ready'. */
  status: 'draft' | 'ready';
  /** Compressed copy at the exact uploaded dimensions; null for older uploads and SVGs. */
  masterUrl: string | null;
  masterWidth: number | null;
  masterHeight: number | null;
  masterSizeBytes: number | null;
  /** Size of the file the admin uploaded, for "saved %" in the admin. */
  originalSizeBytes: number | null;
  /** WebP quality the encoder chose; null when lossless or unknown. */
  encodeQuality: number | null;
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

/** Identifies one file of one bulk-converter session (makes convert retries idempotent). */
export interface DraftTarget {
  batchId: string;
  clientId: string;
}

/** Postgres unique violation, raw or wrapped by drizzle (`cause`). */
function isUniqueViolation(error: unknown): boolean {
  const code = (value: unknown): unknown =>
    typeof value === 'object' && value !== null ? (value as { code?: unknown }).code : undefined;
  return (
    code(error) === '23505' ||
    code(
      typeof error === 'object' && error !== null ? (error as { cause?: unknown }).cause : null,
    ) === '23505'
  );
}

/** Drafts older than this are deleted by the sweep (abandoned converter sessions). */
export const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const SWEEP_INTERVAL_MS = 60 * 60 * 1000;
const SWEEP_CHUNK = 200;

type MediaKeys = Pick<
  typeof mediaAssets.$inferSelect,
  'thumbnailKey' | 'cardKey' | 'fullKey' | 'masterKey'
>;

/** Every R2 object of an asset, once (the master may share the full copy's key). */
function storageKeys(row: MediaKeys): string[] {
  return Array.from(
    new Set(
      [row.thumbnailKey, row.cardKey, row.fullKey, row.masterKey].filter((key): key is string =>
        Boolean(key),
      ),
    ),
  );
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
const MAX_FILE_SIZE = MEDIA_MAX_UPLOAD_BYTES;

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
    status: row.status === 'draft' ? 'draft' : 'ready',
    masterUrl: row.masterUrl ?? null,
    masterWidth: row.masterWidth ?? null,
    masterHeight: row.masterHeight ?? null,
    masterSizeBytes: row.masterSizeBytes ?? null,
    originalSizeBytes: row.originalSizeBytes ?? null,
    encodeQuality: row.encodeQuality ?? null,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

@Injectable()
export class MediaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaService.name);
  private sweepTimer: NodeJS.Timeout | null = null;

  constructor(private r2Client: R2StorageClient) {}

  /** Hourly clean-up of abandoned converter drafts; never keeps the process alive. */
  onModuleInit(): void {
    this.sweepTimer = setInterval(() => {
      this.sweepStaleDrafts().catch((error: unknown) =>
        this.logger.warn(
          `Draft sweep failed: ${error instanceof Error ? error.message : String(error)}`,
        ),
      );
    }, SWEEP_INTERVAL_MS);
    this.sweepTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) clearInterval(this.sweepTimer);
  }

  /** Saves the batch's drafts (all, or the given ids) to the library. */
  async commitBatch(batchId: string, ids?: readonly string[]): Promise<{ committed: number }> {
    const conditions = [eq(mediaAssets.batchId, batchId), eq(mediaAssets.status, 'draft')];
    if (ids && ids.length > 0) conditions.push(inArray(mediaAssets.id, [...ids]));
    const rows = await db
      .update(mediaAssets)
      .set({ status: 'ready', updatedAt: new Date() })
      .where(and(...conditions))
      .returning({ id: mediaAssets.id });
    this.logger.log(`Saved ${rows.length} converted image(s) from batch ${batchId}`);
    return { committed: rows.length };
  }

  /** Deletes the batch's unsaved drafts (all, or the given ids): R2 files first, then rows. */
  async discardBatch(batchId: string, ids?: readonly string[]): Promise<{ discarded: number }> {
    const conditions = [eq(mediaAssets.batchId, batchId), eq(mediaAssets.status, 'draft')];
    if (ids && ids.length > 0) conditions.push(inArray(mediaAssets.id, [...ids]));
    const drafts = await db
      .select({
        id: mediaAssets.id,
        thumbnailKey: mediaAssets.thumbnailKey,
        cardKey: mediaAssets.cardKey,
        fullKey: mediaAssets.fullKey,
        masterKey: mediaAssets.masterKey,
      })
      .from(mediaAssets)
      .where(and(...conditions));
    await this.removeDrafts(drafts);
    return { discarded: drafts.length };
  }

  /** Deletes drafts created before `now - DRAFT_MAX_AGE_MS`, at most 200 per run. */
  async sweepStaleDrafts(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - DRAFT_MAX_AGE_MS);
    const stale = await db
      .select({
        id: mediaAssets.id,
        thumbnailKey: mediaAssets.thumbnailKey,
        cardKey: mediaAssets.cardKey,
        fullKey: mediaAssets.fullKey,
        masterKey: mediaAssets.masterKey,
      })
      .from(mediaAssets)
      .where(and(eq(mediaAssets.status, 'draft'), lt(mediaAssets.createdAt, cutoff)))
      .limit(SWEEP_CHUNK);
    await this.removeDrafts(stale);
    if (stale.length > 0) this.logger.log(`Swept ${stale.length} abandoned draft image(s)`);
    return stale.length;
  }

  /**
   * Removes R2 files, then rows. If any R2 delete fails the rows stay, so the files are not
   * orphaned and the next sweep (or discard) tries again.
   */
  private async removeDrafts(drafts: Array<MediaKeys & { id: string }>): Promise<void> {
    if (drafts.length === 0) return;
    await Promise.all(
      drafts.flatMap((row) => storageKeys(row).map((key) => this.r2Client.delete(key))),
    );
    await db.delete(mediaAssets).where(
      and(
        inArray(
          mediaAssets.id,
          drafts.map((row) => row.id),
        ),
        eq(mediaAssets.status, 'draft'),
      ),
    );
  }

  async processAndUploadImage(
    buffer: Buffer,
    mimeType: string,
    folder: MediaFolder = 'products',
    uploadMeta?: UploadMediaMetadata,
    draft?: DraftTarget,
  ): Promise<ProcessedMediaResult> {
    if (buffer.length > MAX_FILE_SIZE) {
      throw new PayloadTooLargeException(
        `Image file is larger than ${MAX_FILE_SIZE / 1024 / 1024} MB`,
      );
    }

    if (mimeType === 'image/svg+xml') {
      if (folder !== 'brands') {
        throw new BadRequestException('SVG uploads are only permitted for brand logos');
      }
      return this.processAndUploadBrandSvg(buffer, uploadMeta, draft);
    }

    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      throw new BadRequestException(
        `Unsupported image format: ${mimeType}. Allowed: JPG, PNG, WebP, AVIF (plus SVG for brand logos)`,
      );
    }

    const sharp = await loadSharp();
    const encoded = await this.encodeOrReject(() =>
      mediaEncodeLimiter.run(() => encodeImage(sharp, buffer, folder)),
    );
    const metadata = { width: encoded.width, height: encoded.height };
    const thumbBuffer = encoded.tiers.thumb.buffer;
    const cardBuffer = encoded.tiers.card.buffer;
    const fullBuffer = encoded.tiers.full.buffer;

    const fileId = randomUUID();
    const thumbnailKey = `${folder}/${fileId}-thumb.webp`;
    const cardKey = `${folder}/${fileId}-card.webp`;
    const fullKey = `${folder}/${fileId}-full.webp`;
    // When the upload is no wider than the full copy, the master *is* the full copy.
    const master = encoded.master;
    const separateMaster = master !== null && master !== encoded.tiers.full;
    const masterKey = separateMaster ? `${folder}/${fileId}-master.webp` : fullKey;

    // Upload the copies to Cloudflare R2 in parallel
    const [thumbnailUrl, cardUrl, fullUrl, separateMasterUrl] = await Promise.all([
      this.r2Client.upload(thumbnailKey, thumbBuffer, 'image/webp'),
      this.r2Client.upload(cardKey, cardBuffer, 'image/webp'),
      this.r2Client.upload(fullKey, fullBuffer, 'image/webp'),
      separateMaster ? this.r2Client.upload(masterKey, master.buffer, 'image/webp') : null,
    ]);
    const masterUrl = separateMasterUrl ?? fullUrl;
    const masterImage = master ?? encoded.tiers.full;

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

    const values = {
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
      status: draft ? 'draft' : 'ready',
      batchId: draft?.batchId ?? null,
      clientId: draft?.clientId ?? null,
      originalSizeBytes: encoded.originalBytes,
      originalMime: mimeType,
      encodeQuality: encoded.lossless ? null : encoded.quality,
      masterUrl,
      masterKey,
      masterWidth: masterImage.width,
      masterHeight: masterImage.height,
      masterSizeBytes: masterImage.bytes,
    } satisfies typeof mediaAssets.$inferInsert;
    const [inserted] = await this.insertOrCleanUp(values, [
      thumbnailKey,
      cardKey,
      fullKey,
      ...(separateMaster ? [masterKey] : []),
    ]);

    this.logger.log(
      `Media ${fileId}: ${encoded.originalBytes} B -> ${fullBuffer.length} B full, q${encoded.quality}${encoded.lossless ? ' lossless' : ''}, ${Math.round(encoded.durationMs)} ms`,
    );

    if (inserted) {
      return mapMediaRow(inserted, 0);
    }

    const now = new Date();
    return mapMediaRow({ createdAt: now, updatedAt: now, ...values }, 0);
  }

  /**
   * Bulk-converter entry point: converts one file into a draft asset. Repeating the same
   * batch/client id returns the existing draft instead of creating a duplicate, including when
   * two retries race (the unique index decides the winner).
   */
  async convertToDraft(
    buffer: Buffer,
    mimeType: string,
    folder: MediaFolder,
    uploadMeta: UploadMediaMetadata,
    target: DraftTarget,
  ): Promise<ProcessedMediaResult> {
    const existing = await this.findDraft(target);
    if (existing) return mapMediaRow(existing, 0);
    try {
      return await this.processAndUploadImage(buffer, mimeType, folder, uploadMeta, target);
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner = await this.findDraft(target);
        if (winner) return mapMediaRow(winner, 0);
      }
      throw error;
    }
  }

  private async findDraft(target: DraftTarget): Promise<typeof mediaAssets.$inferSelect | null> {
    const [row] = await db
      .select()
      .from(mediaAssets)
      .where(
        and(eq(mediaAssets.batchId, target.batchId), eq(mediaAssets.clientId, target.clientId)),
      )
      .limit(1);
    return row ?? null;
  }

  /** Inserts the asset row; if that fails, removes the files already uploaded to R2. */
  private async insertOrCleanUp(
    values: typeof mediaAssets.$inferInsert,
    uploadedKeys: readonly string[],
  ): Promise<Array<typeof mediaAssets.$inferSelect>> {
    try {
      return await db.insert(mediaAssets).values(values).returning();
    } catch (error) {
      const results = await Promise.allSettled(
        Array.from(new Set(uploadedKeys)).map((key) => this.r2Client.delete(key)),
      );
      const failed = results.filter((r) => r.status === 'rejected').length;
      this.logger.warn(
        `Media insert failed; removed ${results.length - failed}/${results.length} uploaded files`,
      );
      throw error;
    }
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

    // Unsaved bulk-converter drafts never appear in the library or the media picker.
    const conditions: SQL[] = [eq(mediaAssets.status, 'ready')];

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
      data: rows.map((row) => mapMediaRow(row, assetUsage(row, usageCounts))),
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
    return mapMediaRow(record, assetUsage(record, usageCounts));
  }

  async deleteMedia(id: string): Promise<{ deleted: boolean; id: string }> {
    const [existing] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
    if (!existing) {
      throw new NotFoundException(`Media asset ${id} not found`);
    }

    await Promise.all(storageKeys(existing).map((key) => this.r2Client.delete(key)));

    await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
    this.logger.log(`Deleted media asset ${id} from R2 and database`);

    return { deleted: true, id };
  }

  private async processAndUploadBrandSvg(
    buffer: Buffer,
    uploadMeta?: UploadMediaMetadata,
    draft?: DraftTarget,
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

    const [inserted] = await this.insertOrCleanUp(
      {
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
        status: draft ? 'draft' : 'ready',
        batchId: draft?.batchId ?? null,
        clientId: draft?.clientId ?? null,
      },
      [svgKey],
    );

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
      status: draft ? 'draft' : 'ready',
      masterUrl: null,
      masterWidth: null,
      masterHeight: null,
      masterSizeBytes: null,
      originalSizeBytes: null,
      encodeQuality: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  private async getUsageCounts(
    rows: Array<typeof mediaAssets.$inferSelect>,
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (rows.length === 0) return counts;

    const urls = Array.from(new Set(rows.flatMap(assetUrls)));
    if (urls.length === 0) return counts;

    // Every table that stores a media URL: product photos, banners (desktop + mobile), brand logos.
    const result = await db.execute<{ url: string; count: number }>(sql`
      select u.url, count(*)::int as count from (
        select ${productImages.imageUrl} as url from ${productImages}
        union all select ${banners.desktopImageUrl} from ${banners}
        union all select ${banners.mobileImageUrl} from ${banners}
        union all select ${brands.logoUrl} from ${brands}
      ) u
      where u.url in (${sql.join(
        urls.map((url) => sql`${url}`),
        sql`, `,
      )})
      group by u.url`);

    for (const row of result.rows) {
      counts.set(row.url, Number(row.count));
    }
    return counts;
  }
}

function assetUrls(row: typeof mediaAssets.$inferSelect): string[] {
  return [row.fullUrl, row.cardUrl, row.thumbnailUrl, row.masterUrl].filter((url): url is string =>
    Boolean(url),
  );
}

function assetUsage(row: typeof mediaAssets.$inferSelect, counts: Map<string, number>): number {
  return assetUrls(row).reduce((sum, url) => sum + (counts.get(url) ?? 0), 0);
}
