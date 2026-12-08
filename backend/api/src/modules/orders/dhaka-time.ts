import { randomInt } from 'node:crypto';

const DHAKA_DATE_TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** e.g. "20 Nov 2026, 14:30" in Bangladesh time (history notes are read by the team). */
export function formatDhakaDateTime(date: Date): string {
  return DHAKA_DATE_TIME.format(date);
}

const DHAKA_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }); // YYYY-MM-DD

/** `RL-YYYYMMDD-XXXX`: the Bangladesh calendar day plus 4 random base-36 characters. */
export function buildOrderNumber(date: Date): string {
  const day = DHAKA_DATE.format(date).replace(/-/g, '');
  const suffix = randomInt(36 ** 4)
    .toString(36)
    .padStart(4, '0')
    .toUpperCase();
  return `RL-${day}-${suffix}`;
}
