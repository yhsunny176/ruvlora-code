import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildCardCartItemInput,
  CART_STORE_VERSION,
  migrateCartState,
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
    expect(state.items[0]?.id).toBe(LIQUID_BRUN_100ML.variantId);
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

  it('keeps two variants of the same size as separate lines (F-25)', () => {
    const store = useCartStore.getState();
    store.addItem(LIQUID_BRUN_100ML);
    store.addItem({
      ...LIQUID_BRUN_100ML,
      variantId: 'french-avenue-liquid-brun-100-tester',
      formatLabel: 'Tester',
      priceBdt: 2200,
    });

    const items = useCartStore.getState().items;
    expect(items).toHaveLength(2);
    expect(items.map((i) => [i.variantId, i.priceBdt])).toEqual([
      ['french-avenue-liquid-brun-100', 2750],
      ['french-avenue-liquid-brun-100-tester', 2200],
    ]);
  });

  it('updates quantity with cap and removes item when updated to <= 0', () => {
    const store = useCartStore.getState();
    store.addItem(LIQUID_BRUN_100ML);
    store.addItem(RAYHAAN_LION_100ML);

    const brunId = LIQUID_BRUN_100ML.variantId;
    const lionId = RAYHAAN_LION_100ML.variantId;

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

    store.removeItem(LIQUID_BRUN_100ML.variantId);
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

describe('buildCardCartItemInput', () => {
  const card = {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Rayhaan Lion',
    slug: 'rayhaan-lion',
    brand: 'Rayhaan',
    priceBdt: 2707,
    compareAtPriceBdt: 2850,
    imageSrc: '/lion.webp',
    imageAlt: 'Lion',
    defaultSizeMl: 100,
  };

  it('uses the live default variant ID and format when the card has one', () => {
    const input = buildCardCartItemInput({
      ...card,
      defaultVariantId: 'b62a83a4-d06d-4c33-88a1-ad3bffd01065',
      defaultFormatLabel: 'Tester',
    });
    expect(input.variantId).toBe('b62a83a4-d06d-4c33-88a1-ad3bffd01065');
    expect(input.formatLabel).toBe('Tester');
    expect(input.priceBdt).toBe(2707);
    expect(input.sizeMl).toBe(100);
  });

  it('keeps a non-UUID placeholder for dummy cards without a variant ID', () => {
    expect(buildCardCartItemInput(card).variantId).toBe(`${card.id}-100`);
  });
});

describe('migrateCartState', () => {
  const live = {
    ...LIQUID_BRUN_100ML,
    id: 'live:100',
    variantId: 'b62a83a4-d06d-4c33-88a1-ad3bffd01065',
    quantity: 1,
  };
  const dummy = { ...RAYHAAN_LION_100ML, id: 'rayhaan-lion:100', quantity: 2 };

  it(`drops saved dummy items from carts older than version ${CART_STORE_VERSION}`, () => {
    expect(migrateCartState({ items: [live, dummy] }, 0)).toEqual({
      items: [{ ...live, id: live.variantId }],
    });
  });

  it('re-keys saved lines by variant and merges duplicates within stock', () => {
    const again = { ...live, id: 'other:100', quantity: 3 };
    expect(migrateCartState({ items: [live, again] }, 1)).toEqual({
      items: [{ ...live, id: live.variantId, quantity: 3 }],
    });
  });

  it('survives missing or malformed saved state without crashing', () => {
    expect(migrateCartState(undefined, 0)).toEqual({ items: [] });
    expect(migrateCartState({ items: 'nope' }, 0)).toEqual({ items: [] });
    expect(migrateCartState({ items: [null, 3, { variantId: 7 }] }, 0)).toEqual({ items: [] });
  });
});
