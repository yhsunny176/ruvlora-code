'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowUpRight,
  ClipboardList,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import {
  inventoryChangeLabel,
  type AdminInventoryLogItem,
  type AdminInventoryLogList,
} from '@ruvlora/shared';
import { formatOrderDateTime } from '@/lib/order-list-format';
import { cn } from '@/lib/utils';

// ---------------------------------------------------------------------------
// Totals (All Products-style stat cards, display only)
// ---------------------------------------------------------------------------

interface TotalCard {
  label: string;
  icon: LucideIcon;
  tone: string;
  value: (t: AdminInventoryLogList['totals']) => string;
}

const TOTAL_CARDS: TotalCard[] = [
  {
    label: 'Entries',
    icon: ClipboardList,
    tone: 'text-status-info-ink',
    value: (t) => String(t.entries),
  },
  {
    label: 'Units In',
    icon: ArrowUpRight,
    tone: 'text-status-success-ink',
    value: (t) => `+${t.unitsIn}`,
  },
  {
    label: 'Units Out',
    icon: ArrowDownRight,
    tone: 'text-status-danger-ink',
    value: (t) => (t.unitsOut > 0 ? `−${t.unitsOut}` : '0'),
  },
  {
    label: 'Manual Changes',
    icon: UserRound,
    tone: 'text-status-warning-ink',
    value: (t) => String(t.manual),
  },
];

export function InventoryLogTotals({
  totals,
  isLoading,
}: {
  totals: AdminInventoryLogList['totals'] | undefined;
  isLoading: boolean;
}): React.JSX.Element {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {TOTAL_CARDS.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.label} className="bg-paper border-strong rounded-lg border p-1.5">
            <dt
              className={cn(
                'flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium',
                card.tone,
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {card.label}
            </dt>
            <dd className="bg-linen flex min-h-16 items-end rounded-md px-3 pt-5 pb-2.5">
              {isLoading || !totals ? (
                <span className="bg-ledger block h-7 w-12 animate-pulse rounded-sm" />
              ) : (
                <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                  {card.value(totals)}
                </span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

// ---------------------------------------------------------------------------
// Row pieces
// ---------------------------------------------------------------------------

function ChangeAmount({ value }: { value: number }): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-block rounded-sm px-1.5 py-0.5 text-sm font-semibold tabular-nums',
        value > 0
          ? 'bg-status-success-bg text-status-success-ink'
          : 'bg-status-danger-bg text-status-danger-ink',
      )}
    >
      {value > 0 ? `+${value}` : `−${Math.abs(value)}`}
    </span>
  );
}

/** Link to the order, or the admin who made a manual change. */
export function LogReference({ item }: { item: AdminInventoryLogItem }): React.JSX.Element {
  const ref = item.reference;
  if (!ref) return <span className="text-muted">—</span>;
  if (ref.kind === 'order') {
    return ref.orderNumber ? (
      <Link
        href={`/orders/${ref.id}`}
        className="text-espresso hover:text-amber font-medium whitespace-nowrap underline underline-offset-2"
      >
        {ref.orderNumber}
      </Link>
    ) : (
      <span className="text-muted whitespace-nowrap" title={ref.id}>
        Deleted order
      </span>
    );
  }
  return (
    <span className="text-espresso inline-flex items-center gap-1.5 whitespace-nowrap">
      <UserRound className="text-muted h-3.5 w-3.5" aria-hidden="true" />
      {ref.name ?? 'Former admin'}
    </span>
  );
}

function variantLabel(item: AdminInventoryLogItem): string {
  return [item.volumeMl ? `${item.volumeMl} ml` : null, item.sku].filter(Boolean).join(' · ');
}

// ---------------------------------------------------------------------------
// Table (md+) and cards (below md)
// ---------------------------------------------------------------------------

export function InventoryLogTable({
  items,
}: {
  items: AdminInventoryLogItem[];
}): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-ledger text-espresso border-b text-sm font-semibold whitespace-nowrap">
            <th scope="col" className="py-3.5 pr-3 pl-4">
              Time
            </th>
            <th scope="col" className="px-3 py-3.5">
              Product
            </th>
            <th scope="col" className="px-3 py-3.5">
              Change Type
            </th>
            <th scope="col" className="px-3 py-3.5 text-right">
              Change
            </th>
            <th scope="col" className="px-3 py-3.5">
              Stock
            </th>
            <th scope="col" className="px-3 py-3.5">
              Reference
            </th>
            <th scope="col" className="py-3.5 pr-4 pl-3">
              Note
            </th>
          </tr>
        </thead>
        <tbody className="divide-ledger divide-y">
          {items.map((item) => (
            <tr
              key={item.id}
              className="hover:bg-linen/60 align-top transition-colors duration-150"
            >
              <td className="text-espresso py-3 pr-3 pl-4 whitespace-nowrap tabular-nums">
                <time dateTime={item.createdAt}>{formatOrderDateTime(item.createdAt)}</time>
              </td>
              <td className="px-3 py-3">
                {item.productId ? (
                  <Link
                    href={`/products/${item.productId}/variants`}
                    title={item.productName ?? undefined}
                    className="text-espresso hover:text-amber block max-w-56 truncate font-medium underline underline-offset-2"
                  >
                    {item.productName}
                  </Link>
                ) : (
                  <span className="text-muted">Removed product</span>
                )}
                <span className="text-muted block text-xs">{variantLabel(item)}</span>
              </td>
              <td className="text-espresso px-3 py-3 whitespace-nowrap">
                {inventoryChangeLabel(item.changeType)}
              </td>
              <td className="px-3 py-3 text-right">
                <ChangeAmount value={item.quantityChange} />
              </td>
              <td className="text-walnut px-3 py-3 whitespace-nowrap tabular-nums">
                {item.previousStock} →{' '}
                <span className="text-espresso font-semibold">{item.newStock}</span>
              </td>
              <td className="px-3 py-3">
                <LogReference item={item} />
              </td>
              <td className="text-walnut py-3 pr-4 pl-3">
                <span className="line-clamp-2 max-w-72" title={item.note ?? undefined}>
                  {item.note ?? '—'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function InventoryLogCards({
  items,
}: {
  items: AdminInventoryLogItem[];
}): React.JSX.Element {
  return (
    <ul className="divide-ledger divide-y">
      {items.map((item) => (
        <li key={item.id} className="space-y-1.5 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-espresso truncate text-sm font-medium">
                {item.productName ?? 'Removed product'}
              </p>
              <p className="text-muted truncate text-xs">{variantLabel(item)}</p>
            </div>
            <ChangeAmount value={item.quantityChange} />
          </div>
          <p className="text-walnut text-xs">
            {inventoryChangeLabel(item.changeType)} · stock {item.previousStock} →{' '}
            <span className="text-espresso font-semibold">{item.newStock}</span>
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <LogReference item={item} />
            <time dateTime={item.createdAt} className="text-muted tabular-nums">
              {formatOrderDateTime(item.createdAt)}
            </time>
          </div>
          {item.note ? <p className="text-walnut text-xs">{item.note}</p> : null}
        </li>
      ))}
    </ul>
  );
}
