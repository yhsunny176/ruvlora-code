'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronRight, PackageOpen } from 'lucide-react';
import type { CustomerOrderSummary } from '@ruvlora/shared';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton';
import { formatOrderDate } from '@/components/checkout/order-confirmation-view';
import { AuthApiError, fetchMyOrders } from '@/lib/auth-client';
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
          <Skeleton key={i} className="border-hairline h-[88px] w-full rounded-[6px] border" />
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
    <ul role="list" className="space-y-3">
      {state.orders.map((order) => (
        <li key={order.orderNumber}>
          <Link
            href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
            className="border-hairline bg-surface-elevated ease-editorial hover:border-brand focus-visible:outline-focus flex items-center gap-4 rounded-[6px] border p-4 transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:px-6"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="text-brand text-sm font-semibold tabular-nums">
                  #{order.orderNumber}
                </span>
                <OrderStatusBadge status={order.status} />
              </div>
              <p className="text-secondary mt-1.5 text-xs tabular-nums">
                {formatOrderDate(order.createdAt)} · {order.itemCount}{' '}
                {order.itemCount === 1 ? 'item' : 'items'}
              </p>
            </div>
            <span className="text-brand text-sm font-semibold whitespace-nowrap tabular-nums">
              {formatBdt(order.totalAmount)}
            </span>
            <ChevronRight className="text-secondary h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
