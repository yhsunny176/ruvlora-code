'use client';

import * as React from 'react';
import { CircleCheck, Clock, PackageX, ShoppingBag, type LucideIcon } from 'lucide-react';
import type { AdminOrderStatusCounts, OrderStatus } from '@ruvlora/shared';
import { cn } from '@/lib/utils';

interface CardConfig {
  label: string;
  icon: LucideIcon;
  tone: string;
  /** Status filter the card applies; empty = all orders. */
  statuses: readonly OrderStatus[];
  value: (counts: AdminOrderStatusCounts) => number;
}

const CARDS: CardConfig[] = [
  {
    label: 'Total Orders',
    icon: ShoppingBag,
    tone: 'text-status-info-ink',
    statuses: [],
    value: (c) => c.all,
  },
  {
    label: 'Pending',
    icon: Clock,
    tone: 'text-status-warning-ink',
    statuses: ['pending'],
    value: (c) => c.pending,
  },
  {
    label: 'Delivered',
    icon: CircleCheck,
    tone: 'text-status-success-ink',
    statuses: ['delivered'],
    value: (c) => c.delivered,
  },
  {
    label: 'Cancelled & Returned',
    icon: PackageX,
    tone: 'text-status-danger-ink',
    statuses: ['cancelled', 'returned'],
    value: (c) => c.cancelled + c.returned,
  },
];

const sameStatuses = (a: readonly OrderStatus[], b: readonly OrderStatus[]): boolean =>
  a.length === b.length && a.every((s) => b.includes(s));

export interface OrderStatsCardsProps {
  counts: AdminOrderStatusCounts | undefined;
  isLoading: boolean;
  activeStatuses: readonly OrderStatus[];
  onSelect: (statuses: readonly OrderStatus[]) => void;
}

/** Order counters for the current search/date filters. Each card doubles as a status filter. */
export function OrderStatsCards({
  counts,
  isLoading,
  activeStatuses,
  onSelect,
}: OrderStatsCardsProps): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {CARDS.map((card) => {
        const Icon = card.icon;
        const isActive = sameStatuses(card.statuses, activeStatuses);
        return (
          <button
            key={card.label}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(card.statuses)}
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
