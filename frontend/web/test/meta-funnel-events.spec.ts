import { describe, expect, it } from 'vitest';
import { MetaCustomDataSchema } from '@ruvlora/shared';
import { metaCartData } from '@/lib/meta/funnel-events';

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
