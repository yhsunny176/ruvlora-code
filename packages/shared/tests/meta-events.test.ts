import { describe, expect, it } from 'vitest';
import { MetaBrowserEventSchema, metaEventIdPrefix } from '../src';

const uuid = '123e4567-e89b-42d3-a456-426614174000';
const base = {
  event_name: 'AddToCart',
  event_id: `atc_${uuid}`,
  event_source_url: 'https://ruvlora.com/product/oud',
};

describe('MetaBrowserEventSchema', () => {
  it('accepts a browser event with product custom data', () => {
    const parsed = MetaBrowserEventSchema.parse({
      ...base,
      custom_data: {
        currency: 'BDT',
        value: 2500,
        content_type: 'product',
        content_ids: [uuid],
        contents: [{ id: uuid, quantity: 1, item_price: 2500 }],
        num_items: 1,
      },
    });
    expect(parsed.custom_data?.content_ids).toEqual([uuid]);
  });

  it('rejects Purchase: it is sent by the API only', () => {
    expect(
      MetaBrowserEventSchema.safeParse({ ...base, event_name: 'Purchase', event_id: 'purchase_R1' })
        .success,
    ).toBe(false);
  });

  it('rejects an event_id whose prefix does not match the event', () => {
    expect(MetaBrowserEventSchema.safeParse({ ...base, event_id: `pv_${uuid}` }).success).toBe(
      false,
    );
    expect(MetaBrowserEventSchema.safeParse({ ...base, event_id: 'atc_123' }).success).toBe(false);
  });

  it('rejects unknown fields, other currencies and non-http urls', () => {
    expect(MetaBrowserEventSchema.safeParse({ ...base, user_data: { em: 'x' } }).success).toBe(
      false,
    );
    expect(
      MetaBrowserEventSchema.safeParse({ ...base, custom_data: { currency: 'USD' } }).success,
    ).toBe(false);
    expect(
      MetaBrowserEventSchema.safeParse({ ...base, event_source_url: 'javascript:alert(1)' })
        .success,
    ).toBe(false);
  });

  it('maps each event to its id prefix', () => {
    expect(metaEventIdPrefix('PageView')).toBe('pv');
    expect(metaEventIdPrefix('InitiateCheckout')).toBe('ic');
  });
});
