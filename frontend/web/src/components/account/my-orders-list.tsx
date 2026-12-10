'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronRight, PackageOpen } from 'lucide-react';
import type { CustomerOrderSummary } from '@ruvlora/shared';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton';
import { formatOrderDate } from '@/components/checkout/order-confirmation-view';
import { AuthApiError, fetchMyOrders } from '@/lib/auth-client';
import { OrderItemThumb } from './order-item-thumb';
import { OrderStatusBadge, formatBdt } from './order-status-badge';

export function SignInPrompt({ next }: { next: string }): React.JSX.Element {
  return (
    <div className="border-hairline bg-surface-elevated flex flex-col justify-between gap-3 rounded-[6px] border p-4 sm:flex-row sm:items-center sm:px-6">
      <div className="min-w-0">
        <p className="text-brand text-sm font-medium">Sign in to see your orders</p>
        <p className="text-secondary mt-0.5 text-xs">
          Orders you place while signed in appear here.
        </p>
      </div>
      <Link
        href={`/login?next=${encodeURIComponent(next)}`}
        className="bg-brand ease-editorial hover:bg-primary inline-flex h-11 items-center justify-center rounded-[4px] px-4 text-sm font-medium text-white transition-colors duration-[250ms] motion-reduce:transition-none sm:shrink-0"
      >
        Sign in
      </Link>
    </div>
  );
}

type State =
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; orders: CustomerOrderSummary[] };

export function MyOrdersList(): React.JSX.Element {
  const { user, isLoading } = useStorefrontAuth();
  const [state, setState] = React.useState<State>({ kind: 'loading' });

  React.useEffect(() => {
    if (isLoading) return;
    if (!user) {
      setState({ kind: 'signed-out' });
      return;
    }
    const controller = new AbortController();
    fetchMyOrders({ signal: controller.signal })
      .then((orders) => setState({ kind: 'ready', orders }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState(
          err instanceof AuthApiError && err.statusCode === 401
            ? { kind: 'signed-out' }
            : { kind: 'error', message: 'We could not load your orders. Please try again.' },
        );
      });
    return () => controller.abort();
  }, [user, isLoading]);

  if (state.kind === 'loading') {
    return (
      <SkeletonRegion label="Loading your orders" className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="border-hairline h-[180px] w-full rounded-[6px] border" />
        ))}
      </SkeletonRegion>
    );
  }
  if (state.kind === 'signed-out') return <SignInPrompt next="/account/orders" />;
  if (state.kind === 'error') {
    return (
      <p role="alert" className="text-badge-discount text-sm">
        {state.message}
      </p>
    );
  }

  if (state.orders.length === 0) {
    return (
      <div className="border-hairline bg-surface-elevated flex flex-col items-center gap-3 rounded-[6px] border px-6 py-12 text-center">
        <PackageOpen className="text-secondary h-8 w-8" aria-hidden="true" />
        <p className="text-brand text-base font-semibold">No orders yet</p>
        <p className="text-secondary max-w-[360px] text-sm">
          Orders you place while signed in will appear here. For an order placed as a guest, call or
          message us with your order number.
        </p>
        <Link
          href="/shop"
          className="bg-brand ease-editorial hover:bg-primary mt-2 inline-flex h-11 items-center justify-center rounded-[4px] px-5 text-sm font-medium text-white transition-colors duration-[250ms] motion-reduce:transition-none"
        >
          Browse fragrances
        </Link>
      </div>
    );
  }

  return (
    <ul role="list" className="space-y-4">
      {state.orders.map((order) => (
        <li key={order.orderNumber}>
          <OrderCard order={order} />
        </li>
      ))}
    </ul>
  );
}

const STATUS_NOTES: Record<string, string> = {
  pending: 'We will call you to confirm this order.',
  confirmed: 'Confirmed. We are getting it ready.',
  processing: 'Being packed for delivery.',
  shipped: 'On its way to you. Pay in cash on delivery.',
  delivered: 'Delivered. Enjoy your fragrance.',
  returned: 'This order was returned.',
  cancelled: 'This order was cancelled.',
};

function OrderCard({ order }: { order: CustomerOrderSummary }): React.JSX.Element {
  const previews = order.previewItems ?? [];
  const [first] = previews;
  const href = `/account/orders/${encodeURIComponent(order.orderNumber)}`;
  const itemsLabel = `${order.itemCount} ${order.itemCount === 1 ? 'item' : 'items'}`;

  return (
    <article className="border-hairline bg-surface-elevated ease-editorial hover:border-brand focus-within:border-brand relative overflow-hidden rounded-[6px] border transition-colors duration-[250ms] motion-reduce:transition-none">
      <dl className="border-hairline bg-surface-subtle grid grid-cols-2 gap-x-4 gap-y-3 border-b px-4 py-3 text-xs sm:grid-cols-[auto_auto_1fr] sm:gap-x-10 sm:px-6">
        <div>
          <dt className="text-secondary">Order placed</dt>
          <dd className="text-brand mt-0.5 font-medium tabular-nums">
            {formatOrderDate(order.createdAt)}
          </dd>
        </div>
        <div>
          <dt className="text-secondary">Total</dt>
          <dd className="text-brand mt-0.5 font-semibold tabular-nums">
            {formatBdt(order.totalAmount)}
          </dd>
        </div>
        <div className="col-span-2 sm:col-span-1 sm:text-right">
          <dt className="text-secondary">Order number</dt>
          <dd className="text-brand mt-0.5 font-medium tabular-nums">#{order.orderNumber}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6 sm:py-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <OrderStatusBadge status={order.status} />
            <span className="text-secondary text-xs">{STATUS_NOTES[order.status]}</span>
          </div>
          <div className="mt-3 flex items-center gap-3 sm:gap-4">
            {previews.length > 0 ? (
              <div className="flex shrink-0 -space-x-5 sm:-space-x-6" aria-hidden="true">
                {previews.map((item, index) => (
                  <OrderItemThumb
                    key={`${item.productName}-${index}`}
                    image={item.image}
                    alt=""
                    className="ring-surface-elevated h-[68px] w-14 ring-2 sm:h-[86px] sm:w-[72px]"
                  />
                ))}
              </div>
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-brand line-clamp-2 text-sm leading-snug font-semibold sm:text-[15px]">
                {first ? first.productName : `Order #${order.orderNumber}`}
              </p>
              <p className="text-secondary mt-0.5 text-xs sm:text-sm">
                {first ? `${first.variantLabel} · ` : ''}
                {itemsLabel} in this order
              </p>
            </div>
          </div>
        </div>

        <Link
          href={href}
          aria-label={`View order #${order.orderNumber}`}
          className="border-input-border text-brand ease-editorial hover:border-brand focus-visible:outline-focus inline-flex h-11 shrink-0 items-center justify-center gap-1 rounded-[4px] border px-4 text-sm font-medium transition-colors duration-[250ms] after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
          View order
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
