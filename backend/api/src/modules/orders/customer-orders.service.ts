import { Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import {
  buildOrderVariantLabel,
  customerCanCancelOrder,
  type CustomerOrderDetail,
  type CustomerOrderSummary,
} from '@ruvlora/shared';
import { db } from '../../database';
import { orderItems, orders } from '../../database/schema';
import { qualifiedOrderId } from '../../common/qualified-order-id';
import { OrdersRepository } from './orders.repository';

/** Most recent orders shown in the account; older ones stay reachable through support. */
export const CUSTOMER_ORDERS_LIMIT = 50;

type OrderRow = {
  orderNumber: string;
  status: string;
  createdAt: Date;
  totalAmount: string;
};

function toSummary(row: OrderRow, itemCount: number): CustomerOrderSummary {
  return {
    orderNumber: row.orderNumber,
    status: row.status as CustomerOrderSummary['status'],
    createdAt: row.createdAt.toISOString(),
    totalAmount: Number(row.totalAmount),
    itemCount,
    canCancel: customerCanCancelOrder(row.status),
  };
}

/**
 * Orders a signed-in customer placed from their own account. Ownership is the order's
 * `placed_by_profile_id`, never the phone number, which is not verified. Admin-only fields
 * (notes, cancel reason, IP, fraud data) are never returned.
 */
@Injectable()
export class CustomerOrdersService {
  constructor(private readonly ordersRepository: OrdersRepository) {}

  async list(profileId: string): Promise<CustomerOrderSummary[]> {
    const rows = await db
      .select({
        orderNumber: orders.orderNumber,
        status: orders.status,
        createdAt: orders.createdAt,
        totalAmount: orders.totalAmount,
        itemCount: sql<number>`(select coalesce(sum(${orderItems.quantity}), 0)::int from ${orderItems} where ${orderItems.orderId} = ${qualifiedOrderId})`,
      })
      .from(orders)
      .where(and(eq(orders.placedByProfileId, profileId), isNull(orders.deletedAt)))
      .orderBy(desc(orders.createdAt))
      .limit(CUSTOMER_ORDERS_LIMIT);
    return rows.map((row) => toSummary(row, Number(row.itemCount)));
  }

  async detail(profileId: string, orderNumber: string): Promise<CustomerOrderDetail> {
    const [order] = await db
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.orderNumber, orderNumber),
          eq(orders.placedByProfileId, profileId),
          isNull(orders.deletedAt),
        ),
      )
      .limit(1);
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found.' });
    }

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    return {
      ...toSummary(
        order,
        items.reduce((sum, item) => sum + item.quantity, 0),
      ),
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      deliveryAddress: order.deliveryAddress,
      deliveryCity: order.deliveryCity,
      deliveryDistrict: order.deliveryDistrict,
      subtotalAmount: Number(order.subtotalAmount),
      discountAmount: Number(order.discountAmount),
      deliveryCharge: Number(order.deliveryCharge),
      items: items.map((item) => ({
        productName: item.productName,
        variantLabel:
          item.variantLabel ??
          buildOrderVariantLabel({ volumeMl: item.variantVolumeMl, variantType: null }),
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
      })),
      // Same data as the admin invoice; the order note stays out because staff can edit it.
      invoice: { ...(await this.ordersRepository.getInvoiceData(order.id)), note: null },
    };
  }

  cancel(profileId: string, orderNumber: string, reason?: string) {
    return this.ordersRepository.cancelOrderPlacedBy(profileId, orderNumber, reason || undefined);
  }
}
