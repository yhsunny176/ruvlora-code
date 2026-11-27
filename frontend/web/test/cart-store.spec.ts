import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildCartItemId,
  selectCartItemCount,
  selectCartSavingsBdt,
  selectCartSubtotalBdt,
  useCartStore,
  type CartItemInput,
} from '@/stores/cart-store';

const LIQUID_BRUN_100ML: CartItemInput = {
  productId: 'french-avenue-liquid-brun',
  variantId: 'french-avenue-liquid-brun-100',
  slug: 'french-avenue-liquid-brun',
  name: 'French Avenue Liquid Brun',
  brand: 'French Avenue',
  concentration: 'Eau de Parfum',
  sizeMl: 100,
  formatLabel: 'Full Bottle',
  priceBdt: 2750,
  compareAtPriceBdt: 3200,
  imageSrc: '/products/product-luquid-brun-french-avenue.webp',
  imageAlt: 'French Avenue Liquid Brun bottle',
  maxStock: 3,
};

const RAYHAAN_LION_100ML: CartItemInput = {
  productId: 'rayhaan-lion',
  variantId: 'rayhaan-lion-100',
  slug: 'rayhaan-lion',
  name: 'Rayhaan Lion',
  brand: 'Rayhaan',
  concentration: 'Eau de Parfum',
  sizeMl: 100,
  formatLabel: 'Full Bottle',
  priceBdt: 3150,
  compareAtPriceBdt: 3600,
  imageSrc: '/products/product-rayhaan-lion.webp',
  imageAlt: 'Rayhaan Lion bottle',
  maxStock: 5,
};

describe('useCartStore', () => {
  beforeEach(() => {
    useCartStore.setState({ items: [], isOpen: false, lastAddedId: null });
  });

  it('adds a fragrance variant and auto-opens the cart sidebar by default', () => {
    useCartStore.getState().addItem(LIQUID_BRUN_100ML);
    const state = useCartStore.getState();

    expect(state.isOpen).toBe(true);
    expect(state.items).toHaveLength(1);
    expect(state.items[0]?.id).toBe(buildCartItemId('french-avenue-liquid-brun', 100));
    expect(state.items[0]?.quantity).toBe(1);
    expect(state.lastAddedId).toBe(state.items[0]?.id);
  });

  it('supports adding without auto-opening when openSidebar is false', () => {
    useCartStore.getState().addItem(LIQUID_BRUN_100ML, { openSidebar: false });
    expect(useCartStore.getState().isOpen).toBe(false);
    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it('ignores out-of-stock variants (maxStock <= 0)', () => {
    useCartStore.getState().addItem({ ...LIQUID_BRUN_100ML, maxStock: 0 });
    const state = useCartStore.getState();

    expect(state.items).toHaveLength(0);
    expect(state.isOpen).toBe(false);
  });

  it('merges duplicate variants and caps quantity at maxStock', () => {
    const store = useCartStore.getState();
    store.addItem(LIQUID_BRUN_100ML);
    store.addItem({ ...LIQUID_BRUN_100ML, quantity: 5 });

    const item = useCartStore.getState().items[0];
    expect(useCartStore.getState().items).toHaveLength(1);
    expect(item?.quantity).toBe(3);
  });

  it('keeps distinct bottle sizes as separate cart line items', () => {
    const store = useCartStore.getState();
    store.addItem(LIQUID_BRUN_100ML);
    store.addItem({
      ...LIQUID_BRUN_100ML,
      variantId: 'french-avenue-liquid-brun-50',
      sizeMl: 50,
      priceBdt: 1650,
      compareAtPriceBdt: 1950,
    });

    expect(useCartStore.getState().items).toHaveLength(2);
    expect(selectCartItemCount(useCartStore.getState().items)).toBe(2);
    expect(selectCartSubtotalBdt(useCartStore.getState().items)).toBe(4400);
    expect(selectCartSavingsBdt(useCartStore.getState().items)).toBe(750);
  });

  it('enforces stock cap on increment and floors at 1 on decrement', () => {
    const store = useCartStore.getState();
    store.addItem(LIQUID_BRUN_100ML);
    const id = useCartStore.getState().items[0]!.id;

    store.incrementQuantity(id);
    store.incrementQuantity(id);
    store.incrementQuantity(id);
    expect(useCartStore.getState().items[0]?.quantity).toBe(3);

    store.decrementQuantity(id);
    store.decrementQuantity(id);
    store.decrementQuantity(id);
    expect(useCartStore.getState().items[0]?.quantity).toBe(1);
  });

  it('updates quantity with cap and removes item when updated to <= 0', () => {
    const store = useCartStore.getState();
    store.addItem(LIQUID_BRUN_100ML);
    store.addItem(RAYHAAN_LION_100ML);

    const brunId = buildCartItemId('french-avenue-liquid-brun', 100);
    const lionId = buildCartItemId('rayhaan-lion', 100);

    store.updateQuantity(lionId, 12);
    expect(useCartStore.getState().items.find((i) => i.id === lionId)?.quantity).toBe(5);

    store.updateQuantity(brunId, 0);
    expect(useCartStore.getState().items.find((i) => i.id === brunId)).toBeUndefined();
    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it('removes items, clears cart, and controls open/close sidebar state', () => {
    const store = useCartStore.getState();
    store.addItem(LIQUID_BRUN_100ML);
    store.addItem(RAYHAAN_LION_100ML);
    store.closeCart();
    expect(useCartStore.getState().isOpen).toBe(false);

    store.openCart();
    expect(useCartStore.getState().isOpen).toBe(true);

    store.removeItem(buildCartItemId('french-avenue-liquid-brun', 100));
    expect(useCartStore.getState().items).toHaveLength(1);

    store.clearCart();
    expect(useCartStore.getState().items).toHaveLength(0);
  });

  it('persists only items via partialize so isOpen always starts closed on reload', () => {
    useCartStore.getState().addItem(LIQUID_BRUN_100ML);
    const partialize = useCartStore.persist.getOptions().partialize;
    expect(partialize).toBeDefined();

    const persisted = partialize!(useCartStore.getState());
    expect(persisted).toHaveProperty('items');
    expect(persisted).not.toHaveProperty('isOpen');
  });
});
