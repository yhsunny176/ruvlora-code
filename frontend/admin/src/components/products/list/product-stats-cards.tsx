'use client';

import * as React from 'react';
import { Package, PackageCheck, PackageMinus, PackageX, type LucideIcon } from 'lucide-react';
import type { AdminStockState } from '@ruvlora/shared';
import type { AdminProductStats } from '@/lib/admin-products-client';
import { cn } from '@/lib/utils';

interface StatCardConfig {
  key: AdminStockState | null;
  label: string;
  icon: LucideIcon;
  tone: string;
  value: (stats: AdminProductStats) => number;
}

const CARDS: StatCardConfig[] = [
  {
    key: null,
    label: 'Total Products',
    icon: Package,
    tone: 'text-status-info-ink',
    value: (s) => s.total,
  },
  {
    key: 'in_stock',
    label: 'In Stock',
    icon: PackageCheck,
    tone: 'text-status-success-ink',
    value: (s) => s.inStock,
  },
  {
    key: 'low_stock',
    label: 'Low Stock',
    icon: PackageMinus,
    tone: 'text-status-warning-ink',
    value: (s) => s.lowStock,
  },
  {
    key: 'out_of_stock',
    label: 'Out Of Stock',
    icon: PackageX,
    tone: 'text-status-danger-ink',
    value: (s) => s.outOfStock,
  },
];

export interface ProductStatsCardsProps {
  stats: AdminProductStats | undefined;
  isLoading: boolean;
  activeStockState: AdminStockState | undefined;
  onSelectStockState: (next: AdminStockState | undefined) => void;
}

/** Catalog counters. Each card doubles as a stock filter; "Total" clears it. */
export function ProductStatsCards({
  stats,
  isLoading,
  activeStockState,
  onSelectStockState,
}: ProductStatsCardsProps): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {CARDS.map((card) => {
        const Icon = card.icon;
        const isActive = card.key === null ? !activeStockState : activeStockState === card.key;
        return (
          <button
            key={card.label}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectStockState(card.key ?? undefined)}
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
              {card.label}
            </span>
            <span className="bg-linen flex min-h-16 flex-wrap items-end justify-between gap-2 rounded-md px-3 pt-5 pb-2.5">
              {isLoading || !stats ? (
                <span className="bg-ledger block h-7 w-12 animate-pulse rounded-sm" />
              ) : (
                <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                  {card.value(stats)}
                </span>
              )}
              {card.key === null && stats && stats.addedThisMonth > 0 ? (
                <span className="bg-paper text-amber-deep border-ledger rounded-sm border px-1.5 py-0.5 text-xs font-medium">
                  {stats.addedThisMonth} added this month
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
