/**
 * If the search looks like (part of) a Bangladesh phone number, return it in the stored
 * local form (01…): "+8801712" -> "01712". Needs at least 3 digits; otherwise null.
 */
export function phoneSearchDigits(search: string): string | null {
  const compact = search.replace(/[\s-]/g, '');
  if (!/^\+?\d{3,}$/.test(compact)) return null;
  return compact.replace(/^\+?880/, '0');
}

const DHAKA_OFFSET = '+06:00'; // Bangladesh has no daylight saving time.

/** Inclusive calendar days in Asia/Dhaka -> [start, endExclusive) instants. */
export function dhakaDayRange(
  from: string | undefined,
  to: string | undefined,
): { start: Date | null; endExclusive: Date | null } {
  const start = from ? new Date(`${from}T00:00:00${DHAKA_OFFSET}`) : null;
  let endExclusive: Date | null = null;
  if (to) {
    endExclusive = new Date(`${to}T00:00:00${DHAKA_OFFSET}`);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  }
  return { start, endExclusive };
}
