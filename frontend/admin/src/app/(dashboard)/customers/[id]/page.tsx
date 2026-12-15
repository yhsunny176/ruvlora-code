'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  CircleCheck,
  Combine,
  Loader2,
  Pencil,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Undo2,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { AdminCustomerDetail } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { CustomerBlockBadge, CustomerOutcomes } from '@/components/customers/customers-table';
import { CustomerBlockDialog } from '@/components/customers/customer-block-dialog';
import {
  CustomerAddressesCard,
  CustomerPhonesCard,
} from '@/components/customers/customer-contact-cards';
import { CustomerEditDialog } from '@/components/customers/customer-edit-dialog';
import { CustomerMergeDialog } from '@/components/customers/customer-merge-dialog';
import {
  adminCustomerKeys,
  deleteAdminCustomer,
  getAdminCustomer,
} from '@/lib/admin-customers-client';
import { formatOrderDateTime } from '@/lib/order-list-format';
import { formatListDate } from '@/lib/product-list-format';
import { ApiError } from '@/lib/query-client';
import { useCan } from '@/lib/use-admin-session';
import { cn, formatBdt } from '@/lib/utils';

const CARDS: ReadonlyArray<{
  label: string;
  icon: LucideIcon;
  tone: string;
  value: (c: AdminCustomerDetail) => string;
}> = [
  {
    label: 'Orders',
    icon: ShoppingBag,
    tone: 'text-status-info-ink',
    value: (c) => String(c.orders.total),
  },
  {
    label: 'Delivered',
    icon: PackageCheck,
    tone: 'text-status-success-ink',
    value: (c) => String(c.orders.delivered),
  },
  {
    label: 'Cancelled / Returned',
    icon: Undo2,
    tone: 'text-status-danger-ink',
    value: (c) => `${c.orders.cancelled} / ${c.orders.returned}`,
  },
  {
    label: 'Total Spent',
    icon: Wallet,
    tone: 'text-status-warning-ink',
    value: (c) => formatBdt(c.totalSpent),
  },
];

function Field({ label, value }: { label: string; value: React.ReactNode }): React.JSX.Element {
  return (
    <div>
      <dt className="text-walnut text-xs">{label}</dt>
      <dd className="text-espresso mt-0.5 text-sm break-words">{value || '—'}</dd>
    </div>
  );
}

