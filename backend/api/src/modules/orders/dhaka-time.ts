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
