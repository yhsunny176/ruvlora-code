import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getSafeStorage } from './cart-store';

export interface WishlistState {
  /** Saved product ids, newest first. */
  productIds: string[];
  /** Account whose server list this mirrors; null = this browser's guest list. */
  ownerId: string | null;
  setProductIds: (productIds: string[]) => void;
  setAll: (productIds: string[], ownerId: string | null) => void;
}

export const WISHLIST_STORAGE_KEY = 'ruvlora-wishlist';

/** `id` first when adding, gone when removing; never duplicated. */
export function toggledIds(ids: readonly string[], id: string, add: boolean): string[] {
  const rest = ids.filter((x) => x !== id);
  return add ? [id, ...rest] : rest;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set) => ({
      productIds: [],
      ownerId: null,
      setProductIds: (productIds) => set({ productIds }),
      setAll: (productIds, ownerId) => set({ productIds, ownerId }),
    }),
    {
      name: WISHLIST_STORAGE_KEY,
      storage: createJSONStorage(getSafeStorage),
      partialize: (state) => ({ productIds: state.productIds, ownerId: state.ownerId }),
      version: 1,
    },
  ),
);
