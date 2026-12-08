'use client';

import * as React from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  SALES_REPORT_MAX_DAYS,
  isRealIsoDay,
  resolveSalesPeriod,
  salesPeriodDays,
  salesPeriodHasNext,
  salesPeriodLabel,
  shiftSalesPeriod,
  todayInDhaka,
  type SalesPeriod,
  type SalesPeriodKind,
} from '@ruvlora/shared';
import { cn } from '@/lib/utils';

const KINDS: ReadonlyArray<{ kind: SalesPeriodKind; label: string }> = [
  { kind: 'day', label: 'Daily' },
  { kind: 'week', label: 'Weekly' },
  { kind: 'month', label: 'Monthly' },
  { kind: 'custom', label: 'Custom' },
];

const UNIT: Record<SalesPeriodKind, string> = {
  day: 'day',
  week: 'week',
  month: 'month',
  custom: 'period',
};

const JUMP: Record<Exclude<SalesPeriodKind, 'custom'>, string> = {
  day: 'Today',
  week: 'This week',
  month: 'This month',
};

const navButton =
  'border-strong bg-paper text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40';

const dateField =
  'border-strong bg-paper text-espresso focus-visible:ring-focus-ring h-10 min-w-0 rounded-md border px-2 text-sm focus-visible:ring-2 focus-visible:outline-none sm:px-3';

/** The same kind of period around `period`, anchored no later than today. */
function switchKind(period: SalesPeriod, kind: SalesPeriodKind, today: string): SalesPeriod {
  if (kind === 'custom') return { kind, from: period.from, to: period.to };
  const anchor = period.to < today ? period.to : today;
  return resolveSalesPeriod(kind, anchor);
}

export interface SalesPeriodBarProps {
  period: SalesPeriod;
  onChange: (next: SalesPeriod) => void;
  now?: Date | undefined;
}

/** Daily / Weekly / Monthly / Custom tabs with a ‹ period › navigator (APG tabs pattern). */
export function SalesPeriodBar({ period, onChange, now }: SalesPeriodBarProps): React.JSX.Element {
  const today = todayInDhaka(now);
  const baseId = React.useId();
  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = KINDS.findIndex((k) => k.kind === period.kind);

  const select = (index: number, focus: boolean): void => {
    const target = KINDS[(index + KINDS.length) % KINDS.length]!;
    if (focus) tabRefs.current[KINDS.indexOf(target)]?.focus();
    if (target.kind !== period.kind) onChange(switchKind(period, target.kind, today));
  };

  const onTabKeyDown = (event: React.KeyboardEvent): void => {
    const moves: Record<string, number> = {
      ArrowRight: activeIndex + 1,
      ArrowLeft: activeIndex - 1,
      Home: 0,
      End: KINDS.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next, true);
  };

  const setCustom = (key: 'from' | 'to', value: string): void => {
    if (!isRealIsoDay(value)) return;
    let from = key === 'from' ? value : period.from;
    let to = key === 'to' ? value : period.to;
    if (from > to) [from, to] = [to, from];
    if (salesPeriodDays({ from, to }) > SALES_REPORT_MAX_DAYS) {
      // Keep the date just picked and shorten the range from the other end.
      const picked = Date.parse(`${value}T00:00:00Z`);
      const span = (SALES_REPORT_MAX_DAYS - 1) * 86_400_000;
      if (value === from) to = new Date(picked + span).toISOString().slice(0, 10);
      else from = new Date(picked - span).toISOString().slice(0, 10);
    }
    onChange({ kind: 'custom', from, to });
  };

  const hasNext = salesPeriodHasNext(period, now);
  const jumpKind = period.kind === 'custom' ? null : period.kind;
  const isCurrent = period.kind !== 'custom' && period.from <= today && today <= period.to;
  const unit = UNIT[period.kind];
  const panelId = `${baseId}-panel`;

  return (
    <div className="border-strong bg-paper flex flex-wrap items-center gap-3 rounded-lg border p-3">
      <div
        role="tablist"
        aria-label="Report period"
        className="bg-linen grid w-full grid-cols-4 rounded-md p-1 lg:inline-flex lg:w-auto"
      >
        {KINDS.map((item, index) => {
          const selected = item.kind === period.kind;
          return (
            <button
              key={item.kind}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`${baseId}-tab-${item.kind}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(index, false)}
              onKeyDown={onTabKeyDown}
              className={cn(
                'focus-visible:ring-focus-ring h-8 shrink-0 cursor-pointer rounded-sm px-2 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none sm:px-4',
                selected
                  ? 'bg-paper text-espresso font-medium shadow-sm'
                  : 'text-walnut hover:text-espresso',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${period.kind}`}
        className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:flex-1"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            className={cn(navButton, period.kind === 'custom' && 'hidden sm:inline-flex')}
            aria-label={`Previous ${unit}`}
            onClick={() => onChange(shiftSalesPeriod(period, -1))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          {period.kind === 'custom' ? (
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <input
                type="date"
                aria-label="From"
                className={cn(dateField, 'w-0 flex-1 sm:max-w-44')}
                value={period.from}
                max={today}
                onChange={(e) => setCustom('from', e.target.value)}
              />
              <span className="text-muted text-sm" aria-hidden="true">
                –
              </span>
              <input
                type="date"
                aria-label="To"
                className={cn(dateField, 'w-0 flex-1 sm:max-w-44')}
                value={period.to}
                max={today}
                onChange={(e) => setCustom('to', e.target.value)}
              />
            </div>
          ) : (
            <p
              className="text-espresso flex min-w-0 flex-1 items-center justify-center gap-2 px-1 text-sm font-semibold sm:flex-none sm:justify-start sm:text-base"
              aria-live="polite"
            >
              <CalendarDays
                className="text-muted hidden h-4 w-4 shrink-0 sm:block"
                aria-hidden="true"
              />
              <span className="truncate">{salesPeriodLabel(period)}</span>
            </p>
          )}

          <button
            type="button"
            className={cn(navButton, period.kind === 'custom' && 'hidden sm:inline-flex')}
            aria-label={`Next ${unit}`}
            disabled={!hasNext}
            onClick={() => onChange(shiftSalesPeriod(period, 1))}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {jumpKind && !isCurrent ? (
          <button
            type="button"
            onClick={() => onChange(resolveSalesPeriod(jumpKind, today))}
            className="text-btn-blue focus-visible:ring-focus-ring h-10 w-full cursor-pointer rounded-md px-2 text-sm font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none sm:w-auto"
          >
            {JUMP[jumpKind]}
          </button>
        ) : null}
      </div>
    </div>
  );
}
