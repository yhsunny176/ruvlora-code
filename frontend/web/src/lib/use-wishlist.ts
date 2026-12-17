'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { WISHLIST_MAX } from '@ruvlora/shared';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import {
  AuthApiError,
  fetchMyWishlist,
  mergeMyWishlist,
  setMyWishlistItem,
} from '@/lib/auth-client';
import { toggledIds, useWishlistStore } from '@/stores/wishlist-store';

export interface WishlistProduct {
  readonly id: string;
  readonly name: string;
}

/**
 * Heart state for any product card or page. Guests keep the list in this browser; signed-in
 * shoppers save to their account (optimistic, rolled back with a toast if the API refuses).
 */
const noopSubscribe = () => () => {};

export function useWishlist() {
  const stored = useWishlistStore((s) => s.productIds);
  // The list lives in localStorage: report none until hydrated, so server and client HTML match.
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const productIds = React.useMemo(() => (mounted ? stored : []), [mounted, stored]);
  const { user } = useStorefrontAuth();
  const userId = user?.id ?? null;

  const has = React.useCallback((id: string) => productIds.includes(id), [productIds]);

  const toggle = React.useCallback(
    async (product: WishlistProduct, options: { quiet?: boolean } = {}): Promise<void> => {
      const store = useWishlistStore.getState();
      const before = store.productIds;
      const add = !before.includes(product.id);
      if (add && before.length >= WISHLIST_MAX) {
        toast.error(`Your wishlist holds up to ${WISHLIST_MAX} products. Remove one first.`);
        return;
      }
      store.setProductIds(toggledIds(before, product.id, add));
      if (!options.quiet) {
        toast.success(
          add
            ? `Added ${product.name} to your wishlist`
            : `Removed ${product.name} from your wishlist`,
        );
      }
      if (!userId) return;
      try {
        store.setAll(await setMyWishlistItem(product.id, add), userId);
      } catch (error) {
        useWishlistStore.getState().setProductIds(before);
        toast.error(
          error instanceof AuthApiError && error.statusCode !== 401
            ? error.message
            : 'Could not update your wishlist. Please try again.',
        );
      }
    },
    [userId],
  );

  return { productIds, count: productIds.length, ready: mounted, has, toggle };
}

export type WishlistSyncStep =
  | { kind: 'none' }
  | { kind: 'clear' }
  | { kind: 'fetch' }
  | { kind: 'merge'; productIds: string[] };

/**
 * What to do when the session is known. Signed out: forget an account's list (shared devices),
 * keep a guest list. Signed in: merge a guest list once, otherwise load the account's list.
 * Another account's list on this browser is never merged into this one.
 */
export function wishlistSyncStep(
  ownerId: string | null,
  userId: string | null,
  localIds: readonly string[],
): WishlistSyncStep {
  if (!userId) return ownerId === null ? { kind: 'none' } : { kind: 'clear' };
  if (ownerId === null && localIds.length > 0) return { kind: 'merge', productIds: [...localIds] };
  return { kind: 'fetch' };
}

/** Keeps the stored list in step with the session (see `wishlistSyncStep`). */
export function useWishlistSessionSync(): void {
  const { user, isLoading } = useStorefrontAuth();
  const userId = user?.id ?? null;

  React.useEffect(() => {
    if (isLoading) return;
    const store = useWishlistStore.getState();
    const step = wishlistSyncStep(store.ownerId, userId, store.productIds);
    if (step.kind === 'none') return;
    if (step.kind === 'clear' || !userId) {
      store.setAll([], null);
      return;
    }
    let cancelled = false;
    (step.kind === 'merge' ? mergeMyWishlist(step.productIds) : fetchMyWishlist())
      .then((ids) => {
        if (!cancelled) useWishlistStore.getState().setAll(ids, userId);
      })
      .catch(() => {
        // Keep the local list; the next page load tries again.
      });
    return () => {
      cancelled = true;
    };
  }, [isLoading, userId]);
}

/** Mount once inside `AuthProvider` (root layout). */
export function WishlistSessionSync(): null {
  useWishlistSessionSync();
  return null;
}
