import type { MetaCustomData } from '@ruvlora/shared';
import { trackMetaEvent } from './pixel-client';

export interface MetaCartLine {
  readonly variantId: string;
  readonly priceBdt: number;
  readonly quantity?: number | undefined;
}

// MetaCustomDataSchema allows at most 50 contents / content_ids.
const MAX_LINES = 50;

/** content_ids are variant UUIDs (Phase 1 decision); value is the full total even past 50 lines. */
export function metaCartData(lines: readonly MetaCartLine[]): MetaCustomData {
  const all = lines.map((l) => ({
    id: l.variantId,
    quantity: l.quantity ?? 1,
    item_price: l.priceBdt,
  }));
  const contents = all.slice(0, MAX_LINES);
  return {
    currency: 'BDT',
    value: all.reduce((sum, c) => sum + c.item_price * c.quantity, 0),
    content_type: 'product',
    content_ids: contents.map((c) => c.id),
    contents,
    num_items: all.reduce((sum, c) => sum + c.quantity, 0),
  };
}

/** Fire only from a user's add/buy-now click, never from undo or buy-now re-adds. */
export const trackAddToCart = (line: MetaCartLine): void => {
  trackMetaEvent('AddToCart', metaCartData([line]));
};
