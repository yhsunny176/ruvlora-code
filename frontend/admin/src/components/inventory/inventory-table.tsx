'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  History,
  Package,
  PackageCheck,
  PackageMinus,
  PackageX,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import type { AdminInventoryItem, AdminInventoryList, StockLevel } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const STOCK_LEVEL_LABELS: Record<StockLevel, string> = {
  in: 'In Stock',
  low: 'Low Stock',
  out: 'Out Of Stock',
};

/** Same chips as the All Products table. */
export const STOCK_LEVEL_TONES: Record<StockLevel, { chip: string; dot: string }> = {
  in: { chip: 'bg-status-success-bg text-status-success-ink', dot: 'bg-status-success-ink' },
  low: { chip: 'bg-status-warning-bg text-status-warning-ink', dot: 'bg-btn-yellow' },
  out: { chip: 'bg-status-danger-bg text-status-danger-ink', dot: 'bg-btn-red' },
};

export function StockLevelChip({ level }: { level: StockLevel }): React.JSX.Element {
  const tone = STOCK_LEVEL_TONES[level];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        tone.chip,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} aria-hidden="true" />
      {STOCK_LEVEL_LABELS[level]}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Stat cards (All Products style; each card is a stock filter)
// ---------------------------------------------------------------------------

export type InventoryCardKey = 'all' | StockLevel;

interface CardConfig {
  key: InventoryCardKey;
  label: string;
  icon: LucideIcon;
  tone: string;
  value: (counts: AdminInventoryList['counts']) => number;
}

const CARDS: CardConfig[] = [
  {
    key: 'all',
    label: 'Total Variants',
    icon: Package,
    tone: 'text-status-info-ink',
    value: (c) => c.all,
  },
  {
    key: 'in',
    label: 'In Stock',
    icon: PackageCheck,
    tone: 'text-status-success-ink',
    value: (c) => Math.max(0, c.all - c.low - c.out),
  },
  {
    key: 'low',
    label: 'Low Stock',
    icon: PackageMinus,
    tone: 'text-status-warning-ink',
    value: (c) => c.low,
  },
  {
    key: 'out',
    label: 'Out Of Stock',
    icon: PackageX,
    tone: 'text-status-danger-ink',
    value: (c) => c.out,
  },
];

export interface InventoryStatsCardsProps {
  counts: AdminInventoryList['counts'] | undefined;
  isLoading: boolean;
  active: InventoryCardKey | null;
  onSelect: (key: InventoryCardKey) => void;
  /** Card titles for other stock lists (e.g. the wishlist report counts products, not sizes). */
  labels?: Partial<Record<InventoryCardKey, string>>;
}

