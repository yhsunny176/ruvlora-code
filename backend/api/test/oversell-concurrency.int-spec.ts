/**
 * PR-12: oversell / concurrency proof against a real Postgres (the dev DB from backend/api/.env).
 * Not part of `pnpm test`; run with `pnpm test:db`. Creates its own hidden product, variant and
 * coupon, reuses the active "Outside Dhaka" zone, and deletes everything it made afterwards.
 */
import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import type { CreateOrderDto } from '@ruvlora/shared';
import { db, pool } from '../src/database';
import {
  coupons,
  customers,
  deliveryZones,
  inventoryLogs,
  orders,
  productVariants,
  products,
} from '../src/database/schema';
import { OrdersRepository } from '../src/modules/orders/orders.repository';

const PARALLEL = 8;
const tag = randomUUID().slice(0, 8);
const repo = new OrdersRepository();

let zoneId: string;
let productId: string;
let variantId: string;
let couponCode: string;
const phones: string[] = [];
const orderIds: string[] = [];

const freshPhone = () => {
  const phone = `019${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  phones.push(phone);
  return phone;
};

const checkout = (quantity: number, coupon?: string): CreateOrderDto => ({
  customerName: `PR12 Test ${tag}`,
  customerPhone: freshPhone(),
  customerEmail: null,
  deliveryAddress: 'House 1, Road 2, Agrabad, Chattogram',
  deliveryDistrict: 'Chattogram',
  deliveryCity: 'Chattogram',
  deliveryZoneId: zoneId,
  couponCode: coupon ?? null,
  orderNotes: null,
  items: [{ variantId, quantity }],
  turnstileToken: 'not-checked-by-the-repository',
});

/** Fires the orders at once and splits the settled results. */
async function placeInParallel(dtos: CreateOrderDto[]) {
  const results = await Promise.allSettled(
    dtos.map((dto) => repo.createAtomicOrder(dto, '127.0.0.1')),
  );
  const placed = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const failed = results.flatMap((r) => (r.status === 'rejected' ? [r.reason as Error] : []));
  orderIds.push(...placed.map((o) => o.orderId));
  return { placed, failed };
}

const stockNow = async () =>
  (
    await db
      .select({ stock: productVariants.stockQuantity })
      .from(productVariants)
      .where(eq(productVariants.id, variantId))
  )[0]!.stock;

beforeAll(async () => {
  const [zone] = await db
    .select({ id: deliveryZones.id })
    .from(deliveryZones)
    .where(and(eq(deliveryZones.name, 'Outside Dhaka'), eq(deliveryZones.isActive, true)))
    .limit(1);
  if (!zone) throw new Error('Dev DB needs an active "Outside Dhaka" delivery zone');
  zoneId = zone.id;

  const [product] = await db
    .insert(products)
    .values({
      name: `PR12 Oversell ${tag}`,
      slug: `pr12-oversell-${tag}`,
      descriptionJson: { type: 'doc', content: [] },
      concentration: 'EDP',
      basePrice: '1000.00',
      isActive: false, // never shown on the storefront
    })
    .returning({ id: products.id });
  productId = product!.id;

  const [variant] = await db
    .insert(productVariants)
    .values({
      productId,
      sku: `PR12-${tag}`,
      volumeMl: 100,
      price: '1000.00',
      stockQuantity: 1,
    })
    .returning({ id: productVariants.id });
  variantId = variant!.id;

  couponCode = `PR12${tag.toUpperCase()}`;
  await db.insert(coupons).values({
    code: couponCode,
    discountType: 'fixed_amount',
    discountValue: '100.00',
    usageLimit: 2,
  });
});

afterAll(async () => {
  try {
    if (phones.length) await db.delete(orders).where(inArray(orders.customerPhone, phones));
    if (phones.length) await db.delete(customers).where(inArray(customers.phone, phones));
    if (variantId) await db.delete(inventoryLogs).where(eq(inventoryLogs.variantId, variantId));
    if (couponCode) await db.delete(coupons).where(eq(coupons.code, couponCode));
    if (productId) await db.delete(products).where(eq(products.id, productId));
  } finally {
    await pool.end();
  }
});

jest.setTimeout(60_000);

describe('PR-12 oversell / concurrency (real DB)', () => {
  it(`${PARALLEL} parallel orders for stock 1: exactly one is placed, stock never negative`, async () => {
    const { placed, failed } = await placeInParallel(
      Array.from({ length: PARALLEL }, () => checkout(1)),
    );

    expect(placed).toHaveLength(1);
    expect(failed).toHaveLength(PARALLEL - 1);
    for (const error of failed) expect(error.message).toMatch(/Insufficient stock/);
    expect(await stockNow()).toBe(0);
  });

  it('cancelling restocks exactly once, and the freed unit sells exactly once again', async () => {
    const cancel = (orderId: string) =>
      repo.transitionOrderStatusAtomic(
        orderId,
        { status: 'cancelled', note: 'PR-12 concurrency test' },
        randomUUID(),
        (from, to) => {
          if (from === to) throw new Error(`already ${to}`);
        },
      );

    // Two admins cancel the same order at once: only one may put the unit back.
    const cancels = await Promise.allSettled([cancel(orderIds[0]!), cancel(orderIds[0]!)]);
    expect(cancels.filter((c) => c.status === 'fulfilled')).toHaveLength(1);
    expect(await stockNow()).toBe(1);

    const { placed } = await placeInParallel(Array.from({ length: PARALLEL }, () => checkout(1)));
    expect(placed).toHaveLength(1);
    expect(await stockNow()).toBe(0);

    const logs = await db
      .select({ change: inventoryLogs.quantityChange, newStock: inventoryLogs.newStock })
      .from(inventoryLogs)
      .where(eq(inventoryLogs.variantId, variantId));
    expect(logs.map((l) => l.change).sort()).toEqual([-1, -1, 1]);
    for (const log of logs) expect(log.newStock).toBeGreaterThanOrEqual(0);
  });

  it(`coupon with usage limit 2 under ${PARALLEL} parallel redemptions is used exactly twice`, async () => {
    await db
      .update(productVariants)
      .set({ stockQuantity: 20 })
      .where(eq(productVariants.id, variantId));

    const { placed } = await placeInParallel(
      Array.from({ length: PARALLEL }, () => checkout(1, couponCode)),
    );

    expect(placed).toHaveLength(2);
    const [coupon] = await db
      .select({ usageCount: coupons.usageCount })
      .from(coupons)
      .where(eq(coupons.code, couponCode));
    expect(coupon!.usageCount).toBe(2);
    expect(await stockNow()).toBe(18);
  });
});
