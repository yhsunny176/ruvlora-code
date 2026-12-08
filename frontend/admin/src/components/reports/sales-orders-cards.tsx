import * as React from 'react';
import Link from 'next/link';
import type { SalesOrdersReport } from '@ruvlora/shared';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { DiscountCell, sizeOf } from '@/components/reports/sales-orders-table';
import { ORDER_SOURCE_LABELS, formatOrderDateTime } from '@/lib/order-list-format';
import { formatBdt } from '@/lib/utils';

function MoneyRow({
  label,
  children,
  strong = false,
}: {
  label: string;
  children: React.ReactNode;
  strong?: boolean;
}): React.JSX.Element {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className={strong ? 'text-espresso font-semibold' : 'text-walnut'}>{label}</dt>
      <dd
        className={
          strong
            ? 'text-espresso text-right font-semibold tabular-nums'
            : 'text-espresso text-right tabular-nums'
        }
      >
        {children}
      </dd>
    </div>
  );
}

export interface SalesOrdersCardsProps {
  report: SalesOrdersReport;
}

/** Below `md`: one card per order with the same data as the table, then the period totals. */
export function SalesOrdersCards({ report }: SalesOrdersCardsProps): React.JSX.Element {
  const { items, totals } = report;
  return (
    <>
      <ul className="divide-ledger divide-y">
        {items.map((order) => {
          const area = [order.district, order.zoneName].filter(Boolean).join(' · ');
          return (
            <li key={order.id}>
              <article className="space-y-3 p-4" aria-label={`Order ${order.orderNumber}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/orders/${order.id}`}
                      className="text-espresso hover:text-amber focus-visible:ring-focus-ring inline-flex min-h-11 items-center rounded-sm font-semibold break-all underline underline-offset-2 focus-visible:ring-2 focus-visible:outline-none"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="text-walnut text-xs tabular-nums">
                      {formatOrderDateTime(order.createdAt)} · {ORDER_SOURCE_LABELS[order.source]}
                    </p>
                  </div>
                  <div className="shrink-0 pt-2.5">
                    <OrderStatusBadge status={order.status} />
                  </div>
                </div>

                <div className="text-sm">
                  <p className="text-espresso font-medium break-words">{order.customerName}</p>
                  {/* Plain text on purpose (owner request): no tel: link. */}
                  <p className="text-walnut text-xs tabular-nums">{order.customerPhone}</p>
                  {area ? <p className="text-walnut text-xs break-words">{area}</p> : null}
                </div>

                <ul className="bg-linen space-y-1.5 rounded-md p-3 text-sm">
                  {order.items.map((line, i) => (
                    <li key={`${line.sku}-${i}`} className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="text-espresso block break-words">{line.productName}</span>
                        <span className="text-walnut block text-xs tabular-nums">
                          {sizeOf(line)} × {line.quantity}
                        </span>
                      </span>
                      <span className="text-espresso shrink-0 tabular-nums">
                        {formatBdt(line.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                <dl className="space-y-1 text-sm">
                  <MoneyRow label={`Subtotal · ${order.units} ${order.units === 1 ? 'pc' : 'pcs'}`}>
                    {formatBdt(order.subtotal)}
                  </MoneyRow>
                  <MoneyRow label="Discount">
                    <DiscountCell
                      orderDiscount={order.orderDiscount}
                      couponCode={order.couponCode}
                      markdown={order.markdownDiscount}
                    />
                  </MoneyRow>
                  <MoneyRow label="Delivery">{formatBdt(order.deliveryCharge)}</MoneyRow>
                  <MoneyRow label="Total" strong>
                    {formatBdt(order.total)}
                  </MoneyRow>
                </dl>
              </article>
            </li>
          );
        })}
      </ul>

      <section
        aria-label="Totals for every order in this view"
        className="border-strong bg-linen space-y-2 border-t-2 p-4"
      >
        <p className="text-espresso text-sm font-semibold">
          Totals · {totals.orders} {totals.orders === 1 ? 'order' : 'orders'}
          <span className="text-walnut block text-xs font-normal">
            Every order in this view, all pages
          </span>
        </p>
        <dl className="space-y-1 text-sm">
          <MoneyRow label="Units">{totals.units}</MoneyRow>
          <MoneyRow label="Subtotal">{formatBdt(totals.subtotal)}</MoneyRow>
          <MoneyRow label="Discount">
            <DiscountCell orderDiscount={totals.orderDiscount} markdown={totals.markdownDiscount} />
          </MoneyRow>
          <MoneyRow label="Delivery">{formatBdt(totals.deliveryCharge)}</MoneyRow>
          <MoneyRow label="Total" strong>
            {formatBdt(totals.total)}
          </MoneyRow>
        </dl>
      </section>
    </>
  );
}
