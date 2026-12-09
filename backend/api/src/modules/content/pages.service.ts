import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import type {
  AdminCmsPage,
  AdminCmsPageCreate,
  AdminCmsPageList,
  AdminCmsPageUpdate,
  PublicCmsPage,
} from '@ruvlora/shared';
import { db } from '../../database';
import { cmsPages } from '../../database/schema';
import { isUniqueViolation } from '../../common/pg-errors';

type PageRow = typeof cmsPages.$inferSelect;

const SLUG_TAKEN = 'Another page already uses this slug';

export function toAdminCmsPage(row: PageRow): AdminCmsPage {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    isPublished: row.isPublished,
    updatedAt: row.updatedAt.toISOString(),
    contentJson: row.contentJson,
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
  };
}

/** Policy and info pages (Tiptap JSON) for the storefront footer links. */
@Injectable()
export class PagesService {
  private readonly logger = new Logger(PagesService.name);

  async list(): Promise<AdminCmsPageList> {
    const items = await db
      .select({
        id: cmsPages.id,
        title: cmsPages.title,
        slug: cmsPages.slug,
        isPublished: cmsPages.isPublished,
        updatedAt: cmsPages.updatedAt,
      })
      .from(cmsPages)
      .orderBy(asc(cmsPages.title));
    return { items: items.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() })) };
  }

  async get(id: string): Promise<AdminCmsPage> {
    const [row] = await db.select().from(cmsPages).where(eq(cmsPages.id, id)).limit(1);
    if (!row) throw new NotFoundException('Page not found');
    return toAdminCmsPage(row);
  }

  /** Published pages only; drafts are a plain 404 so their slugs don't leak. */
  async getPublished(slug: string): Promise<PublicCmsPage> {
    const [row] = await db
      .select()
      .from(cmsPages)
      .where(and(eq(cmsPages.slug, slug), eq(cmsPages.isPublished, true)))
      .limit(1);
    if (!row) throw new NotFoundException('Page not found');
    const { id: _id, isPublished: _published, ...page } = toAdminCmsPage(row);
    return page;
  }

  async create(input: AdminCmsPageCreate): Promise<AdminCmsPage> {
    const created = await this.writeOrConflict(() => db.insert(cmsPages).values(input).returning());
    this.revalidate(created.slug);
    return toAdminCmsPage(created);
  }

  async update(id: string, patch: AdminCmsPageUpdate): Promise<AdminCmsPage> {
    const existing = await this.get(id);
    const updated = await this.writeOrConflict(() =>
      db
        .update(cmsPages)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(cmsPages.id, id))
        .returning(),
    );
    this.revalidate(existing.slug);
    if (updated.slug !== existing.slug) this.revalidate(updated.slug);
    return toAdminCmsPage(updated);
  }

  async remove(id: string): Promise<{ id: string }> {
    const [deleted] = await db
      .delete(cmsPages)
      .where(eq(cmsPages.id, id))
      .returning({ slug: cmsPages.slug });
    if (!deleted) throw new NotFoundException('Page not found');
    this.revalidate(deleted.slug);
    return { id };
  }

  private async writeOrConflict(write: () => Promise<PageRow[]>): Promise<PageRow> {
    try {
      const [row] = await write();
      if (!row) throw new NotFoundException('Page not found');
      return row;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(SLUG_TAKEN);
      throw error;
    }
  }

  /** Fire-and-forget, like banners: the storefront refetches the page on its next request. */
  private revalidate(slug: string): void {
    const storefrontUrl = process.env.STOREFRONT_URL || 'http://localhost:3000';
    const secret = process.env.REVALIDATE_SECRET || '';
    if (!secret) return;
    const tag = `page:${slug}`;
    void fetch(`${storefrontUrl}/api/revalidate?tag=${encodeURIComponent(tag)}`, {
      method: 'POST',
      headers: { 'x-revalidate-secret': secret },
    }).catch(() => this.logger.warn(`Failed to dispatch storefront revalidation for tag: ${tag}`));
  }
}
