import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MetaCustomDataSchema } from '@ruvlora/shared';
import { metaCartData, trackPurchase } from '@/lib/meta/funnel-events';

describe('metaCartData', () => {
  it('builds BDT value, variant content_ids and contents from cart lines', () => {
    const data = metaCartData([
      { variantId: 'v-1', priceBdt: 2500, quantity: 2 },
      { variantId: 'v-2', priceBdt: 1200 },
    ]);
    expect(data).toEqual({
      currency: 'BDT',
      value: 6200,
      content_type: 'product',
      content_ids: ['v-1', 'v-2'],
      contents: [
        { id: 'v-1', quantity: 2, item_price: 2500 },
        { id: 'v-2', quantity: 1, item_price: 1200 },
      ],
      num_items: 3,
    });
    expect(MetaCustomDataSchema.safeParse(data).success).toBe(true);
  });

  it('caps lines at the schema limit so the CAPI route never rejects a big bag', () => {
    const lines = Array.from({ length: 60 }, (_, i) => ({ variantId: `v-${i}`, priceBdt: 10 }));
    const data = metaCartData(lines);
    expect(data.contents).toHaveLength(50);
    expect(data.value).toBe(600);
    expect(MetaCustomDataSchema.safeParse(data).success).toBe(true);
  });
});

describe('trackPurchase', () => {
  const store = new Map<string, string>();
  const fetchMock = vi.fn();
  let win: { fbq?: ((...a: unknown[]) => void) & { queue?: unknown[][] } };
  const order = {
    orderNumber: 'RL-1',
    isPreviewMode: false,
    breakdown: { total: 5880 },
    items: [
      { id: 'cart-1', variantId: 'v-1', quantity: 2, unitPriceBdt: 2900 },
      { id: 'v-legacy', quantity: 1, unitPriceBdt: 80 },
    ],
  };

  beforeEach(() => {
    store.clear();
    fetchMock.mockReset();
    win = {};
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', { createElement: () => ({}), head: { appendChild: () => {} } });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    vi.stubEnv('NEXT_PUBLIC_META_TRACKING_ENABLED', 'true');
    vi.stubEnv('NEXT_PUBLIC_META_PIXEL_ID', '1234567890');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const purchases = () => (win.fbq?.queue ?? []).filter((c) => c[1] === 'Purchase');

  it('fires one Pixel-only Purchase with purchase_<orderNumber> and the order total', () => {
    trackPurchase(order);
    trackPurchase(order); // reload: guarded by sessionStorage
    expect(purchases()).toEqual([
      [
        'track',
        'Purchase',
        {
          currency: 'BDT',
          value: 5880,
          content_type: 'product',
          content_ids: ['v-1', 'v-legacy'],
          contents: [
            { id: 'v-1', quantity: 2, item_price: 2900 },
            { id: 'v-legacy', quantity: 1, item_price: 80 },
          ],
          num_items: 3,
          order_id: 'RL-1',
        },
        { eventID: 'purchase_RL-1' },
      ],
    ]);
    expect(store.get('meta_purchased_RL-1')).toBe('1');
    // The server sends the CAPI Purchase; /api/meta/capi rejects it anyway.
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stays silent when the order total is not a positive number', () => {
    trackPurchase({ ...order, breakdown: { total: 0 } });
    trackPurchase({ ...order, breakdown: { total: Number.NaN } });
    expect(purchases()).toEqual([]);
    expect(store.size).toBe(0);
  });

  it('stays silent for preview receipts and when tracking is off', () => {
    trackPurchase({ ...order, isPreviewMode: true });
    vi.stubEnv('NEXT_PUBLIC_META_TRACKING_ENABLED', 'false');
    trackPurchase(order);
    expect(win.fbq).toBeUndefined();
    expect(store.size).toBe(0);
  });
});
