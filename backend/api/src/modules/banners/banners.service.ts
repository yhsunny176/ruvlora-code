import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { and, asc, eq, gt, isNull, lte, max, or } from 'drizzle-orm';
import {
  AdminBannerCreateSchema,
  type AdminBanner,
  type AdminBannerCreate,
  type AdminBannerList,
  type AdminBannerReorder,
  type AdminBannerUpdate,
  type BannerLocation,
  type BannerStatus,
  type PublicBanner,
} from '@ruvlora/shared';
import { db } from '../../database';
import { banners, mediaAssets } from '../../database/schema';

type BannerRow = typeof banners.$inferSelect;
type BannerWrite = Partial<typeof banners.$inferInsert>;
type Reader = Pick<typeof db, 'select'>;

const optionalDate = (value: string | null) => (value === null ? null : new Date(value));

function bannerStatus(row: BannerRow, now: Date): BannerStatus {
  if (!row.isActive) return 'inactive';
  if (row.validUntil && row.validUntil <= now) return 'expired';
  if (row.validFrom && row.validFrom > now) return 'scheduled';
  return 'live';
}

export function toAdminBanner(row: BannerRow, now: Date = new Date()): AdminBanner {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    linkUrl: row.linkUrl,
    buttonText: row.buttonText,
    desktopImageUrl: row.desktopImageUrl,
    mobileImageUrl: row.mobileImageUrl,
    displayLocation: row.displayLocation,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    validFrom: row.validFrom?.toISOString() ?? null,
    validUntil: row.validUntil?.toISOString() ?? null,
    status: bannerStatus(row, now),
  };
}

function toWrite(patch: AdminBannerUpdate): BannerWrite {
  const write: BannerWrite = {};
  if (patch.title !== undefined) write.title = patch.title;
  if (patch.subtitle !== undefined) write.subtitle = patch.subtitle;
  if (patch.linkUrl !== undefined) write.linkUrl = patch.linkUrl;
  if (patch.buttonText !== undefined) write.buttonText = patch.buttonText;
  if (patch.desktopImageUrl !== undefined) write.desktopImageUrl = patch.desktopImageUrl;
  if (patch.mobileImageUrl !== undefined) write.mobileImageUrl = patch.mobileImageUrl;
  if (patch.displayLocation !== undefined) write.displayLocation = patch.displayLocation;
  if (patch.isActive !== undefined) write.isActive = patch.isActive;
  if (patch.validFrom !== undefined) write.validFrom = optionalDate(patch.validFrom);
  if (patch.validUntil !== undefined) write.validUntil = optionalDate(patch.validUntil);
  return write;
}

/** Banners for the storefront hero/promotion slots; order is per display location. */
@Injectable()
export class BannersService {
  private readonly logger = new Logger(BannersService.name);

  /** Live banners for one storefront slot, in order. Alt text is the desktop image's gallery alt. */
  async listLive(location: BannerLocation, now: Date = new Date()): Promise<PublicBanner[]> {
    return db
      .select({
        id: banners.id,
        title: banners.title,
        linkUrl: banners.linkUrl,
        buttonText: banners.buttonText,
        desktopImageUrl: banners.desktopImageUrl,
        mobileImageUrl: banners.mobileImageUrl,
        altText: mediaAssets.altText,
      })
      .from(banners)
      .leftJoin(mediaAssets, eq(mediaAssets.fullUrl, banners.desktopImageUrl))
      .where(
        and(
          eq(banners.displayLocation, location),
          eq(banners.isActive, true),
          or(isNull(banners.validFrom), lte(banners.validFrom, now)),
          or(isNull(banners.validUntil), gt(banners.validUntil, now)),
        ),
      )
      .orderBy(asc(banners.sortOrder));
  }

  async list(): Promise<AdminBannerList> {
    const rows = await db
      .select()
      .from(banners)
      .orderBy(asc(banners.displayLocation), asc(banners.sortOrder));
    const now = new Date();
    return { items: rows.map((row) => toAdminBanner(row, now)) };
  }

