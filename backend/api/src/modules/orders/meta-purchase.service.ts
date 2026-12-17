import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { waitUntil } from '@vercel/functions';
import { asc, eq } from 'drizzle-orm';
import { db } from '../../database';
import { orderItems, orders } from '../../database/schema';
import { appConfig, metaCapiConfig } from '../../config/app.config';

/** Request signals the checkout call carries. Sent to Meta raw (never hashed). */
export interface MetaRequestContext {
  ip?: string | undefined;
  userAgent?: string | undefined;
  cookie?: string | undefined;
  referer?: string | undefined;
}

export interface PurchaseOrder {
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  deliveryCity: string;
  totalAmount: string;
  /** `isGift` lines are free extras, left out of the purchase contents. */
  items: { variantId: string; quantity: number; unitPrice: string; isGift?: boolean }[];
}

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
const letters = (value: string): string =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}]/gu, ''); // \p{M} keeps Bangla vowel signs
const LOOPBACK = /^(127\.|::1$|::ffff:127\.|localhost$)/i;

/** Meta wants digits with the country code: 01712345678 -> 8801712345678. */
export function metaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `880${digits.slice(1)}`;
  return `880${digits}`;
}

function cookieValue(cookie: string | undefined, name: string): string | undefined {
  const match = cookie?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match?.[1] || undefined;
}

/** Pure: the Purchase event from DB values, or null when the total is not a positive number. PII is normalized and SHA-256 hashed here. */
export function buildPurchaseEvent(
  order: PurchaseOrder,
  ctx: MetaRequestContext,
  eventTime: number,
  storefrontUrl: string,
) {
  // Number('') is 0, so empty and broken totals land here too.
  const value = Number(order.totalAmount);
  if (!Number.isFinite(value) || value <= 0) return null;
  const names = order.customerName.trim().split(/\s+/).map(letters).filter(Boolean);
  const hashed: Record<string, string | undefined> = {
    em: order.customerEmail?.trim().toLowerCase() || undefined,
    ph: metaPhone(order.customerPhone),
    fn: names[0],
    ln: names.length > 1 ? names[names.length - 1] : undefined,
    ct: letters(order.deliveryCity) || undefined,
    country: 'bd',
    external_id: order.customerId,
  };
  const user_data: Record<string, string> = {};
  for (const [key, value] of Object.entries(hashed)) if (value) user_data[key] = sha256(value);
  const ip = ctx.ip?.trim();
  if (ip && !LOOPBACK.test(ip)) user_data.client_ip_address = ip;
  if (ctx.userAgent) user_data.client_user_agent = ctx.userAgent.slice(0, 512);
  const fbp = cookieValue(ctx.cookie, '_fbp');
  if (fbp) user_data.fbp = fbp.slice(0, 256);
  const fbc = cookieValue(ctx.cookie, '_fbc');
  if (fbc) user_data.fbc = fbc.slice(0, 600);

  const base = storefrontUrl.replace(/\/+$/, '');
  // Only our own storefront page counts as the source; anything else falls back to /checkout.
  const sourceUrl = ctx.referer?.startsWith(`${base}/`) ? ctx.referer : `${base}/checkout`;
  const contents = order.items
    .filter((i) => !i.isGift)
    .map((i) => ({
      id: i.variantId,
      quantity: i.quantity,
      item_price: Number(i.unitPrice),
    }));

  return {
    event_name: 'Purchase' as const,
    event_id: `purchase_${order.orderNumber}`,
    event_time: eventTime,
    event_source_url: sourceUrl.slice(0, 2048),
    action_source: 'website' as const,
    user_data,
    custom_data: {
      currency: 'BDT' as const,
      value,
      content_type: 'product' as const,
      content_ids: contents.map((c) => c.id),
      contents,
      num_items: contents.reduce((sum, c) => sum + c.quantity, 0),
      order_id: order.orderNumber,
    },
  };
}

/** Server-side Purchase to Meta CAPI, deduped with the Thank You page Pixel by event_id. */
@Injectable()
export class MetaPurchaseService {
  private readonly logger = new Logger(MetaPurchaseService.name);

  /** Runs after the response (waitUntil on Vercel). Never throws: tracking must not fail orders. */
  scheduleForOrder(orderId: string, ctx: MetaRequestContext): void {
    try {
      if (!metaCapiConfig()) return;
      waitUntil(
        this.send(orderId, ctx).catch((error: unknown) => {
          this.logger.warn(`Meta Purchase for ${orderId} failed: ${describe(error)}`);
        }),
      );
    } catch (error) {
      this.logger.warn(`Could not schedule Meta Purchase for ${orderId}: ${describe(error)}`);
    }
  }

  async send(orderId: string, ctx: MetaRequestContext): Promise<boolean> {
    const config = metaCapiConfig();
    if (!config) return false;
    const order = await this.loadOrder(orderId);
    if (!order) return false;
    const event = buildPurchaseEvent(
      order,
      ctx,
      Math.floor(Date.now() / 1000),
      appConfig().storefrontUrl,
    );
    if (!event) {
      this.logger.warn(`Meta Purchase ${order.orderNumber}: skipped, total is not positive`);
      return false;
    }
    // Token goes in the body, not the URL, so it never lands in access logs.
    const res = await fetch(
      `https://graph.facebook.com/${config.version}/${config.pixelId}/events`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          data: [event],
          access_token: config.token,
          ...(config.testCode ? { test_event_code: config.testCode } : {}),
        }),
        signal: AbortSignal.timeout(5000),
      },
    );
    if (res.ok) this.logger.log(`Meta Purchase sent for ${order.orderNumber}`);
    else this.logger.warn(`Meta Purchase ${order.orderNumber}: Graph API ${res.status}`);
    return res.ok;
  }

  private async loadOrder(orderId: string): Promise<PurchaseOrder | null> {
    const [head] = await db
      .select({
        orderNumber: orders.orderNumber,
        customerId: orders.customerId,
        customerName: orders.customerName,
        customerPhone: orders.customerPhone,
        customerEmail: orders.customerEmail,
        deliveryCity: orders.deliveryCity,
        totalAmount: orders.totalAmount,
      })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!head) return null;
    const items = await db
      .select({
        variantId: orderItems.variantId,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
        isGift: orderItems.isGift,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId))
      .orderBy(asc(orderItems.id));
    return { ...head, items };
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.name : 'unknown';
}
