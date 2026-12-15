'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';
import { toast } from 'sonner';
import type { CustomerOrderDetail, CustomerOrderItem } from '@ruvlora/shared';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton';
import { formatOrderDate } from '@/components/checkout/order-confirmation-view';
import { OrderProgress } from '@/components/checkout/order-tracking-panel';
import { AuthApiError, cancelMyOrder, fetchMyOrder } from '@/lib/auth-client';
import { isFinalOrderStatus, usePollWhileVisible } from '@/hooks/use-poll-while-visible';
import { SignInPrompt } from './my-orders-list';
import { OrderItemThumb } from './order-item-thumb';
import { OrderStatusBadge, formatBdt } from './order-status-badge';

const REASON_MAX = 300;

type State =
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'not-found' }
  | { kind: 'error' }
  | { kind: 'ready'; order: CustomerOrderDetail };

function BackLink(): React.JSX.Element {
  return (
    <Link
      href="/account/orders"
      className="text-secondary ease-editorial hover:text-brand mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium transition-colors duration-[250ms] motion-reduce:transition-none"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      All orders
    </Link>
  );
}

/** One product of the order; a gift shows a "Gift" pill, and "Free" instead of ৳0. */
export function MyOrderItemRow({ item }: { item: CustomerOrderItem }): React.JSX.Element {
  const free = item.isGift === true && item.unitPrice === 0;
  return (
    <li className="flex items-center gap-4 py-4">
      <OrderItemThumb image={item.image} alt={item.productName} className="h-[86px] w-[72px]" />
      <div className="min-w-0 flex-1">
        <p className="text-brand line-clamp-2 text-sm font-semibold">{item.productName}</p>
        <p className="text-secondary mt-0.5 flex flex-wrap items-center gap-2 text-xs">
          {item.variantLabel}
          {item.isGift ? (
            <span className="border-brand/30 text-brand rounded-full border px-2 py-0.5 text-[11px] font-medium">
              Gift
            </span>
          ) : null}
        </p>
        <p className="text-secondary mt-1 text-xs tabular-nums">
          {free
            ? `Qty ${item.quantity} · Free gift`
            : `Qty ${item.quantity} × ${formatBdt(item.unitPrice)}`}
        </p>
      </div>
      <span className="text-brand text-sm font-medium whitespace-nowrap tabular-nums">
        {free ? 'Free' : formatBdt(item.totalPrice)}
      </span>
    </li>
  );
}

