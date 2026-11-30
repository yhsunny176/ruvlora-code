'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ManualOrderForm } from '@/components/orders/manual/manual-order-form';
import { adminOrderKeys, getAdminOrder, getOrderVariantsByIds } from '@/lib/admin-orders-client';
import { draftFromOrder } from '@/lib/order-edit';
import { ApiError } from '@/lib/query-client';

export default function EditOrderPage(): React.JSX.Element {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';

  const orderQuery = useQuery({
    queryKey: adminOrderKeys.detail(id),
    queryFn: () => getAdminOrder(id),
    enabled: Boolean(id),
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
  });
  const order = orderQuery.data;
  const variantIds = order?.items.map((item) => item.variantId) ?? [];
  // Current stock for the order's products (the form allows stock + what the order holds).
  const variantsQuery = useQuery({
    queryKey: ['admin-orders', 'edit-variants', id, variantIds.join(',')],
    queryFn: () => getOrderVariantsByIds(variantIds),
    enabled: variantIds.length > 0,
    staleTime: 0,
  });

  const loading = orderQuery.isLoading || (variantIds.length > 0 && variantsQuery.isLoading);
  const error = orderQuery.error ?? variantsQuery.error;

  if (loading) {
    return (
      <div
        className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-6 sm:px-8 sm:py-7"
        role="status"
        aria-label="Loading order"
      >
        <div className="bg-linen h-10 w-80 animate-pulse rounded-md" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="bg-linen h-96 animate-pulse rounded-lg" />
          <div className="bg-linen h-72 animate-pulse rounded-lg" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 sm:px-8 sm:py-7">
        <Link
          href="/orders"
          className="text-walnut hover:text-espresso inline-flex items-center gap-1.5 text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All orders
        </Link>
        <div className="border-strong bg-paper flex flex-col items-center gap-3 rounded-lg border p-10 text-center">
          <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
          <p className="text-espresso text-sm font-semibold">
            {error instanceof ApiError && error.status === 404
              ? 'Order not found'
              : 'Couldn’t load this order'}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void orderQuery.refetch();
              void variantsQuery.refetch();
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (order.deletedAt) {
    return (
      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 sm:px-8 sm:py-7">
        <p className="bg-status-danger-bg text-status-danger-ink rounded-lg p-4 text-sm">
          {order.orderNumber} is in the trash. Restore it from{' '}
          <Link href={`/orders/${order.id}`} className="font-medium underline">
            the order page
          </Link>{' '}
          before editing.
        </p>
      </div>
    );
  }

  return (
    <ManualOrderForm
      // Re-mount when the order changes so the form starts from the saved values.
      key={`${order.id}:${order.updatedAt}`}
      editing={{ order, initial: draftFromOrder(order, variantsQuery.data ?? []) }}
    />
  );
}