  async create(input: AdminBannerCreate): Promise<AdminBanner> {
    const sortOrder = await this.nextSortOrder(db, input.displayLocation);
    const [created] = await db
      .insert(banners)
      .values({
        ...toWrite(input),
        title: input.title,
        desktopImageUrl: input.desktopImageUrl,
        sortOrder,
      })
      .returning();
    if (!created) throw new Error('Failed to create banner');
    this.revalidateStorefront();
    return toAdminBanner(created);
  }

  async update(id: string, patch: AdminBannerUpdate): Promise<AdminBanner> {
    const existing = await this.findOrThrow(id);
    const current = toAdminBanner(existing);
    const merged = AdminBannerCreateSchema.safeParse({ ...current, ...patch });
    if (!merged.success) {
      throw new BadRequestException(merged.error.issues[0]?.message ?? 'Invalid banner');
    }

    const write = toWrite(patch);
    if (patch.displayLocation !== undefined && patch.displayLocation !== existing.displayLocation) {
      write.sortOrder = await this.nextSortOrder(db, patch.displayLocation);
    }
    const [updated] = await db.update(banners).set(write).where(eq(banners.id, id)).returning();
    if (!updated) throw new NotFoundException('Banner not found');
    this.revalidateStorefront();
    return toAdminBanner(updated);
  }

  async setActive(id: string, isActive: boolean): Promise<AdminBanner> {
    const [updated] = await db
      .update(banners)
      .set({ isActive })
      .where(eq(banners.id, id))
      .returning();
    if (!updated) throw new NotFoundException('Banner not found');
    this.revalidateStorefront();
    return toAdminBanner(updated);
  }

  async remove(id: string): Promise<{ id: string }> {
    const deleted = await db
      .delete(banners)
      .where(eq(banners.id, id))
      .returning({ id: banners.id });
    if (deleted.length === 0) throw new NotFoundException('Banner not found');
    this.revalidateStorefront();
    return { id };
  }

  /** Locks the location's rows so two admins reordering at once can't interleave. */
  async reorder(input: AdminBannerReorder): Promise<AdminBannerList> {
    await db.transaction(async (tx) => {
      const rows = await tx
        .select({ id: banners.id })
        .from(banners)
        .where(eq(banners.displayLocation, input.displayLocation))
        .for('update');
      const stored = new Set(rows.map((r) => r.id));
      if (
        stored.size !== input.ids.length ||
        !input.ids.every((bannerId) => stored.has(bannerId))
      ) {
        throw new BadRequestException(
          'The list changed since you loaded it. Refresh and try again.',
        );
      }
      for (const [index, bannerId] of input.ids.entries()) {
        await tx.update(banners).set({ sortOrder: index }).where(eq(banners.id, bannerId));
      }
    });
    this.revalidateStorefront();
    return this.list();
  }

  /** Fire-and-forget, like brands/products: the storefront refetches on its next request. */
  private revalidateStorefront(): void {
    const storefrontUrl = process.env.STOREFRONT_URL || 'http://localhost:3000';
    const secret = process.env.REVALIDATE_SECRET || '';
    if (!secret) return;
    void fetch(`${storefrontUrl}/api/revalidate?tag=banners`, {
      method: 'POST',
      headers: { 'x-revalidate-secret': secret },
    }).catch(() => this.logger.warn('Failed to dispatch storefront revalidation for tag: banners'));
  }

  private async nextSortOrder(reader: Reader, location: string): Promise<number> {
    const [result] = await reader
      .select({ max: max(banners.sortOrder) })
      .from(banners)
      .where(eq(banners.displayLocation, location));
    return result?.max === null || result?.max === undefined ? 0 : result.max + 1;
  }

  private async findOrThrow(id: string): Promise<BannerRow> {
    const [row] = await db.select().from(banners).where(eq(banners.id, id)).limit(1);
    if (!row) throw new NotFoundException('Banner not found');
    return row;
  }
}
