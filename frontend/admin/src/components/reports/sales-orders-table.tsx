import * as React from 'react';
import Link from 'next/link';
import type { SalesOrderLine, SalesOrdersReport } from '@ruvlora/shared';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { ORDER_SOURCE_LABELS, formatOrderDateTime } from '@/lib/order-list-format';
import { cn, formatBdt } from '@/lib/utils';

const th = 'px-2 py-3.5 font-semibold whitespace-nowrap';
const td = 'px-2 py-3 align-top';
const num = 'text-right tabular-nums whitespace-nowrap';
/** First column stays put while the wide table scrolls sideways. */
const sticky = 'bg-paper sticky left-0 z-10 pl-4';

export const sizeOf = (line: SalesOrderLine): string => line.variantLabel ?? `${line.volumeMl} ml`;

/** Coupon/manual discount (with code) over the product markdown; "—" when neither. */
export function DiscountCell({
  orderDiscount,
  couponCode,
  markdown,
}: {
  orderDiscount: number;
  couponCode?: string | null | undefined;
  markdown: number;
}): React.JSX.Element {
  if (orderDiscount <= 0 && markdown <= 0) return <span className="text-muted">—</span>;
  return (
    <>
      {orderDiscount > 0 ? (
        <span className="text-espresso block whitespace-nowrap tabular-nums">
          −{formatBdt(orderDiscount)}
          {couponCode ? (
            <span className="bg-amber-wash text-amber-deep ml-1.5 rounded-sm px-1 text-xs">
              {couponCode}
            </span>
          ) : null}
        </span>
      ) : null}
      {markdown > 0 ? (
        <span
          className="text-walnut block text-xs whitespace-nowrap tabular-nums"
          title="Product markdowns, already taken off the subtotal"
        >
          {formatBdt(markdown)} markdown
        </span>
      ) : null}
    </>
  );
}

export interface SalesOrdersTableProps {
  report: SalesOrdersReport;
}

/** One row per order with every product line; the footer totals the whole filtered period. */
export function SalesOrdersTable({ report }: SalesOrdersTableProps): React.JSX.Element {
  const { items, totals } = report;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-ledger text-espresso border-b">
            <th scope="col" className={cn(th, sticky)}>
              Date &amp; time
            </th>
            <th scope="col" className={th}>
              Order ID
            </th>
            <th scope="col" className={th}>
              Customer
            </th>
            <th scope="col" className={th}>
              Area
            </th>
            <th scope="col" className={th}>
              Products
            </th>
            <th scope="col" className={cn(th, 'text-right')}>
              Qty
            </th>
            <th scope="col" className={cn(th, 'text-right')}>
              Subtotal
            </th>
            <th scope="col" className={th}>
              Discount
            </th>
            <th scope="col" className={cn(th, 'text-right')}>
              Delivery
            </th>
            <th scope="col" className={cn(th, 'text-right')}>
              Total
            </th>
            <th scope="col" className={th}>
              Status
            </th>
            <th scope="col" className={cn(th, 'pr-4')}>
              Source
            </th>
          </tr>
        </thead>
        <tbody className="divide-ledger divide-y">
          {items.map((order) => (
            <tr key={order.id} className="group hover:bg-linen transition-colors duration-150">
              <td
                className={cn(
                  td,
                  sticky,
                  'text-walnut group-hover:bg-linen text-xs whitespace-nowrap tabular-nums',
                )}
              >
                {formatOrderDateTime(order.createdAt)}
              </td>
              <td className={td}>
                <Link
                  href={`/orders/${order.id}`}
                  className="text-espresso hover:text-amber font-medium whitespace-nowrap underline underline-offset-2"
                >
                  {order.orderNumber}
                </Link>
              </td>
              <td className={td}>
                <span
                  title={order.customerName}
                  className="text-espresso line-clamp-2 block max-w-36 font-medium break-words"
                >
                  {order.customerName}
                </span>
                {/* Plain text on purpose (owner request): no tel: link. */}
                <span className="text-walnut block text-xs whitespace-nowrap tabular-nums">
                  {order.customerPhone}
                </span>
              </td>
              <td className={cn(td, 'text-walnut max-w-36 min-w-24')}>
                {[order.district, order.zoneName].filter(Boolean).join(' · ') || (
                  <span className="text-muted">—</span>
                )}
              </td>
              <td className={td}>
                <ul className="space-y-1">
                  {order.items.map((line, i) => (
                    <li key={`${line.sku}-${i}`} className="max-w-64 min-w-44">
                      <span className="text-espresso block break-words">{line.productName}</span>
                      <span className="text-walnut block text-xs tabular-nums">
                        {sizeOf(line)} × {line.quantity}
                        <span className="text-muted"> · {formatBdt(line.unitPrice)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </td>
              <td className={cn(td, num)}>{order.units}</td>
              <td className={cn(td, num)}>{formatBdt(order.subtotal)}</td>
              <td className={td}>
                <DiscountCell
                  orderDiscount={order.orderDiscount}
                  couponCode={order.couponCode}
                  markdown={order.markdownDiscount}
                />
              </td>
              <td className={cn(td, num)}>{formatBdt(order.deliveryCharge)}</td>
              <td className={cn(td, num, 'text-espresso font-semibold')}>
                {formatBdt(order.total)}
              </td>
              <td className={td}>
                <OrderStatusBadge status={order.status} />
              </td>
              <td className={cn(td, 'text-walnut pr-4 whitespace-nowrap')}>
                {ORDER_SOURCE_LABELS[order.source]}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-strong bg-linen text-espresso border-t-2 font-semibold">
            <th scope="row" colSpan={5} className={cn(td, 'pl-4 text-left')}>
              Totals · {totals.orders} {totals.orders === 1 ? 'order' : 'orders'}
              <span className="text-walnut block text-xs font-normal">
                Every order in this view, all pages
              </span>
            </th>
            <td className={cn(td, num)}>{totals.units}</td>
            <td className={cn(td, num)}>{formatBdt(totals.subtotal)}</td>
            <td className={td}>
              <DiscountCell
                orderDiscount={totals.orderDiscount}
                markdown={totals.markdownDiscount}
              />
            </td>
            <td className={cn(td, num)}>{formatBdt(totals.deliveryCharge)}</td>
            <td className={cn(td, num)}>{formatBdt(totals.total)}</td>
            <td className={cn(td, 'pr-4')} colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