export function MyOrderDetail({ orderNumber }: { orderNumber: string }): React.JSX.Element {
  const { user, isLoading } = useStorefrontAuth();
  const [state, setState] = React.useState<State>({ kind: 'loading' });
  const [confirming, setConfirming] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [cancelError, setCancelError] = React.useState<string | null>(null);

  const load = React.useCallback(
    (signal?: AbortSignal) =>
      fetchMyOrder(orderNumber, { signal })
        .then((order) => setState({ kind: 'ready', order }))
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          if (err instanceof AuthApiError && err.statusCode === 401) {
            setState({ kind: 'signed-out' });
          } else if (
            err instanceof AuthApiError &&
            (err.statusCode === 404 || err.statusCode === 400)
          ) {
            setState({ kind: 'not-found' });
          } else {
            setState({ kind: 'error' });
          }
        }),
    [orderNumber],
  );

  React.useEffect(() => {
    if (isLoading) return;
    if (!user) {
      setState({ kind: 'signed-out' });
      return;
    }
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [user, isLoading, load]);

  // Status changes made in the admin show up here within ~10 s, no refresh needed.
  usePollWhileVisible(
    async (signal) => {
      const order = await fetchMyOrder(orderNumber, { signal });
      setState({ kind: 'ready', order });
    },
    state.kind === 'ready' && !isFinalOrderStatus(state.order.status) && !submitting,
  );

  const handleCancel = async (): Promise<void> => {
    setSubmitting(true);
    setCancelError(null);
    try {
      await cancelMyOrder(orderNumber, reason);
      toast.success('Your order has been cancelled.');
      setConfirming(false);
      await load();
    } catch (err) {
      if (err instanceof AuthApiError && err.statusCode === 409) {
        // Staff confirmed it in the meantime: show the fresh status and the reason.
        setConfirming(false);
        await load();
      }
      setCancelError(
        err instanceof AuthApiError && err.statusCode !== 500
          ? err.message
          : 'We could not cancel this order right now. Please try again or call us.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (state.kind === 'loading') {
    return (
      <SkeletonRegion label="Loading your order" className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="border-hairline h-[240px] w-full rounded-[6px] border" />
      </SkeletonRegion>
    );
  }
  if (state.kind === 'signed-out') {
    return <SignInPrompt next={`/account/orders/${encodeURIComponent(orderNumber)}`} />;
  }
  if (state.kind === 'not-found' || state.kind === 'error') {
    return (
      <div>
        <BackLink />
        <p role="alert" className="text-secondary text-sm">
          {state.kind === 'not-found'
            ? 'We could not find this order in your account.'
            : 'We could not load this order. Please try again.'}
        </p>
      </div>
    );
  }

  const { order } = state;
  const address = [order.deliveryAddress, order.deliveryCity, order.deliveryDistrict]
    .filter(Boolean)
    .join(', ');

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink />
        {order.invoice ? (
          <Link
            href={`/account/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
            className="border-hairline text-brand ease-editorial hover:border-brand mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-[4px] border px-4 text-sm font-medium transition-colors duration-[250ms] motion-reduce:transition-none"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Invoice
          </Link>
        ) : null}
      </div>
      <section
        aria-labelledby="progress-heading"
        className="border-hairline bg-surface-elevated mb-6 rounded-[6px] border p-4 sm:p-6"
      >
        <h2 id="progress-heading" className="text-brand text-sm font-semibold">
          Delivery progress
        </h2>
        <OrderProgress status={order.status} />
      </section>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section
          aria-labelledby="order-items-heading"
          className="border-hairline bg-surface-elevated min-w-0 rounded-[6px] border p-4 sm:p-6"
        >
          <div className="border-hairline flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div>
              <h2
                id="order-items-heading"
                className="text-brand text-[20px] leading-[1.2] font-semibold tabular-nums"
              >
                #{order.orderNumber}
              </h2>
              <p className="text-secondary mt-1 text-xs tabular-nums">
                Placed {formatOrderDate(order.createdAt)} · Cash on Delivery
              </p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>

          <ul role="list" className="divide-hairline divide-y">
            {order.items.map((item, index) => (
              <MyOrderItemRow key={`${item.productName}-${index}`} item={item} />
            ))}
          </ul>

          <dl className="border-hairline space-y-2 border-t pt-4 text-sm tabular-nums">
            <div className="flex justify-between">
              <dt className="text-secondary">Subtotal</dt>
              <dd className="text-brand">{formatBdt(order.subtotalAmount)}</dd>
            </div>
            {order.discountAmount > 0 ? (
              <div className="flex justify-between">
                <dt className="text-secondary">Discount</dt>
                <dd className="text-brand">− {formatBdt(order.discountAmount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-secondary">Delivery</dt>
              <dd className="text-brand">{formatBdt(order.deliveryCharge)}</dd>
            </div>
            <div className="border-hairline flex justify-between border-t pt-2 font-semibold">
              <dt className="text-brand">Total to pay on delivery</dt>
              <dd className="text-brand">{formatBdt(order.totalAmount)}</dd>
            </div>
          </dl>
        </section>

        <div className="grid grid-cols-1 content-start gap-6 md:grid-cols-2 lg:grid-cols-1">
          <section
            aria-labelledby="delivery-heading"
            className="border-hairline bg-surface-elevated rounded-[6px] border p-4 sm:p-6"
          >
            <h2 id="delivery-heading" className="text-brand text-sm font-semibold">
              Delivery details
            </h2>
            <p className="text-brand mt-3 text-sm">{order.customerName}</p>
            <p className="text-secondary mt-0.5 text-sm tabular-nums">{order.customerPhone}</p>
            <p className="text-secondary mt-0.5 text-sm">{address}</p>
          </section>

          <section
            aria-labelledby="cancel-heading"
            className="border-hairline bg-surface-elevated rounded-[6px] border p-4 sm:p-6"
          >
            <h2 id="cancel-heading" className="text-brand text-sm font-semibold">
              Need to cancel?
            </h2>
            {order.canCancel ? (
              confirming ? (
                <div className="mt-3 space-y-3">
                  <p className="text-secondary text-sm">
                    Cancel order #{order.orderNumber}? This cannot be undone.
                  </p>
                  <label className="block space-y-1.5">
                    <span className="text-brand block text-sm font-medium">
                      Reason <span className="text-secondary font-normal">(optional)</span>
                    </span>
                    <textarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
                      maxLength={REASON_MAX}
                      rows={3}
                      className="border-input-border bg-surface-elevated text-brand focus-visible:outline-focus w-full rounded-[4px] border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-1"
                    />
                  </label>
                  {cancelError ? (
                    <p role="alert" className="text-badge-discount text-sm">
                      {cancelError}
                    </p>
                  ) : null}
                  <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleCancel()}
                      className="bg-badge-discount ease-editorial hover:bg-brand inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-[4px] px-4 text-sm font-medium text-white transition-colors duration-[250ms] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                    >
                      {submitting ? 'Cancelling…' : 'Yes, cancel order'}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirming(false)}
                      className="border-input-border bg-surface-elevated text-brand ease-editorial hover:border-brand inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-[4px] border px-4 text-sm font-medium transition-colors duration-[250ms] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                    >
                      Keep order
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-secondary mt-2 text-sm">
                    You can cancel free of charge until our team confirms your order by phone.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCancelError(null);
                      setConfirming(true);
                    }}
                    className="border-input-border bg-surface-elevated text-brand ease-editorial hover:border-brand mt-3 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] border px-4 text-sm font-medium transition-colors duration-[250ms] motion-reduce:transition-none"
                  >
                    Cancel order
                  </button>
                </>
              )
            ) : (
              <>
                {cancelError ? (
                  <p role="alert" className="text-badge-discount mt-2 text-sm">
                    {cancelError}
                  </p>
                ) : null}
                <p className="text-secondary mt-2 text-sm">
                  {order.status === 'cancelled'
                    ? 'This order has been cancelled.'
                    : 'This order can no longer be cancelled online. Please call or message us with your order number.'}
                </p>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
