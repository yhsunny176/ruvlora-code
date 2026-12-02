'use client';

import * as React from 'react';
import { CalendarClock, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  describeOrderDate,
  joinDateTime,
  shiftDate,
  splitDateTime,
  toDateOnly,
  toDateTimeLocal,
} from '@/lib/order-date';
import { cn } from '@/lib/utils';

const QUICK_DAYS = [
  { label: 'Today', days: 0 },
  { label: 'Yesterday', days: -1 },
  { label: '2 days ago', days: -2 },
] as const;

const pillClass = (active: boolean): string =>
  cn(
    'focus-visible:ring-focus-ring rounded-md border px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
    active
      ? 'border-espresso bg-linen text-espresso font-medium'
      : 'border-strong text-walnut hover:border-walnut',
  );

/** Opens the browser's calendar / clock when the field itself is clicked, not only its icon. */
function openPicker(event: React.MouseEvent<HTMLInputElement>): void {
  try {
    event.currentTarget.showPicker?.();
  } catch {
    // Not allowed in this browser or context: the field still takes typing.
  }
}

export interface OrderDateFieldProps {
  /** `YYYY-MM-DDTHH:mm` in the admin's time zone; empty = "now" (new orders only). */
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  /** New orders can be left at "now"; an existing order always has a date. */
  allowNow?: boolean;
  /** The saved date (edit mode), to offer a reset. */
  initialValue?: string | undefined;
}

export function OrderDateField({
  value,
  onChange,
  error,
  allowNow = false,
  initialValue,
}: OrderDateFieldProps): React.JSX.Element {
  const isNow = allowNow && !value;
  const { date, time } = splitDateTime(value);
  const today = toDateOnly(new Date());
  const summary = describeOrderDate(value);
  const inFuture = Boolean(value) && new Date(value).getTime() > Date.now();

  const pickQuickDay = (days: number): void => {
    const target = shiftDate(today, days);
    onChange(joinDateTime(target, time || toDateTimeLocal(new Date()).slice(11)));
  };

  return (
    <fieldset
      className="space-y-3"
      aria-describedby="manual-order-date-summary manual-order-date-error"
    >
      <legend className="text-espresso mb-2 text-sm font-medium">Order date</legend>

      <div className="flex flex-wrap gap-2">
        {allowNow ? (
          <button
            type="button"
            aria-pressed={isNow}
            onClick={() => onChange('')}
            className={pillClass(isNow)}
          >
            Now
          </button>
        ) : null}
        {QUICK_DAYS.map(({ label, days }) => (
          <button
            key={label}
            type="button"
            aria-pressed={!isNow && date === shiftDate(today, days)}
            onClick={() => pickQuickDay(days)}
            className={pillClass(!isNow && date === shiftDate(today, days))}
          >
            {label}
          </button>
        ))}
      </div>

      {isNow ? null : (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="manual-order-date-day" className="text-walnut text-xs">
              Date
            </Label>
            <Input
              id="manual-order-date-day"
              type="date"
              value={date}
              max={today}
              onClick={openPicker}
              onChange={(e) => onChange(joinDateTime(e.target.value, time))}
              aria-invalid={error ? true : undefined}
              className="w-44 cursor-pointer tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="manual-order-date-time" className="text-walnut text-xs">
              Time
            </Label>
            <Input
              id="manual-order-date-time"
              type="time"
              step={300}
              value={time}
              disabled={!date}
              onClick={openPicker}
              onChange={(e) => onChange(joinDateTime(date, e.target.value))}
              aria-invalid={error ? true : undefined}
              className="w-32 cursor-pointer tabular-nums"
            />
          </div>
          {initialValue && value !== initialValue ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(initialValue)}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Undo date change
            </Button>
          ) : null}
        </div>
      )}

      <p
        id="manual-order-date-summary"
        aria-live="polite"
        className={cn(
          'flex items-center gap-1.5 text-xs',
          inFuture ? 'text-status-danger-ink' : 'text-walnut',
        )}
      >
        <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {isNow
          ? 'Dated the moment you place the order. Pick a day for an order taken earlier.'
          : summary || 'Pick a date and time.'}
      </p>
      {error ? (
        <p id="manual-order-date-error" className="text-status-danger-ink text-xs">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
