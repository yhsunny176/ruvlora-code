import * as React from 'react';
import { Banknote, ClipboardCheck, ReceiptText, Undo2, type LucideIcon } from 'lucide-react';
import type { SalesReportMetrics } from '@ruvlora/shared';
import { formatRate } from '@/lib/admin-reports-client';
import { cn, formatBdt } from '@/lib/utils';

interface KpiCard {
  label: string;
  icon: LucideIcon;
  tone: string;
  value: (m: SalesReportMetrics) => string;
  caption: (m: SalesReportMetrics) => string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const CARDS: KpiCard[] = [
  {
    label: 'Revenue',
    icon: Banknote,
    tone: 'text-status-success-ink',
    value: (m) => formatBdt(m.revenue),
    caption: (m) =>
      `${plural(m.deliveredOrders, 'delivered order')} · ${formatBdt(m.discount)} off`,
  },
  {
    label: 'Booked',
    icon: ClipboardCheck,
    tone: 'text-status-info-ink',
    value: (m) => formatBdt(m.bookedRevenue),
    caption: (m) => `${plural(m.bookedOrders, 'order')} confirmed or shipped`,
  },
  {
    label: 'Average order',
    icon: ReceiptText,
    tone: 'text-status-warning-ink',
    value: (m) => (m.averageOrderValue === null ? '—' : formatBdt(m.averageOrderValue)),
    caption: (m) => `${plural(m.units, 'unit')} delivered`,
  },
  {
    label: 'RTO rate',
    icon: Undo2,
    tone: 'text-status-danger-ink',
    value: (m) => formatRate(m.rtoRate),
    caption: (m) =>
      `${m.returnedOrders} of ${m.deliveredOrders + m.returnedOrders} delivered or returned`,
  },
];

/** Headline figures for the whole range (same card style as All Products). */
export function SalesReportKpis({
  totals,
}: {
  totals: SalesReportMetrics | undefined;
}): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {CARDS.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.label} className="bg-paper border-strong rounded-lg border p-1.5">
            <p
              className={cn(
                'flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium',
                card.tone,
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {card.label}
            </p>
            <div className="bg-linen flex min-h-20 flex-col justify-end gap-1 rounded-md px-3 pt-4 pb-2.5">
              {totals ? (
                <>
                  <span className="text-espresso text-xl leading-none font-semibold tabular-nums sm:text-2xl">
                    {card.value(totals)}
                  </span>
                  <span className="text-walnut text-xs">{card.caption(totals)}</span>
                </>
              ) : (
                <span className="bg-ledger block h-7 w-24 animate-pulse rounded-sm" />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
