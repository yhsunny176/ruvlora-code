/**
 * Sales report periods. All dates are Asia/Dhaka calendar days as `YYYY-MM-DD`, inclusive.
 * Weeks run Saturday to Friday (owner decision 2026-12-05).
 */

export type SalesPeriodKind = 'day' | 'week' | 'month' | 'custom';

export interface SalesPeriod {
  kind: SalesPeriodKind;
  from: string;
  to: string;
}

/** 0 = Sunday … 6 = Saturday. */
export const SALES_WEEK_START_DAY = 6;

const DAY_MS = 86_400_000;
const DHAKA_OFFSET_MS = 6 * 3_600_000; // Bangladesh has no daylight saving time.
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const toUtc = (day: string): number => Date.parse(`${day}T00:00:00Z`);
const fromUtc = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const addDays = (day: string, days: number): string => fromUtc(toUtc(day) + days * DAY_MS);

/** Today's date in Dhaka. */
export function todayInDhaka(now: Date = new Date()): string {
  return fromUtc(now.getTime() + DHAKA_OFFSET_MS);
}

/** True for a real calendar day written as YYYY-MM-DD. */
export function isRealIsoDay(value: string | null | undefined): value is string {
  if (typeof value !== 'string' || !ISO_DAY.test(value)) return false;
  const ms = toUtc(value);
  return Number.isFinite(ms) && fromUtc(ms) === value;
}

function monthBounds(year: number, monthIndex: number): { from: string; to: string } {
  const first = Date.UTC(year, monthIndex, 1);
  const last = Date.UTC(year, monthIndex + 1, 0);
  return { from: fromUtc(first), to: fromUtc(last) };
}

/** The day, Saturday–Friday week or calendar month that contains `anchor`. */
export function resolveSalesPeriod(kind: Exclude<SalesPeriodKind, 'custom'>, anchor: string) {
  if (kind === 'day') return { kind, from: anchor, to: anchor } satisfies SalesPeriod;
  if (kind === 'week') {
    const weekday = new Date(toUtc(anchor)).getUTCDay();
    const back = (weekday - SALES_WEEK_START_DAY + 7) % 7;
    const from = addDays(anchor, -back);
    return { kind, from, to: addDays(from, 6) } satisfies SalesPeriod;
  }
  const date = new Date(toUtc(anchor));
  return { kind, ...monthBounds(date.getUTCFullYear(), date.getUTCMonth()) } satisfies SalesPeriod;
}

/** Inclusive number of days in a period. */
export function salesPeriodDays(period: Pick<SalesPeriod, 'from' | 'to'>): number {
  return Math.round((toUtc(period.to) - toUtc(period.from)) / DAY_MS) + 1;
}

/** The previous (-1) or next (+1) period of the same kind; custom ranges move by their length. */
export function shiftSalesPeriod(period: SalesPeriod, step: -1 | 1): SalesPeriod {
  switch (period.kind) {
    case 'day':
      return resolveSalesPeriod('day', addDays(period.from, step));
    case 'week':
      return resolveSalesPeriod('week', addDays(period.from, 7 * step));
    case 'month': {
      const date = new Date(toUtc(period.from));
      return {
        kind: 'month',
        ...monthBounds(date.getUTCFullYear(), date.getUTCMonth() + step),
      };
    }
    case 'custom': {
      const length = salesPeriodDays(period);
      return {
        kind: 'custom',
        from: addDays(period.from, length * step),
        to: addDays(period.to, length * step),
      };
    }
  }
}

/** The period just before this one, used for "vs previous period". */
export function previousSalesPeriod(period: SalesPeriod): SalesPeriod {
  return shiftSalesPeriod(period, -1);
}

/** False once the period already reaches today (no future periods to step into). */
export function salesPeriodHasNext(period: SalesPeriod, now: Date = new Date()): boolean {
  return period.to < todayInDhaka(now);
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parts(day: string) {
  const date = new Date(toUtc(day));
  return {
    weekday: WEEKDAYS[date.getUTCDay()]!,
    day: date.getUTCDate(),
    month: MONTHS[date.getUTCMonth()]!,
    monthLong: MONTHS_LONG[date.getUTCMonth()]!,
    year: date.getUTCFullYear(),
  };
}

/** "Sat, 5 Dec 2026", "Sat 28 Nov – Fri 4 Dec 2026", "December 2026", "1 Nov – 5 Dec 2026". */
export function salesPeriodLabel(period: SalesPeriod): string {
  const a = parts(period.from);
  const b = parts(period.to);
  if (period.kind === 'day') return `${a.weekday}, ${a.day} ${a.month} ${a.year}`;
  if (period.kind === 'month') return `${a.monthLong} ${a.year}`;
  if (period.from === period.to) return `${a.day} ${a.month} ${a.year}`;

  const prefix = (p: ReturnType<typeof parts>) =>
    period.kind === 'week' ? `${p.weekday} ${p.day} ${p.month}` : `${p.day} ${p.month}`;
  const start = a.year === b.year ? prefix(a) : `${prefix(a)} ${a.year}`;
  return `${start} – ${prefix(b)} ${b.year}`;
}