export default function CustomerDetailPage(): React.JSX.Element {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const router = useRouter();
  const queryClient = useQueryClient();
  const canEdit = useCan('customers.edit');
  const [dialog, setDialog] = React.useState<
    'block' | 'unblock' | 'delete' | 'edit' | 'merge' | null
  >(null);

  const customerQuery = useQuery({
    queryKey: adminCustomerKeys.detail(id),
    queryFn: () => getAdminCustomer(id),
    enabled: Boolean(id),
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
  });
  const customer = customerQuery.data;

  const deleteMutation = useMutation({
    mutationFn: () => deleteAdminCustomer(id),
    onSuccess: async () => {
      toast.success(`${customer?.name ?? 'Customer'} deleted.`);
      setDialog(null);
      router.push('/customers');
      await queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all });
    },
    onError: (error) =>
      toast.error(
        error instanceof Error && error.message ? error.message : 'Couldn’t delete the customer.',
      ),
  });

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <Link
        href="/customers"
        className="text-walnut hover:text-espresso inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All customers
      </Link>

      {customerQuery.isLoading ? (
        <div className="space-y-4" role="status" aria-busy="true" aria-label="Loading customer">
          <div className="bg-linen h-10 w-72 animate-pulse rounded-md" />
          <div className="bg-linen h-28 animate-pulse rounded-lg" />
          <div className="bg-linen h-80 animate-pulse rounded-lg" />
        </div>
      ) : customerQuery.isError || !customer ? (
        <div className="border-strong bg-paper flex flex-col items-center gap-3 rounded-lg border p-10 text-center">
          <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
          <p className="text-espresso text-sm font-semibold">
            {customerQuery.error instanceof ApiError && customerQuery.error.status === 404
              ? 'Customer not found'
              : 'Couldn’t load this customer'}
          </p>
          <p className="text-walnut text-xs">
            {customerQuery.error instanceof Error ? customerQuery.error.message : ''}
          </p>
          <Button variant="outline" size="sm" onClick={() => void customerQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-espresso text-2xl font-bold tracking-tight break-words">
                  {customer.name}
                </h1>
                <CustomerBlockBadge isBlocked={customer.isBlocked} />
              </div>
              <p className="text-walnut mt-1 text-sm tabular-nums">
                {customer.phone}
                {customer.phones.length > 1 ? ` (+${customer.phones.length - 1} more)` : ''} ·
                Customer since {formatListDate(customer.createdAt)}
              </p>
            </div>
            {canEdit ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="lg" onClick={() => setDialog('merge')}>
                  <Combine className="h-4 w-4" aria-hidden="true" />
                  Merge duplicate
                </Button>
                {customer.orders.total === 0 ? (
                  <Button
                    variant="outline"
                    size="lg"
                    className="text-status-danger-ink"
                    onClick={() => setDialog('delete')}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Delete
                  </Button>
                ) : null}
                {customer.isBlocked ? (
                  <Button variant="outline" size="lg" onClick={() => setDialog('unblock')}>
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Unblock
                  </Button>
                ) : (
                  <Button variant="danger" size="lg" onClick={() => setDialog('block')}>
                    <Ban className="h-4 w-4" aria-hidden="true" />
                    Block customer
                  </Button>
                )}
              </div>
            ) : null}
          </div>

          {customer.block ? (
            <div
              role="status"
              className="border-status-danger-ink/30 bg-status-danger-bg text-status-danger-ink rounded-lg border px-4 py-3 text-sm"
            >
              <span className="font-semibold">Blocked</span> on{' '}
              {formatListDate(customer.block.createdAt)}
              {customer.block.reason ? `: ${customer.block.reason}` : ''}
            </div>
          ) : null}

          {customer.selfCancels30d > 0 ? (
            <div
              role="status"
              className="border-status-warning-ink/30 bg-status-warning-bg text-status-warning-ink rounded-lg border px-4 py-3 text-sm"
            >
              <span className="font-semibold">
                Cancelled {customer.selfCancels30d}{' '}
                {customer.selfCancels30d === 1 ? 'order' : 'orders'} from their account
              </span>{' '}
              in the last 30 days.
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="bg-paper border-strong rounded-lg border p-1.5">
                  <span
                    className={cn(
                      'flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium',
                      card.tone,
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {card.label}
                  </span>
                  <span className="bg-linen flex min-h-16 items-end rounded-md px-3 pt-5 pb-2.5">
                    <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                      {card.value(customer)}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className="border-strong bg-paper overflow-hidden rounded-lg border lg:col-span-2">
              <div className="border-ledger flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5">
                <h2 className="text-espresso text-base font-semibold">Order history</h2>
                <CustomerOutcomes orders={customer.orders} />
              </div>
              {customer.recentOrders.length === 0 ? (
                <div className="flex flex-col items-center gap-2 p-10 text-center">
                  <CircleCheck className="text-muted h-8 w-8" aria-hidden="true" />
                  <p className="text-walnut text-sm">No orders yet.</p>
                </div>
              ) : (
                <ul className="divide-ledger divide-y">
                  {customer.recentOrders.map((order) => (
                    <li
                      key={order.id}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/orders/${order.id}`}
                          className="text-espresso focus-visible:ring-focus-ring rounded-sm text-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
                        >
                          {order.orderNumber}
                        </Link>
                        <span className="text-walnut block text-xs tabular-nums">
                          {formatOrderDateTime(order.createdAt)}
                        </span>
                        {order.cancelReason ? (
                          <span className="text-status-danger-ink mt-0.5 block text-xs">
                            {order.cancelReason}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-3">
                        <OrderStatusBadge status={order.status} />
                        <span className="text-espresso w-24 text-right text-sm tabular-nums">
                          {formatBdt(order.totalAmount)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <div className="space-y-5">
              <section className="border-strong bg-paper rounded-lg border p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-espresso text-base font-semibold">Profile</h2>
                  {canEdit ? (
                    <Button variant="outline" size="sm" onClick={() => setDialog('edit')}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                  ) : null}
                </div>
                <dl className="space-y-3">
                  <Field label="Name" value={customer.name} />
                  <Field label="Email" value={customer.email} />
                  <Field
                    label="Last order"
                    value={customer.lastOrderAt ? formatOrderDateTime(customer.lastOrderAt) : null}
                  />
                </dl>
              </section>
              <CustomerPhonesCard customer={customer} />
              <CustomerAddressesCard customer={customer} />
            </div>
          </div>

          {dialog === 'merge' ? (
            <CustomerMergeDialog customer={customer} onClose={() => setDialog(null)} />
          ) : null}

          {dialog === 'edit' ? (
            <CustomerEditDialog customer={customer} onClose={() => setDialog(null)} />
          ) : null}

          {dialog === 'delete' ? (
            <Modal
              title={`Delete ${customer.name}?`}
              onClose={() => setDialog(null)}
              locked={deleteMutation.isPending}
              className="sm:max-w-md"
              footer={
                <>
                  <Button
                    variant="outline"
                    onClick={() => setDialog(null)}
                    disabled={deleteMutation.isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate()}
                  >
                    {deleteMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : null}
                    Delete
                  </Button>
                </>
              }
            >
              <p className="text-walnut text-sm">
                {customer.name} ({customer.phone}) has no orders and will be removed from the
                customer list. {customer.isBlocked ? 'Their phone stays on the blocklist.' : ''}
              </p>
            </Modal>
          ) : null}

          {dialog === 'block' || dialog === 'unblock' ? (
            <CustomerBlockDialog
              customer={customer}
              action={dialog}
              onClose={() => setDialog(null)}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
