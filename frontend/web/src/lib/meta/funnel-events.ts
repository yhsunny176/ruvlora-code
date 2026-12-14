import type { MetaCustomData } from '@ruvlora/shared';
import {
  hasTrackingConsent,
  isMetaValue,
  loadMetaPixel,
  metaPixelId,
  trackMetaEvent,
} from './pixel-client';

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

export interface MetaPurchaseOrder {
  readonly orderNumber: string;
  readonly isPreviewMode: boolean;
  readonly breakdown: { readonly total: number };
  readonly items: readonly {
    readonly id: string;
    readonly variantId?: string | undefined;
    readonly quantity: number;
    readonly unitPriceBdt: number;
  }[];
}

/**
 * Thank You page Purchase, Pixel only: the API sends the CAPI Purchase at order placement with
 * the same event_id, so Meta dedupes them. A sessionStorage flag stops reload duplicates.
 * Never throws.
 */
export function trackPurchase(order: MetaPurchaseOrder): void {
  const pixelId = metaPixelId();
  if (order.isPreviewMode || !pixelId || !hasTrackingConsent()) return;
  if (!isMetaValue(order.breakdown.total)) return;
  const guardKey = `meta_purchased_${order.orderNumber}`;
  try {
    if (sessionStorage.getItem(guardKey)) return;
    loadMetaPixel(pixelId);
    const data = metaCartData(
      // Receipts saved before variantId existed used the variant id as the line id.
      order.items.map((i) => ({
        variantId: i.variantId ?? i.id,
        priceBdt: i.unitPriceBdt,
        quantity: i.quantity,
      })),
    );
    window.fbq?.(
      'track',
      'Purchase',
      { ...data, value: order.breakdown.total, order_id: order.orderNumber },
      { eventID: `purchase_${order.orderNumber}` },
    );
    sessionStorage.setItem(guardKey, '1');
  } catch {
    // Tracking must not break the confirmation page.
  }
}
