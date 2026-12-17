'use client';

import * as React from 'react';
import { CalendarClock, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { describeOrderDate, joinDateTime, splitDateTime, toDateOnly } from '@/lib/order-date';
import { cn } from '@/lib/utils';

/** Opens the browser's calendar / clock when the field itself is clicked, not only its icon. */
function openPicker(event: React.MouseEvent<HTMLInputElement>): void {
  try {
    event.currentTarget.showPicker?.();
  } catch {
    // Not allowed in this browser or context: the field still takes typing.
  }
}

export interface OrderDateFieldProps {
  /** `YYYY-MM-DDTHH:mm` in the admin's time zone (new orders start at the current minute). */
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  /** The saved date (edit mode), to offer a reset. */
  initialValue?: string | undefined;
}

export function OrderDateField({
  value,
  onChange,
  error,
  initialValue,
}: OrderDateFieldProps): React.JSX.Element {
  const { date, time } = splitDateTime(value);
  const today = toDateOnly(new Date());
  const summary = describeOrderDate(value);
  const inFuture = Boolean(value) && new Date(value).getTime() > Date.now();

  return (
    <fieldset
      className="space-y-3"
      aria-describedby="manual-order-date-summary manual-order-date-error"
    >
      <legend className="text-espresso mb-2 text-sm font-medium">Order date</legend>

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
            step={60}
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

      <p
        id="manual-order-date-summary"
        aria-live="polite"
        className={cn(
          'flex items-center gap-1.5 text-xs',
          inFuture ? 'text-status-danger-ink' : 'text-walnut',
        )}
      >
        <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {summary || 'Pick a date and time.'}
      </p>
      {error ? (
        <p id="manual-order-date-error" className="text-status-danger-ink text-xs">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
