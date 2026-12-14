import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, ilike, ne, or, sql } from 'drizzle-orm';
import {
  REDIRECT_SELF_LOOP_MESSAGE,
  RedirectInputSchema,
  RedirectPatchSchema,
  type RedirectInput,
  type RedirectPatch,
} from '@ruvlora/shared';
import { db } from '../../database';
import { redirects } from '../../database/schema';
import { isUniqueViolation } from '../../common/pg-errors';

export const CreateRedirectDtoSchema = RedirectInputSchema;
export type CreateRedirectDto = RedirectInput;

export const UpdateRedirectDtoSchema = RedirectPatchSchema;
export type UpdateRedirectDto = RedirectPatch;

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

    if (sourcePath === targetPath) throw new BadRequestException(REDIRECT_SELF_LOOP_MESSAGE);

    const existing = await db
      .select({ id: redirects.id })
      .from(redirects)
      .where(eq(redirects.sourcePath, sourcePath))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException(`Redirect already exists for source path: ${sourcePath}`);
    }

    await this.assertNoTwoHopLoop(sourcePath, targetPath);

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
    const [current] = await db
      .select({ sourcePath: redirects.sourcePath, targetPath: redirects.targetPath })
      .from(redirects)
      .where(eq(redirects.id, id))
      .limit(1);
    if (!current) {
      throw new NotFoundException(`Redirect not found: ${id}`);
    }

    const updatePayload: Partial<typeof redirects.$inferInsert> = {};
    if (dto.sourcePath !== undefined) {
      updatePayload.sourcePath = this.normalizePath(dto.sourcePath);
    }
    if (dto.targetPath !== undefined) {
      updatePayload.targetPath = this.normalizeTarget(dto.targetPath);
    }
    if (dto.statusCode !== undefined) updatePayload.statusCode = dto.statusCode;
    if (dto.isActive !== undefined) updatePayload.isActive = dto.isActive;

    if (updatePayload.sourcePath !== undefined || updatePayload.targetPath !== undefined) {
      const sourcePath = updatePayload.sourcePath ?? current.sourcePath;
      const targetPath = updatePayload.targetPath ?? current.targetPath;
      if (sourcePath === targetPath) throw new BadRequestException(REDIRECT_SELF_LOOP_MESSAGE);
      await this.assertNoTwoHopLoop(sourcePath, targetPath, id);
    }

    try {
      const [updated] = await db
        .update(redirects)
        .set(updatePayload)
        .where(eq(redirects.id, id))
        .returning();
      if (!updated) {
        throw new NotFoundException(`Redirect not found: ${id}`);
      }
      return updated;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          `Redirect already exists for source path: ${updatePayload.sourcePath}`,
        );
      }
      throw error;
    }
  }

  /**
   * Rejects source -> target when another rule already sends target back to source.
   * Inactive rules count too, so switching one on later can't create a loop.
   * shortcut: longer chains (A -> B -> C -> A) are not checked; walk the chain if they show up.
   */
  private async assertNoTwoHopLoop(sourcePath: string, targetPath: string, excludeId?: string) {
    const conditions = [eq(redirects.sourcePath, targetPath), eq(redirects.targetPath, sourcePath)];
    if (excludeId) conditions.push(ne(redirects.id, excludeId));
    const [reverse] = await db
      .select({ id: redirects.id })
      .from(redirects)
      .where(and(...conditions))
      .limit(1);
    if (reverse) {
      throw new BadRequestException(
        `This would create a redirect loop: ${sourcePath} → ${targetPath} → ${sourcePath}. Edit or delete the other redirect first.`,
      );
    }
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
