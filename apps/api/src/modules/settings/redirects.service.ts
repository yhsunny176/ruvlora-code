import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../database';
import { redirects } from '../../database/schema';

export const CreateRedirectDtoSchema = z.object({
  sourcePath: z.string().min(1, 'Source path is required').max(500),
  targetPath: z.string().min(1, 'Target path is required').max(500),
  statusCode: z.union([z.literal(301), z.literal(302)]).default(301),
  isActive: z.boolean().default(true),
});
export type CreateRedirectDto = z.infer<typeof CreateRedirectDtoSchema>;

export const UpdateRedirectDtoSchema = CreateRedirectDtoSchema.partial();
export type UpdateRedirectDto = z.infer<typeof UpdateRedirectDtoSchema>;

@Injectable()
export class RedirectsService {
  /**
   * Normalizes a URL path by trimming whitespace, ensuring a leading slash,
   * and removing trailing slashes (except for root '/').
   */
  normalizePath(rawPath: string): string {
    const trimmed = rawPath.trim();
    if (!trimmed) {
      throw new BadRequestException('Path cannot be empty');
    }

    const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    if (withLeadingSlash.length > 1 && withLeadingSlash.endsWith('/')) {
      return withLeadingSlash.replace(/\/+$/, '');
    }

    return withLeadingSlash;
  }

  /**
   * Matches a requested path against active redirect rules and increments hitCount.
   */
  async resolveRedirect(requestedPath: string) {
    const normalized = this.normalizePath(requestedPath);

    const [match] = await db
      .select()
      .from(redirects)
      .where(and(eq(redirects.sourcePath, normalized), eq(redirects.isActive, true)))
      .limit(1);

    if (!match) {
      return {
        matched: false,
        sourcePath: normalized,
        targetUrl: null,
        statusCode: null,
      };
    }

    await db
      .update(redirects)
      .set({ hitCount: sql`${redirects.hitCount} + 1` })
      .where(eq(redirects.id, match.id));

    return {
      matched: true,
      sourcePath: normalized,
      targetUrl: match.targetPath,
      statusCode: match.statusCode,
    };
  }

  /**
   * Lists redirect rules for admin management with optional search filter.
   */
  async listRedirects(search?: string) {
    const trimmedSearch = search?.trim();
    const query = db.select().from(redirects);

    if (trimmedSearch) {
      return query
        .where(
          or(
            ilike(redirects.sourcePath, `%${trimmedSearch}%`),
            ilike(redirects.targetPath, `%${trimmedSearch}%`),
          ),
        )
        .orderBy(desc(redirects.createdAt));
    }

    return query.orderBy(desc(redirects.createdAt));
  }

  /**
   * Creates a new 301/302 redirect rule.
   */
  async createRedirect(dto: CreateRedirectDto) {
    const sourcePath = this.normalizePath(dto.sourcePath);
    const targetPath = this.normalizeTarget(dto.targetPath);

    if (sourcePath === targetPath) {
      throw new BadRequestException('Source path and target path cannot be identical');
    }

    const existing = await db
      .select({ id: redirects.id })
      .from(redirects)
      .where(eq(redirects.sourcePath, sourcePath))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException(`Redirect already exists for source path: ${sourcePath}`);
    }

    const [created] = await db
      .insert(redirects)
      .values({
        sourcePath,
        targetPath,
        statusCode: dto.statusCode ?? 301,
        isActive: dto.isActive ?? true,
      })
      .returning();

    return created;
  }

  /**
   * Updates an existing redirect rule by ID.
   */
  async updateRedirect(id: string, dto: UpdateRedirectDto) {
    const updatePayload: Partial<typeof redirects.$inferInsert> = {};

    if (dto.sourcePath !== undefined) {
      updatePayload.sourcePath = this.normalizePath(dto.sourcePath);
    }
    if (dto.targetPath !== undefined) {
      updatePayload.targetPath = this.normalizeTarget(dto.targetPath);
    }
    if (
      updatePayload.sourcePath !== undefined &&
      updatePayload.targetPath !== undefined &&
      updatePayload.sourcePath === updatePayload.targetPath
    ) {
      throw new BadRequestException('Source path and target path cannot be identical');
    }
    if (dto.statusCode !== undefined) updatePayload.statusCode = dto.statusCode;
    if (dto.isActive !== undefined) updatePayload.isActive = dto.isActive;

    const [updated] = await db
      .update(redirects)
      .set(updatePayload)
      .where(eq(redirects.id, id))
      .returning();

    if (!updated) {
      throw new NotFoundException(`Redirect not found: ${id}`);
    }

    return updated;
  }

  /**
   * Deletes a redirect rule by ID.
   */
  async deleteRedirect(id: string) {
    const [deleted] = await db.delete(redirects).where(eq(redirects.id, id)).returning();

    if (!deleted) {
      throw new NotFoundException(`Redirect not found: ${id}`);
    }

    return { deleted: true, id: deleted.id };
  }

  private normalizeTarget(rawTarget: string): string {
    const trimmed = rawTarget.trim();
    if (!trimmed) {
      throw new BadRequestException('Target path cannot be empty');
    }
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return this.normalizePath(trimmed);
  }
}