export function InventoryStatsCards({
  counts,
  isLoading,
  active,
  onSelect,
  labels,
}: InventoryStatsCardsProps): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {CARDS.map((card) => {
        const Icon = card.icon;
        const isActive = active === card.key;
        return (
          <button
            key={card.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(card.key)}
            className={cn(
              'bg-paper focus-visible:ring-focus-ring cursor-pointer rounded-lg border p-1.5 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
              isActive ? 'border-espresso' : 'border-strong hover:border-walnut',
            )}
          >
            <span
              className={cn(
                'flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium',
                card.tone,
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {labels?.[card.key] ?? card.label}
            </span>
            <span className="bg-linen flex min-h-16 items-end rounded-md px-3 pt-5 pb-2.5">
              {isLoading || !counts ? (
                <span className="bg-ledger block h-7 w-12 animate-pulse rounded-sm" />
              ) : (
                <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                  {card.value(counts)}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Table
// ---------------------------------------------------------------------------

export interface InventoryTableProps {
  items: AdminInventoryItem[];
  /** Owner/manager: show the Adjust button. */
  canAdjust: boolean;
  onAdjust: (item: AdminInventoryItem) => void;
}

/** One row per variant (size), lowest stock first. */
export function InventoryTable({
  items,
  canAdjust,
  onAdjust,
}: InventoryTableProps): React.JSX.Element {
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
            <th scope="col" className="px-3 py-3.5">
              SKU
            </th>
            <th scope="col" className="px-3 py-3.5">
              Size
            </th>
            <th scope="col" className="px-3 py-3.5">
              Stock
            </th>
            <th scope="col" className="px-3 py-3.5 text-right">
              Low At
            </th>
            <th scope="col" className="py-3.5 pr-4 pl-3">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-ledger divide-y">
          {items.map((item) => (
            <tr key={item.variantId} className="hover:bg-linen/60 transition-colors duration-150">
              <td className="py-3 pr-3 pl-4">
                <div className="flex items-center gap-3">
                  <div className="bg-linen border-ledger flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <Package className="text-muted h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <Link
                      href={`/products/${item.productId}/variants`}
                      title={item.productName}
                      className="text-espresso hover:text-amber block max-w-48 truncate font-medium underline underline-offset-2"
                    >
                      {item.productName}
                    </Link>
                    {!item.isActive ? (
                      <span className="text-muted text-xs">Size hidden from the store</span>
                    ) : null}
                  </div>
                </div>
              </td>
              <td className="text-espresso px-3 py-3 whitespace-nowrap">{item.brandName ?? '—'}</td>
              <td className="px-3 py-3">
                <span title={item.sku} className="text-espresso block max-w-36 truncate">
                  {item.sku}
                </span>
              </td>
              <td className="text-espresso px-3 py-3 whitespace-nowrap tabular-nums">
                {item.volumeMl} ml
              </td>
              <td className="px-3 py-3">
                <StockLevelChip level={item.level} />
                <span className="text-muted mt-0.5 block text-xs tabular-nums">
                  {item.stockQuantity} {item.stockQuantity === 1 ? 'unit' : 'units'}
                </span>
              </td>
              <td className="text-walnut px-3 py-3 text-right tabular-nums">
                {item.lowStockThreshold}
              </td>
              <td className="py-3 pr-4 pl-3">
                <div className="flex items-center gap-1.5">
                  {canAdjust ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onAdjust(item)}
                      aria-label={`Adjust stock of ${item.productName} ${item.volumeMl} ml`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      Adjust
                    </Button>
                  ) : null}
                  <Link
                    href={`/inventory/logs?variantId=${encodeURIComponent(item.variantId)}`}
                    className="text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
                    aria-label={`Stock history of ${item.sku}`}
                    title="Stock history"
                  >
                    <History className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Below md: one card per variant instead of the wide table. */
export function InventoryCardList({
  items,
  canAdjust,
  onAdjust,
}: InventoryTableProps): React.JSX.Element {
  return (
    <ul className="divide-ledger divide-y">
      {items.map((item) => (
        <li key={item.variantId} className="flex gap-3 p-4">
          <div className="bg-linen border-ledger flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <Package className="text-muted h-4 w-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Link
              href={`/products/${item.productId}/variants`}
              className="text-espresso block truncate text-sm font-medium underline underline-offset-2"
            >
              {item.productName}
            </Link>
            <p className="text-walnut truncate text-xs">
              {item.volumeMl} ml · {item.sku}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <StockLevelChip level={item.level} />
              <span className="text-muted text-xs tabular-nums">
                {item.stockQuantity} {item.stockQuantity === 1 ? 'unit' : 'units'} · low at{' '}
                {item.lowStockThreshold}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {canAdjust ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onAdjust(item)}
                aria-label={`Adjust stock of ${item.productName} ${item.volumeMl} ml`}
              >
                Adjust
              </Button>
            ) : null}
            <Link
              href={`/inventory/logs?variantId=${encodeURIComponent(item.variantId)}`}
              className="text-walnut hover:text-espresso inline-flex h-8 items-center gap-1 text-xs underline-offset-2 hover:underline"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              History
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
