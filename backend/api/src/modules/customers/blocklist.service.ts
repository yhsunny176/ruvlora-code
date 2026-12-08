import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, ilike, inArray, sql, type SQL } from 'drizzle-orm';
import {
  blockedPhoneSpellings,
  type AdminBlockedEntity,
  type AdminBlocklistCreate,
  type AdminBlocklistQuery,
  type AdminBlocklistResponse,
} from '@ruvlora/shared';
import { db } from '../../database';
import { blockedEntities } from '../../database/schema';

type BlockedRow = typeof blockedEntities.$inferSelect;

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const direct = (error as { code?: unknown }).code;
  const cause = (error as { cause?: { code?: unknown } }).cause?.code;
  return direct === '23505' || cause === '23505';
}

const alreadyBlocked = (type: string) =>
  new ConflictException(`This ${type === 'ip' ? 'IP' : 'phone number'} is already blocked.`);

export function toAdminBlockedEntity(row: BlockedRow): AdminBlockedEntity {
  return {
    id: row.id,
    type: row.type === 'ip' ? 'ip' : 'phone',
    value: row.value,
    reason: row.reason,
    blockedBy: row.blockedBy,
    createdAt: row.createdAt.toISOString(),
  };
}

const escapeLike = (text: string): string => text.replace(/[\\%_]/g, '\\$&');

/** COD blocklist (phones and IPs checked at checkout and on manual orders). */
@Injectable()
export class BlocklistService {
  /** Newest first; one statement (total via a window count). */
  async list(query: AdminBlocklistQuery): Promise<AdminBlocklistResponse> {
    const { type, q, page, limit } = query;
    const filters: SQL[] = [];
    if (type) filters.push(eq(blockedEntities.type, type));
    if (q) filters.push(ilike(blockedEntities.value, `%${escapeLike(q)}%`));
    const rows = await db
      .select({
        id: blockedEntities.id,
        type: blockedEntities.type,
        value: blockedEntities.value,
        reason: blockedEntities.reason,
        blockedBy: blockedEntities.blockedBy,
        createdAt: blockedEntities.createdAt,
        total: sql<number>`count(*) over ()`,
      })
      .from(blockedEntities)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(blockedEntities.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);
    return {
      items: rows.map(toAdminBlockedEntity),
      total: rows.length ? Number(rows[0]?.total) : 0,
      page,
      limit,
    };
  }

  /** Adds a phone (already normalized to 01…) or IP. Duplicates, in any spelling, are rejected. */
  async create(input: AdminBlocklistCreate, adminId: string): Promise<AdminBlockedEntity> {
    if (input.type === 'phone') {
      const existing = await db
        .select({ id: blockedEntities.id })
        .from(blockedEntities)
        .where(
          and(
            eq(blockedEntities.type, 'phone'),
            inArray(blockedEntities.value, blockedPhoneSpellings(input.value)),
          ),
        )
        .limit(1);
      if (existing.length) throw alreadyBlocked(input.type);
    }
    try {
      const [row] = await db
        .insert(blockedEntities)
        .values({ type: input.type, value: input.value, reason: input.reason, blockedBy: adminId })
        .returning();
      return toAdminBlockedEntity(row as BlockedRow);
    } catch (error) {
      if (isUniqueViolation(error)) throw alreadyBlocked(input.type);
      throw error;
    }
  }

  /** Removes every spelling of a blocked phone; returns how many entries went. */
  async removePhone(phone: string): Promise<number> {
    const rows = await db
      .delete(blockedEntities)
      .where(
        and(
          eq(blockedEntities.type, 'phone'),
          inArray(blockedEntities.value, blockedPhoneSpellings(phone)),
        ),
      )
      .returning({ id: blockedEntities.id });
    return rows.length;
  }

  async remove(id: string): Promise<{ id: string }> {
    const [row] = await db
      .delete(blockedEntities)
      .where(eq(blockedEntities.id, id))
      .returning({ id: blockedEntities.id });
    if (!row) throw new NotFoundException('Blocklist entry not found');
    return { id: row.id };
  }
}
