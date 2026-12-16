'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Heart, Package, RefreshCw, Users } from 'lucide-react';
import type { AdminWishlistItem } from '@ruvlora/shared';
import { StockLevelChip } from '@/components/inventory/inventory-table';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { listWishlistCustomers } from '@/lib/admin-wishlist-client';
import { formatDashDate } from '@/lib/dashboard';

export interface WishlistReportTableProps {
  items: AdminWishlistItem[];
  onShowCustomers: (item: AdminWishlistItem) => void;
}

function Thumb({ item, size }: { item: AdminWishlistItem; size: string }): React.JSX.Element {
  return (
    <div
      className={`bg-linen border-ledger flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-md border`}
    >
      {item.imageUrl ? (
        <img src={item.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <Package className="text-muted h-4 w-4" aria-hidden="true" />
      )}
    </div>
  );
}

const savesLabel = (n: number) => `${n} ${n === 1 ? 'shopper' : 'shoppers'}`;

/** One row per product, most saved first. */
export function WishlistReportTable({
  items,
  onShowCustomers,
}: WishlistReportTableProps): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-ledger text-espresso border-b text-sm font-semibold whitespace-nowrap">
            <th scope="col" className="py-3.5 pr-3 pl-4">
              Product Name
            </th>
            <th scope="col" className="px-3 py-3.5">
              Brand
            </th>
            <th scope="col" className="px-3 py-3.5 text-right">
              Saved By
            </th>
            <th scope="col" className="px-3 py-3.5">
              Stock
            </th>
            <th scope="col" className="px-3 py-3.5">
              Last Saved
            </th>
            <th scope="col" className="py-3.5 pr-4 pl-3">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-ledger divide-y">
          {items.map((item) => (
            <tr key={item.productId} className="hover:bg-linen/60 transition-colors duration-150">
              <td className="py-3 pr-3 pl-4">
                <div className="flex items-center gap-3">
                  <Thumb item={item} size="h-11 w-11" />
                  <div className="min-w-0">
                    <Link
                      href={`/products/${item.productId}/information`}
                      title={item.productName}
                      className="text-espresso hover:text-amber block max-w-56 truncate font-medium underline underline-offset-2"
                    >
                      {item.productName}
                    </Link>
                    {!item.isActive ? (
                      <span className="text-muted text-xs">Not on the store</span>
                    ) : null}
                  </div>
                </div>
              </td>
              <td className="text-espresso px-3 py-3 whitespace-nowrap">{item.brandName ?? '—'}</td>
              <td className="text-espresso px-3 py-3 text-right font-semibold tabular-nums">
                {item.saves}
              </td>
              <td className="px-3 py-3">
                <StockLevelChip level={item.level} />
                <span className="text-muted mt-0.5 block text-xs tabular-nums">
                  {item.totalStock} {item.totalStock === 1 ? 'unit' : 'units'}
                </span>
              </td>
              <td className="text-walnut px-3 py-3 whitespace-nowrap tabular-nums">
                {formatDashDate(item.lastSavedAt)}
              </td>
              <td className="py-3 pr-4 pl-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onShowCustomers(item)}
                  aria-label={`Customers who saved ${item.productName}`}
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Customers
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Below md: one card per product instead of the wide table. */
export function WishlistReportCardList({
  items,
  onShowCustomers,
}: WishlistReportTableProps): React.JSX.Element {
  return (
    <ul className="divide-ledger divide-y">
      {items.map((item) => (
        <li key={item.productId} className="flex gap-3 p-4">
          <Thumb item={item} size="h-12 w-12" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Link
              href={`/products/${item.productId}/information`}
              className="text-espresso block truncate text-sm font-medium underline underline-offset-2"
            >
              {item.productName}
            </Link>
            <p className="text-walnut truncate text-xs">
              {item.brandName ?? '—'} · saved by {savesLabel(item.saves)}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <StockLevelChip level={item.level} />
              <span className="text-muted text-xs tabular-nums">
                {item.totalStock} {item.totalStock === 1 ? 'unit' : 'units'}
              </span>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 self-start"
            onClick={() => onShowCustomers(item)}
            aria-label={`Customers who saved ${item.productName}`}
          >
            Customers
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** Drill-down: who saved this product. Phone and email only with `customers.view`. */
export function WishlistCustomersDialog({
  item,
  onClose,
}: {
  item: AdminWishlistItem;
  onClose: () => void;
}): React.JSX.Element {
  const query = useQuery({
    queryKey: ['admin', 'wishlists', 'customers', item.productId],
    queryFn: () => listWishlistCustomers(item.productId),
  });
  const data = query.data;

  return (
    <Modal
      title={`Saved by ${savesLabel(item.saves)}`}
      description={item.productName}
      onClose={onClose}
      className="sm:max-w-xl"
    >
      {query.isLoading ? (
        <div className="space-y-2" role="status" aria-busy="true" aria-label="Loading customers">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
          ))}
        </div>
      ) : query.isError || !data ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <AlertCircle className="text-status-danger-ink h-7 w-7" aria-hidden="true" />
          <p className="text-espresso text-sm">
            {query.error instanceof Error ? query.error.message : 'Could not load customers.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : data.customers.length === 0 ? (
        <p className="text-walnut py-6 text-center text-sm">Nobody has this saved any more.</p>
      ) : (
        <div className="space-y-3">
          {data.contactsHidden ? (
            <p className="bg-linen text-walnut rounded-md px-3 py-2 text-xs">
              Phone numbers and emails are hidden. Ask the owner for “View customers” access.
            </p>
          ) : null}
          <ul className="divide-ledger border-ledger divide-y rounded-md border">
            {data.customers.map((c, i) => (
              <li key={i} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
                <div className="min-w-0">
                  {c.customerId ? (
                    <Link
                      href={`/customers/${c.customerId}`}
                      className="text-espresso font-medium underline underline-offset-2"
                    >
                      {c.name}
                    </Link>
                  ) : (
                    <span className="text-espresso font-medium">{c.name}</span>
                  )}
                  {!data.contactsHidden ? (
                    <p className="text-walnut truncate text-xs tabular-nums">
                      {c.phone ?? 'No phone'} · {c.email ?? '—'}
                    </p>
                  ) : null}
                </div>
                <span className="text-muted inline-flex shrink-0 items-center gap-1 text-xs tabular-nums">
                  <Heart className="h-3 w-3" aria-hidden="true" />
                  {formatDashDate(c.savedAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
