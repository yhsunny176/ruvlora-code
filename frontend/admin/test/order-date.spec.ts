import { describe, expect, it } from 'vitest';
import {
  describeOrderDate,
  joinDateTime,
  shiftDate,
  splitDateTime,
  toDateTimeLocal,
} from '@/lib/order-date';

describe('order date helpers', () => {
  it('formats a moment for datetime inputs in local time', () => {
    expect(toDateTimeLocal(new Date(2026, 10, 5, 9, 7))).toBe('2026-11-05T09:07');
  });

  it('splits and joins date and time', () => {
    expect(splitDateTime('2026-11-05T09:07')).toEqual({ date: '2026-11-05', time: '09:07' });
    expect(splitDateTime('')).toEqual({ date: '', time: '' });
    expect(joinDateTime('2026-11-05', '09:07')).toBe('2026-11-05T09:07');
    expect(joinDateTime('2026-11-05', '')).toBe('2026-11-05T12:00');
    expect(joinDateTime('', '09:07')).toBe('');
  });

  it('moves a date by whole days across month ends', () => {
    expect(shiftDate('2026-12-01', -1)).toBe('2026-11-30');
    expect(shiftDate('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('describes the date relative to now', () => {
    const now = new Date(2026, 11, 3, 15, 0);
    expect(describeOrderDate('2026-12-03T14:30', now)).toMatch(/^Today, 2:30 PM$/);
    expect(describeOrderDate('2026-12-02T09:05', now)).toMatch(/^Yesterday, 9:05 AM$/);
    expect(describeOrderDate('2026-11-28T18:00', now)).toMatch(
      /28 Nov 2026, 6:00 PM · 5 days ago$/,
    );
    expect(describeOrderDate('2026-12-04T10:00', now)).toMatch(/future/);
    expect(describeOrderDate('nonsense', now)).toBe('');
  });
});
