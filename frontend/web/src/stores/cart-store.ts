import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

export interface CartItem {
  readonly id: string;
  readonly productId: string;
  readonly variantId: string;
  readonly slug: string;
  readonly name: string;
  readonly brand: string;
  readonly concentration: string;
  readonly sizeMl: number;
  readonly formatLabel?: string | undefined;
  readonly priceBdt: number;
  readonly compareAtPriceBdt?: number | undefined;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly quantity: number;
  readonly maxStock: number;
}

export type CartItemInput = Omit<CartItem, 'id' | 'quantity'> & {
  readonly id?: string | undefined;
  readonly quantity?: number | undefined;
};

export interface AddItemOptions {
  readonly openSidebar?: boolean | undefined;
}

export interface CartState {
  items: CartItem[];
  isOpen: boolean;
  lastAddedId: string | null;
  addItem: (input: CartItemInput, options?: AddItemOptions) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  incrementQuantity: (id: string) => void;
  decrementQuantity: (id: string) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  setOpen: (open: boolean) => void;
}

export const CART_STORAGE_KEY = 'ruvlora-cart-storage';

/** v1 drops saved items without a live variant UUID (the old dummy catalog); v2 keys lines by variant. */
export const CART_STORE_VERSION = 2;

const VARIANT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Keeps only saved items checkout can order; anything malformed becomes an empty cart. */
export function migrateCartState(persisted: unknown, _version: number): { items: CartItem[] } {
  const raw = (persisted as { items?: unknown } | null | undefined)?.items;
  if (!Array.isArray(raw)) return { items: [] };
  const live = raw.filter(
    (item): item is CartItem =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as { variantId?: unknown }).variantId === 'string' &&
      VARIANT_UUID.test((item as { variantId: string }).variantId),
  );
  // Old ids were productId:sizeMl; one line per variant now, so repeats merge within stock.
  const byVariant = new Map<string, CartItem>();
  for (const item of live) {
    const seen = byVariant.get(item.variantId);
    byVariant.set(
      item.variantId,
      seen
        ? { ...seen, quantity: clampStockQuantity(seen.quantity + item.quantity, seen.maxStock) }
        : { ...item, id: item.variantId },
    );
  }
  return { items: [...byVariant.values()] };
}

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export function getSafeStorage(): StateStorage {
  if (typeof window === 'undefined') {
    return noopStorage;
  }
  try {
    return window.localStorage;
  } catch {
    return noopStorage;
  }
}

export function buildCardCartItemInput(
  product: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly brand: string;
    readonly priceBdt: number;
    readonly compareAtPriceBdt?: number | undefined;
    readonly imageSrc: string;
    readonly imageAlt: string;
    readonly concentration?: string | undefined;
    readonly defaultSizeMl?: number | undefined;
    /** Live variant UUID; dummy cards without one get a placeholder checkout rejects. */
    readonly defaultVariantId?: string | null | undefined;
    readonly defaultFormatLabel?: string | undefined;
  },
  maxStock = 10,
): CartItemInput {
  const sizeMl = product.defaultSizeMl ?? 100;
  return {
    productId: product.id,
    variantId: product.defaultVariantId ?? `${product.id}-${sizeMl}`,
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    concentration: product.concentration ?? 'Eau de Parfum',
    sizeMl,
    ...(product.defaultFormatLabel ? { formatLabel: product.defaultFormatLabel } : {}),
    priceBdt: product.priceBdt,
    compareAtPriceBdt: product.compareAtPriceBdt,
    imageSrc: product.imageSrc,
    imageAlt: product.imageAlt,
    maxStock,
  };
}

function clampStockQuantity(requestedQty: number, maxStock: number): number {
  const safeMax = Math.max(0, Math.floor(maxStock));
  if (safeMax <= 0) {
    return 0;
  }
  const safeRequested = Number.isFinite(requestedQty) ? Math.floor(requestedQty) : 1;
  return Math.min(Math.max(1, safeRequested), safeMax);
}

