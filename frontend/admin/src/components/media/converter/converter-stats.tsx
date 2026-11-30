import * as React from 'react';
import { CircleAlert, CircleCheck, Images, Minimize2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { QueueSummary } from './conversion-queue';
import { formatBytes, formatSaving } from './converter-format';

interface StatCard {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly tone: string;
  readonly value: string;
  readonly note: string | null;
}

/** Batch counters in the All Products stat-card style. */
export function ConverterStats({ summary }: { summary: QueueSummary }): React.JSX.Element {
  const done = summary.converted + summary.saved;
  const waiting = summary.pending + summary.inFlight;
  const saving = formatSaving(summary.originalBytes, summary.outputBytes);
  const cards: StatCard[] = [
    {
      label: 'Images',
      icon: Images,
      tone: 'text-status-info-ink',
      value: String(summary.total),
      note: waiting > 0 ? `${waiting} in progress` : null,
    },
    {
      label: 'Converted',
      icon: CircleCheck,
      tone: 'text-status-success-ink',
      value: String(done),
      note: summary.saved > 0 ? `${summary.saved} in library` : null,
    },
    {
      label: 'Failed',
      icon: CircleAlert,
      tone: 'text-status-danger-ink',
      value: String(summary.failed),
      note: null,
    },
    {
      label: 'Space Saved',
      icon: Minimize2,
      tone: 'text-status-warning-ink',
      value: saving ?? '—',
      note:
        summary.originalBytes > 0
          ? `${formatBytes(summary.originalBytes)} → ${formatBytes(summary.outputBytes)}`
          : null,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {cards.map((card) => {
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
            <span className="bg-linen flex min-h-16 flex-wrap items-end justify-between gap-2 rounded-md px-3 pt-5 pb-2.5">
              <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                {card.value}
              </span>
              {card.note ? (
                <span className="bg-paper text-amber-deep border-ledger rounded-sm border px-1.5 py-0.5 text-xs font-medium tabular-nums">
                  {card.note}
                </span>
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
