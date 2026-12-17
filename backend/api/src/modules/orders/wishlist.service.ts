import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { WISHLIST_MAX } from '@ruvlora/shared';
import { db } from '../../database';
import { customerProfiles, products, wishlistItems } from '../../database/schema';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Which guest ids to add on sign-in: live products not already saved, newest first, only as many
 * as still fit under the cap. Pure, so the merge rules are tested without a database.
 */
export function planWishlistMerge(
  saved: readonly string[],
  incoming: readonly string[],
  liveIds: ReadonlySet<string>,
  max = WISHLIST_MAX,
): string[] {
  const have = new Set(saved);
  const fresh = [...new Set(incoming)].filter((id) => liveIds.has(id) && !have.has(id));
  return fresh.slice(0, Math.max(0, max - saved.length));
}

/** Saved products of a signed-in storefront account. Writes lock the account row (cap races). */
@Injectable()
export class WishlistService {
  list(profileId: string): Promise<string[]> {
    return this.ids(db, profileId);
  }

  async add(profileId: string, productId: string): Promise<string[]> {
    return db.transaction(async (tx) => {
      const saved = await this.lockAndLoad(tx, profileId);
      if (saved.includes(productId)) return saved;
      if ((await this.liveIds(tx, [productId])).size === 0) {
        throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' });
      }
      if (saved.length >= WISHLIST_MAX) {
        throw new BadRequestException({
          code: 'WISHLIST_FULL',
          message: `Your wishlist holds up to ${WISHLIST_MAX} products. Remove one first.`,
        });
      }
      await tx.insert(wishlistItems).values({ profileId, productId }).onConflictDoNothing();
      return [productId, ...saved];
    });
  }

  async remove(profileId: string, productId: string): Promise<string[]> {
    await db
      .delete(wishlistItems)
      .where(and(eq(wishlistItems.profileId, profileId), eq(wishlistItems.productId, productId)));
    return this.ids(db, profileId);
  }

  /** Adds a guest list on sign-in; repeat calls add nothing twice. Returns the merged list. */
  async merge(profileId: string, incoming: readonly string[]): Promise<string[]> {
    return db.transaction(async (tx) => {
      const saved = await this.lockAndLoad(tx, profileId);
      const toAdd = planWishlistMerge(saved, incoming, await this.liveIds(tx, incoming));
      if (toAdd.length === 0) return saved;
      // Keep the guest order (newest first) by spacing created_at one millisecond apart.
      const now = Date.now();
      await tx
        .insert(wishlistItems)
        .values(
          toAdd.map((productId, i) => ({ profileId, productId, createdAt: new Date(now - i) })),
        )
        .onConflictDoNothing();
      return [...toAdd, ...saved];
    });
  }

  private async liveIds(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await tx
      .select({ id: products.id })
      .from(products)
      .where(and(inArray(products.id, [...ids]), eq(products.isActive, true)));
    return new Set(rows.map((r) => r.id));
  }

  private async lockAndLoad(tx: Tx, profileId: string): Promise<string[]> {
    await tx
      .select({ id: customerProfiles.id })
      .from(customerProfiles)
      .where(eq(customerProfiles.id, profileId))
      .for('update');
    return this.ids(tx, profileId);
  }

  private async ids(tx: Tx | typeof db, profileId: string): Promise<string[]> {
    const rows = await tx
      .select({ productId: wishlistItems.productId })
      .from(wishlistItems)
      .where(eq(wishlistItems.profileId, profileId))
      .orderBy(desc(wishlistItems.createdAt));
    return rows.map((r) => r.productId);
  }
}