export function selectCartItemCount(items: readonly CartItem[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function selectCartSubtotalBdt(items: readonly CartItem[]): number {
  return items.reduce((total, item) => total + item.priceBdt * item.quantity, 0);
}

export function selectCartSavingsBdt(items: readonly CartItem[]): number {
  return items.reduce((total, item) => {
    if (!item.compareAtPriceBdt || item.compareAtPriceBdt <= item.priceBdt) {
      return total;
    }
    return total + (item.compareAtPriceBdt - item.priceBdt) * item.quantity;
  }, 0);
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      lastAddedId: null,

      addItem: (input, options) =>
        set((state) => {
          const safeMaxStock = Math.max(0, Math.floor(input.maxStock));
          if (safeMaxStock <= 0) {
            return state;
          }

          const itemId = input.id ?? input.variantId;
          const requestedQty = input.quantity ?? 1;
          const shouldOpen = options?.openSidebar ?? true;
          const existingIndex = state.items.findIndex((item) => item.id === itemId);

          if (existingIndex !== -1) {
            const existing = state.items[existingIndex]!;
            const mergedMaxStock = safeMaxStock;
            const nextQty = clampStockQuantity(existing.quantity + requestedQty, mergedMaxStock);
            const nextItems = state.items.map((item, idx) =>
              idx === existingIndex
                ? {
                    ...item,
                    priceBdt: input.priceBdt,
                    compareAtPriceBdt: input.compareAtPriceBdt,
                    maxStock: mergedMaxStock,
                    quantity: nextQty,
                  }
                : item,
            );
            return {
              items: nextItems,
              isOpen: shouldOpen ? true : state.isOpen,
              lastAddedId: itemId,
            };
          }

          const initialQty = clampStockQuantity(requestedQty, safeMaxStock);
          if (initialQty <= 0) {
            return state;
          }

          const newItem: CartItem = {
            id: itemId,
            productId: input.productId,
            variantId: input.variantId,
            slug: input.slug,
            name: input.name,
            brand: input.brand,
            concentration: input.concentration,
            sizeMl: input.sizeMl,
            formatLabel: input.formatLabel,
            priceBdt: input.priceBdt,
            compareAtPriceBdt: input.compareAtPriceBdt,
            imageSrc: input.imageSrc,
            imageAlt: input.imageAlt,
            quantity: initialQty,
            maxStock: safeMaxStock,
          };

          return {
            items: [...state.items, newItem],
            isOpen: shouldOpen ? true : state.isOpen,
            lastAddedId: itemId,
          };
        }),

      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
          lastAddedId: state.lastAddedId === id ? null : state.lastAddedId,
        })),

      updateQuantity: (id, quantity) =>
        set((state) => {
          if (!Number.isFinite(quantity) || Math.floor(quantity) <= 0) {
            return {
              items: state.items.filter((item) => item.id !== id),
              lastAddedId: state.lastAddedId === id ? null : state.lastAddedId,
            };
          }

          return {
            items: state.items.map((item) =>
              item.id === id
                ? { ...item, quantity: clampStockQuantity(quantity, item.maxStock) }
                : item,
            ),
          };
        }),

      incrementQuantity: (id) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id
              ? { ...item, quantity: clampStockQuantity(item.quantity + 1, item.maxStock) }
              : item,
          ),
        })),

      decrementQuantity: (id) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, quantity: Math.max(1, item.quantity - 1) } : item,
          ),
        })),

      clearCart: () => set({ items: [], lastAddedId: null }),

      openCart: () => set({ isOpen: true }),

      closeCart: () => set({ isOpen: false }),

      setOpen: (open) => set({ isOpen: open }),
    }),
    {
      name: CART_STORAGE_KEY,
      storage: createJSONStorage(getSafeStorage),
      partialize: (state) => ({ items: state.items }),
      version: CART_STORE_VERSION,
      migrate: migrateCartState,
    },
  ),
);
