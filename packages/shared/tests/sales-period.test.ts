import { describe, expect, it } from 'vitest';
import {
  SALES_REPORT_MAX_DAYS,
  isRealIsoDay,
  previousSalesPeriod,
  resolveSalesPeriod,
  salesPeriodDays,
  salesPeriodHasNext,
  salesPeriodLabel,
  shiftSalesPeriod,
  todayInDhaka,
} from '../src';

// 2026-12-04 20:30 UTC = Saturday 2026-12-05 02:30 in Dhaka.
const LATE_NIGHT = new Date('2026-12-04T20:30:00.000Z');

describe('todayInDhaka', () => {
  it('uses the Dhaka calendar day', () => {
    expect(todayInDhaka(LATE_NIGHT)).toBe('2026-12-05');
    expect(todayInDhaka(new Date('2026-12-04T17:59:00.000Z'))).toBe('2026-12-04');
  });
});

describe('isRealIsoDay', () => {
  it('accepts real calendar days only', () => {
    expect(isRealIsoDay('2026-02-28')).toBe(true);
    expect(isRealIsoDay('2028-02-29')).toBe(true);
    expect(isRealIsoDay('2026-02-29')).toBe(false);
    expect(isRealIsoDay('2026-13-01')).toBe(false);
    expect(isRealIsoDay('5/12/2026')).toBe(false);
    expect(isRealIsoDay(null)).toBe(false);
  });
});

describe('resolveSalesPeriod', () => {
  it('a day is that day', () => {
    expect(resolveSalesPeriod('day', '2026-12-05')).toEqual({
      kind: 'day',
      from: '2026-12-05',
      to: '2026-12-05',
    });
  });

  it('a week runs Saturday to Friday around the anchor', () => {
    // 2026-12-05 is a Saturday, 2026-12-04 a Friday.
    expect(resolveSalesPeriod('week', '2026-12-05')).toMatchObject({
      from: '2026-12-05',
      to: '2026-12-11',
    });
    expect(resolveSalesPeriod('week', '2026-12-04')).toMatchObject({
      from: '2026-11-28',
      to: '2026-12-04',
    });
    expect(resolveSalesPeriod('week', '2026-12-01')).toMatchObject({
      from: '2026-11-28',
      to: '2026-12-04',
    });
  });

  it('a month is the whole calendar month, leap years included', () => {
    expect(resolveSalesPeriod('month', '2026-12-17')).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(resolveSalesPeriod('month', '2028-02-10')).toMatchObject({
      from: '2028-02-01',
      to: '2028-02-29',
    });
    expect(resolveSalesPeriod('month', '2026-02-10').to).toBe('2026-02-28');
  });
});

describe('shiftSalesPeriod', () => {
  it('steps days, weeks and months', () => {
    expect(shiftSalesPeriod(resolveSalesPeriod('day', '2026-12-01'), -1)).toMatchObject({
      from: '2026-11-30',
      to: '2026-11-30',
    });
    expect(shiftSalesPeriod(resolveSalesPeriod('week', '2026-12-05'), 1)).toMatchObject({
      from: '2026-12-12',
      to: '2026-12-18',
    });
    expect(shiftSalesPeriod(resolveSalesPeriod('month', '2026-03-31'), -1)).toMatchObject({
      from: '2026-02-01',
      to: '2026-02-28',
    });
    expect(shiftSalesPeriod(resolveSalesPeriod('month', '2026-12-05'), 1)).toMatchObject({
      from: '2027-01-01',
      to: '2027-01-31',
    });
  });

  it('moves a custom range by its own length', () => {
    const custom = { kind: 'custom' as const, from: '2026-12-01', to: '2026-12-10' };
    expect(shiftSalesPeriod(custom, -1)).toEqual({
      kind: 'custom',
      from: '2026-11-21',
      to: '2026-11-30',
    });
  });
});

describe('previousSalesPeriod', () => {
  it('is the period just before, for comparison', () => {
    expect(previousSalesPeriod(resolveSalesPeriod('week', '2026-12-05'))).toMatchObject({
      from: '2026-11-28',
      to: '2026-12-04',
    });
    expect(previousSalesPeriod(resolveSalesPeriod('month', '2026-03-15'))).toMatchObject({
      from: '2026-02-01',
      to: '2026-02-28',
    });
  });
});

describe('salesPeriodDays / salesPeriodHasNext', () => {
  it('counts inclusive days', () => {
    expect(salesPeriodDays(resolveSalesPeriod('day', '2026-12-05'))).toBe(1);
    expect(salesPeriodDays(resolveSalesPeriod('week', '2026-12-05'))).toBe(7);
    expect(salesPeriodDays(resolveSalesPeriod('month', '2026-12-05'))).toBe(31);
    expect(SALES_REPORT_MAX_DAYS).toBe(366);
  });

  it('has no next period once the period reaches today', () => {
    expect(salesPeriodHasNext(resolveSalesPeriod('day', '2026-12-05'), LATE_NIGHT)).toBe(false);
    expect(salesPeriodHasNext(resolveSalesPeriod('day', '2026-12-04'), LATE_NIGHT)).toBe(true);
    expect(salesPeriodHasNext(resolveSalesPeriod('month', '2026-12-01'), LATE_NIGHT)).toBe(false);
    expect(salesPeriodHasNext(resolveSalesPeriod('month', '2026-11-01'), LATE_NIGHT)).toBe(true);
  });
});

describe('salesPeriodLabel', () => {
  it('reads naturally for each kind', () => {
    expect(salesPeriodLabel(resolveSalesPeriod('day', '2026-12-05'))).toBe('Sat, 5 Dec 2026');
    expect(salesPeriodLabel(resolveSalesPeriod('week', '2026-12-04'))).toBe(
      'Sat 28 Nov – Fri 4 Dec 2026',
    );
    expect(salesPeriodLabel(resolveSalesPeriod('week', '2026-12-31'))).toBe(
      'Sat 26 Dec 2026 – Fri 1 Jan 2027',
    );
    expect(salesPeriodLabel(resolveSalesPeriod('month', '2026-12-05'))).toBe('December 2026');
    expect(salesPeriodLabel({ kind: 'custom', from: '2026-11-01', to: '2026-12-05' })).toBe(
      '1 Nov – 5 Dec 2026',
    );
    expect(salesPeriodLabel({ kind: 'custom', from: '2026-12-05', to: '2026-12-05' })).toBe(
      '5 Dec 2026',
    );
  });
});
