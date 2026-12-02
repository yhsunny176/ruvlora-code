/**
 * Helpers for the order date picker. Values use the `datetime-local` shape
 * (`YYYY-MM-DDTHH:mm`) in the admin's own time zone; an empty string means "not set".
 */

const pad = (n: number): string => String(n).padStart(2, '0');

/** Time used when a date is picked before a time. */
const DEFAULT_TIME = '12:00';

/** `YYYY-MM-DDTHH:mm` for a moment, in the browser's time zone. */
export function toDateTimeLocal(date: Date): string {
  return `${toDateOnly(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `YYYY-MM-DD` for a moment, in the browser's time zone. */
export function toDateOnly(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function splitDateTime(value: string): { date: string; time: string } {
  const [date = '', time = ''] = value.split('T');
  return { date, time: time.slice(0, 5) };
}

/** Joins the two inputs; a date without a time gets midday, a time without a date is empty. */
export function joinDateTime(date: string, time: string): string {
  if (!date) return '';
  return `${date}T${time || DEFAULT_TIME}`;
}

/** Moves a `YYYY-MM-DD` date by whole days. */
export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return toDateOnly(new Date(y ?? 0, (m ?? 1) - 1, (d ?? 1) + days));
}

const TIME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const startOfDay = (date: Date): number =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "Today, 2:30 PM", "Yesterday, 9:05 AM" or "Sat, 28 Nov 2026, 6:00 PM · 5 days ago". */
export function describeOrderDate(value: string, now: Date = new Date()): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const time = TIME_FORMAT.format(date).toUpperCase(); // "2:30 pm" -> "2:30 PM"
  if (date.getTime() > now.getTime()) return `${DATE_FORMAT.format(date)}, ${time} (in the future)`;
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${DATE_FORMAT.format(date)}, ${time} · ${days} days ago`;
}
