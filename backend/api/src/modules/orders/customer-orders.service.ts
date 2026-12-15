import { Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import {
  bdPhoneSpellings,
  buildOrderVariantLabel,
  customerCanCancelOrder,
  type CustomerOrderDetail,
  type CustomerOrderPreviewItem,
  type CustomerOrderSummary,
} from '@ruvlora/shared';
import { db } from '../../database';
import { customerProfiles, orderItems, orders, productVariants } from '../../database/schema';
import { loadPrimaryImageUrls } from '../catalog/products.service';
import { qualifiedOrderId } from '../../common/qualified-order-id';
import { OrdersRepository } from './orders.repository';

/** Most recent orders shown in the account; older ones stay reachable through support. */
export const CUSTOMER_ORDERS_LIMIT = 50;
/** Thumbnails shown per order in the list; the rest is summed up as "+N more". */
export const CUSTOMER_ORDER_PREVIEW_ITEMS = 3;

type ItemRow = {
  item: typeof orderItems.$inferSelect;
  productId: string;
};

function variantLabelOf(item: ItemRow['item']): string {
  return (
    item.variantLabel ??
    buildOrderVariantLabel({ volumeMl: item.variantVolumeMl, variantType: null })
  );
}

/** Order lines with the product id, needed to look up the product's current primary image. */
function selectItemsWithProduct() {
  return db
    .select({ item: orderItems, productId: productVariants.productId })
    .from(orderItems)
    .innerJoin(productVariants, eq(orderItems.variantId, productVariants.id));
}

async function withImages(rows: ItemRow[]) {
  const images = await loadPrimaryImageUrls([...new Set(rows.map((r) => r.productId))]);
  return rows.map((row) => ({ ...row, image: images[row.productId] ?? null }));
}

type OrderRow = {
  orderNumber: string;
  status: string;
  createdAt: Date;
  totalAmount: string;
  placedByProfileId: string | null;
};

/**
 * Orders the account placed, plus guest orders (no account) made with the account's phone or
 * verified email. shortcut: phone is not verified yet, so a guest order shows to whoever registers
 * that number; require a verified phone here once SMS OTP ships.
 */
async function ownedBy(profileId: string): Promise<SQL> {
  const own = eq(orders.placedByProfileId, profileId);
  const [profile] = await db
    .select({
      phone: customerProfiles.phone,
      email: customerProfiles.email,
      emailVerifiedAt: customerProfiles.emailVerifiedAt,
    })
    .from(customerProfiles)
    .where(eq(customerProfiles.id, profileId))
    .limit(1);
  const guestMatches = [
    profile?.phone ? inArray(orders.customerPhone, bdPhoneSpellings(profile.phone)) : undefined,
    profile?.email && profile.emailVerifiedAt
      ? sql`lower(${orders.customerEmail}) = ${profile.email.toLowerCase()}`
      : undefined,
  ].filter((c): c is SQL => c !== undefined);
  if (guestMatches.length === 0) return own;
  return or(own, and(isNull(orders.placedByProfileId), or(...guestMatches)))!;
}

function toSummary(row: OrderRow, itemCount: number, profileId: string): CustomerOrderSummary {
  return {
    orderNumber: row.orderNumber,
    status: row.status as CustomerOrderSummary['status'],
    createdAt: row.createdAt.toISOString(),
    totalAmount: Number(row.totalAmount),
    itemCount,
    // Guest orders are view-only: the phone match is not proof of ownership.
    canCancel: row.placedByProfileId === profileId && customerCanCancelOrder(row.status),
  };
}

/**
 * A signed-in customer's orders (see `ownedBy`). Only orders placed from the account itself can
 * be cancelled (`cancelOrderPlacedBy`). Admin-only fields
 * (notes, cancel reason, IP, fraud data) are never returned.
 */
@Injectable()
export class CustomerOrdersService {
  constructor(private readonly ordersRepository: OrdersRepository) {}

  async list(profileId: string): Promise<CustomerOrderSummary[]> {
    const owned = await ownedBy(profileId);
    const rows = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        createdAt: orders.createdAt,
        totalAmount: orders.totalAmount,
        placedByProfileId: orders.placedByProfileId,
        itemCount: sql<number>`(select coalesce(sum(${orderItems.quantity}), 0)::int from ${orderItems} where ${orderItems.orderId} = ${qualifiedOrderId})`,
      })
      .from(orders)
      // Trashed orders stay visible: admin trash is staff-only housekeeping.
      .where(owned)
      .orderBy(desc(orders.createdAt))
      .limit(CUSTOMER_ORDERS_LIMIT);
    const previews = await this.previewItems(rows.map((row) => row.id));
    return rows.map((row) => ({
      ...toSummary(row, Number(row.itemCount), profileId),
      previewItems: previews.get(row.id) ?? [],
    }));
  }

  private async previewItems(orderIds: string[]): Promise<Map<string, CustomerOrderPreviewItem[]>> {
    const byOrder = new Map<string, CustomerOrderPreviewItem[]>();
    if (orderIds.length === 0) return byOrder;
    // shortcut: loads every line of up to 50 orders (a few hundred rows); window per order if it grows.
    const rows = await selectItemsWithProduct()
      .where(inArray(orderItems.orderId, orderIds))
      .orderBy(desc(orderItems.totalPrice), asc(orderItems.id));
    const perOrder = new Map<string, number>();
    const kept = rows.filter(({ item }) => {
      const count = perOrder.get(item.orderId) ?? 0;
      perOrder.set(item.orderId, count + 1);
      return count < CUSTOMER_ORDER_PREVIEW_ITEMS;
    });
    for (const { item, image } of await withImages(kept)) {
      byOrder.set(item.orderId, [
        ...(byOrder.get(item.orderId) ?? []),
        {
          productName: item.productName,
          variantLabel: variantLabelOf(item),
          quantity: item.quantity,
          image,
        },
      ]);
    }
    return byOrder;
  }

  async detail(profileId: string, orderNumber: string): Promise<CustomerOrderDetail> {
    const owned = await ownedBy(profileId);
    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.orderNumber, orderNumber), owned))
      .limit(1);
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found.' });
    }

    const items = await withImages(
      await selectItemsWithProduct()
        .where(eq(orderItems.orderId, order.id))
        .orderBy(desc(orderItems.totalPrice), asc(orderItems.id)),
    );
    return {
      ...toSummary(
        order,
        items.reduce((sum, { item }) => sum + item.quantity, 0),
        profileId,
      ),
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      deliveryAddress: order.deliveryAddress,
      deliveryCity: order.deliveryCity,
      deliveryDistrict: order.deliveryDistrict,
      subtotalAmount: Number(order.subtotalAmount),
      discountAmount: Number(order.discountAmount),
      deliveryCharge: Number(order.deliveryCharge),
      items: items.map(({ item, image }) => ({
        productName: item.productName,
        variantLabel: variantLabelOf(item),
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
        image,
        isGift: item.isGift === true,
      })),
      // Same data as the admin invoice; the order note stays out because staff can edit it.
      invoice: { ...(await this.ordersRepository.getInvoiceData(order.id)), note: null },
    };
  }

  cancel(profileId: string, orderNumber: string, reason?: string) {
    return this.ordersRepository.cancelOrderPlacedBy(profileId, orderNumber, reason || undefined);
  }
}
