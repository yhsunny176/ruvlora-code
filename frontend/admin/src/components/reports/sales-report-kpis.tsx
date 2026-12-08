import * as React from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  ReceiptText,
  TicketPercent,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { SalesOrdersReport, SalesPeriodKind } from '@ruvlora/shared';
import { formatRate } from '@/lib/admin-reports-client';
import { summarizeSales, type Change, type SalesCardKey } from '@/lib/sales-summary';
import { cn, formatBdt } from '@/lib/utils';

const PREVIOUS: Record<SalesPeriodKind, string> = {
  day: 'yesterday',
  week: 'last week',
  month: 'last month',
  custom: 'previous period',
};

const CARD_META: Record<SalesCardKey, { label: string; icon: LucideIcon; tone: string }> = {
  orders: { label: 'Orders', icon: ReceiptText, tone: 'text-status-info-ink' },
  revenue: { label: 'Revenue', icon: Banknote, tone: 'text-status-success-ink' },
  discounts: { label: 'Discounts', icon: TicketPercent, tone: 'text-status-warning-ink' },
  collected: { label: 'Collected', icon: Wallet, tone: 'text-espresso' },
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function ChangeLine({
  change,
  previousLabel,
  neutral,
}: {
  change: Change | null;
  previousLabel: string;
  /** Discounts: a rise is neither good nor bad, so no colour. */
  neutral: boolean;
}): React.JSX.Element {
  if (!change) return <span className="text-muted text-xs">Comparing with {previousLabel}…</span>;
  const Icon =
    change.direction === 'up'
      ? ArrowUpRight
      : change.direction === 'down'
        ? ArrowDownRight
        : ArrowRight;
  const tone =
    neutral || change.direction === 'flat'
      ? 'text-walnut'
      : change.direction === 'up'
        ? 'text-status-success-ink'
        : 'text-status-danger-ink';
  const amount = change.percent === null ? 'New' : `${change.percent}%`;
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-medium', tone)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">
        {change.direction === 'up' ? 'Up' : change.direction === 'down' ? 'Down' : 'No change'}
      </span>
      {amount} vs {previousLabel}
    </span>
  );
}

export interface SalesReportKpisProps {
  current: SalesOrdersReport | undefined;
  previous: SalesOrdersReport | undefined;
  periodKind: SalesPeriodKind;
}

/** Period headline figures (All Products card style) with change vs the previous period. */
export function SalesReportKpis({
  current,
  previous,
  periodKind,
}: SalesReportKpisProps): React.JSX.Element {
  if (!current) {
    return (
      <div
        className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
        aria-busy="true"
        aria-label="Loading summary"
      >
        {Object.values(CARD_META).map((meta) => (
          <div key={meta.label} className="bg-paper border-strong rounded-lg border p-1.5">
            <p className={cn('px-1.5 pt-1 pb-2 text-sm font-medium', meta.tone)}>{meta.label}</p>
            <div className="bg-linen min-h-24 rounded-md p-3">
              <span className="bg-ledger block h-7 w-24 animate-pulse rounded-sm" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const summary = summarizeSales(current, previous);
  const previousLabel = PREVIOUS[periodKind];
  const captions: Record<SalesCardKey, string> = {
    orders: `${plural(summary.units, 'unit')} sold`,
    revenue:
      summary.averageOrder === null
        ? 'After discounts, excl. delivery'
        : `After discounts, excl. delivery · Avg. ${formatBdt(summary.averageOrder)}`,
    discounts:
      summary.discountShare === null
        ? 'No discounts'
        : `${formatRate(summary.discountShare)} of gross sales`,
    collected: `${formatBdt(summary.toCollect)} still to collect`,
  };
  const { extra } = summary;

  return (
    <section aria-label="Period summary" className="space-y-2">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {summary.cards.map((card) => {
          const meta = CARD_META[card.key];
          const Icon = meta.icon;
          return (
            <div key={card.key} className="bg-paper border-strong rounded-lg border p-1.5">
              <p
                className={cn(
                  'flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium',
                  meta.tone,
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {meta.label}
              </p>
              <div className="bg-linen flex min-h-24 flex-col justify-end gap-1 rounded-md px-3 pt-3 pb-2.5">
                <span className="text-espresso text-xl leading-none font-semibold tabular-nums sm:text-2xl">
                  {card.key === 'orders' ? card.value : formatBdt(card.value)}
                </span>
                <span className="text-walnut text-xs">{captions[card.key]}</span>
                <ChangeLine
                  change={card.change}
                  previousLabel={previousLabel}
                  neutral={card.key === 'discounts'}
                />
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-walnut flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs">
        <span>Delivery charges {formatBdt(extra.deliveryCharge)}</span>
        <span>
          Cancelled {extra.cancelledOrders}
          {extra.cancelledOrders > 0 ? ` (${formatBdt(extra.cancelledAmount)})` : ''}
        </span>
        <span>
          Returned {extra.returnedOrders}
          {extra.returnRate === null ? '' : ` · return rate ${formatRate(extra.returnRate)}`}
        </span>
      </p>
    </section>
  );
}
