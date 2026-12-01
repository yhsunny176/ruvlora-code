import * as React from 'react';
import { Ban, Boxes, Percent, Undo2, type LucideIcon } from 'lucide-react';
import type { AdminReturnsSummary } from '@ruvlora/shared';
import { formatReturnRate } from '@/lib/returns-summary';
import { cn } from '@/lib/utils';

interface StatCard {
  label: string;
  icon: LucideIcon;
  tone: string;
  value: (s: AdminReturnsSummary) => string;
  caption?: (s: AdminReturnsSummary) => string;
}

const CARDS: StatCard[] = [
  {
    label: 'Cancelled',
    icon: Ban,
    tone: 'text-status-danger-ink',
    value: (s) => String(s.cancelled),
    caption: () => 'Before delivery',
  },
  {
    label: 'Returned',
    icon: Undo2,
    tone: 'text-status-warning-ink',
    value: (s) => String(s.returned),
    caption: () => 'Sent back by the customer or courier',
  },
  {
    label: 'Return rate',
    icon: Percent,
    tone: 'text-status-info-ink',
    value: (s) => formatReturnRate(s.returnRate),
    caption: (s) => `${s.returned} of ${s.delivered + s.returned} delivered or returned`,
  },
  {
    label: 'Units restocked',
    icon: Boxes,
    tone: 'text-status-success-ink',
    value: (s) => String(s.unitsRestocked),
    caption: () => 'Put back in stock',
  },
];

/** Counters and top reasons for the Returns & Cancellations page (orders placed in range). */
export function ReturnsSummaryCards({
  summary,
}: {
  summary: AdminReturnsSummary | undefined;
}): React.JSX.Element {
  const topCount = summary?.topReasons[0]?.count ?? 0;
  return (
    <div className="space-y-3 sm:space-y-4">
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
              <div className="bg-linen flex min-h-16 flex-col justify-end gap-1 rounded-md px-3 pt-5 pb-2.5">
                {summary ? (
                  <>
                    <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                      {card.value(summary)}
                    </span>
                    {card.caption ? (
                      <span className="text-walnut text-xs">{card.caption(summary)}</span>
                    ) : null}
                  </>
                ) : (
                  <span className="bg-ledger block h-7 w-12 animate-pulse rounded-sm" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <section
        aria-labelledby="top-reasons-heading"
        className="bg-paper border-strong rounded-lg border p-4"
      >
        <h2 id="top-reasons-heading" className="text-espresso text-sm font-semibold">
          Top reasons
        </h2>
        {!summary ? (
          <div className="mt-3 space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-linen h-6 animate-pulse rounded-sm" />
            ))}
          </div>
        ) : summary.topReasons.length === 0 ? (
          <p className="text-walnut mt-2 text-sm">No cancellations or returns in this period.</p>
        ) : (
          <ol className="mt-3 space-y-2.5">
            {summary.topReasons.map((r) => (
              <li key={r.reason} className="text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-espresso min-w-0 break-words">{r.reason}</span>
                  <span className="text-walnut shrink-0 tabular-nums">{r.count}</span>
                </div>
                <div className="bg-linen mt-1 h-1.5 overflow-hidden rounded-full">
                  <div
                    className="bg-status-danger-ink h-full rounded-full"
                    style={{ width: `${topCount ? (r.count / topCount) * 100 : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
