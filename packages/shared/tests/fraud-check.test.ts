import { describe, it, expect } from 'vitest';
import {
  AdminFraudCheckSchema,
  CourierCheckResultSchema,
  DEFAULT_FRAUD_CHECK_SETTINGS,
  FraudCheckSettingsSchema,
  courierSuccessRate,
  riskLevel,
} from '../src';

const summary = (successRate: number | null, totalParcels = 10, reports = 0) => ({
  successRate,
  totalParcels,
  reports,
});

describe('riskLevel', () => {
  const s = DEFAULT_FRAUD_CHECK_SETTINGS;

  it('uses the default bands 80 / 50 with 3 parcels minimum', () => {
    expect(s).toEqual({ safeFrom: 80, highBelow: 50, minParcels: 3 });
  });

  it('labels by success rate at the band edges', () => {
    expect(riskLevel(summary(100), s)).toBe('safe');
    expect(riskLevel(summary(80), s)).toBe('safe');
    expect(riskLevel(summary(79.99), s)).toBe('medium');
    expect(riskLevel(summary(50), s)).toBe('medium');
    expect(riskLevel(summary(49.99), s)).toBe('high');
    expect(riskLevel(summary(0), s)).toBe('high');
  });

  it('calls short or empty histories new', () => {
    expect(riskLevel(summary(0, 2), s)).toBe('new');
    expect(riskLevel(summary(null, 0), s)).toBe('new');
    expect(riskLevel(summary(33.33, 3), s)).toBe('high');
  });

  it('treats any fraud report as high, even for a new customer', () => {
    expect(riskLevel(summary(100, 40, 1), s)).toBe('high');
    expect(riskLevel(summary(null, 0, 2), s)).toBe('high');
  });

  it('follows custom settings', () => {
    const strict = { safeFrom: 90, highBelow: 70, minParcels: 0 };
    expect(riskLevel(summary(85), strict)).toBe('medium');
    expect(riskLevel(summary(69), strict)).toBe('high');
    expect(riskLevel(summary(100, 1), strict)).toBe('safe');
  });
});

describe('FraudCheckSettingsSchema', () => {
  it('accepts sensible settings', () => {
    expect(FraudCheckSettingsSchema.parse({ safeFrom: 90, highBelow: 70, minParcels: 5 })).toEqual({
      safeFrom: 90,
      highBelow: 70,
      minParcels: 5,
    });
  });

  it('rejects bands in the wrong order or out of range', () => {
    expect(
      FraudCheckSettingsSchema.safeParse({ safeFrom: 50, highBelow: 50, minParcels: 3 }).success,
    ).toBe(false);
    expect(
      FraudCheckSettingsSchema.safeParse({ safeFrom: 101, highBelow: 50, minParcels: 3 }).success,
    ).toBe(false);
    expect(
      FraudCheckSettingsSchema.safeParse({ safeFrom: 80, highBelow: 0, minParcels: 3 }).success,
    ).toBe(false);
    expect(
      FraudCheckSettingsSchema.safeParse({ safeFrom: 80, highBelow: 50, minParcels: 21 }).success,
    ).toBe(false);
    expect(
      FraudCheckSettingsSchema.safeParse({ safeFrom: 80, highBelow: 50, minParcels: 2.5 }).success,
    ).toBe(false);
  });

  it('puts the order error on highBelow', () => {
    const r = FraudCheckSettingsSchema.safeParse({ safeFrom: 60, highBelow: 70, minParcels: 3 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.path).toEqual(['highBelow']);
  });
});

describe('courierSuccessRate', () => {
  it('is a 2-decimal percent, or null without parcels', () => {
    expect(courierSuccessRate(84, 86)).toBe(97.67);
    expect(courierSuccessRate(1, 3)).toBe(33.33);
    expect(courierSuccessRate(0, 0)).toBeNull();
  });
});

describe('CourierCheckResultSchema / AdminFraudCheckSchema', () => {
  it('parses a normalized result', () => {
    const result = {
      provider: 'smartpos',
      totalParcels: 86,
      delivered: 84,
      returned: 2,
      successRate: 97.67,
      reports: 1,
      couriers: [{ name: 'Steadfast', total: 30, delivered: 29, returned: 1 }],
    };
    expect(CourierCheckResultSchema.parse(result)).toEqual(result);
    expect(CourierCheckResultSchema.safeParse({ ...result, provider: 'bdcourier' }).success).toBe(
      false,
    );
    expect(CourierCheckResultSchema.safeParse({ ...result, delivered: -1 }).success).toBe(false);
  });

  it('parses a list-shaped check without couriers and a pending one', () => {
    expect(
      AdminFraudCheckSchema.parse({
        status: 'done',
        risk: 'safe',
        provider: 'smartpos',
        totalParcels: 86,
        delivered: 84,
        returned: 2,
        successRate: 97.67,
        reports: 0,
        checkedAt: '2026-12-08T10:00:00.000Z',
        error: null,
      }).couriers,
    ).toBeUndefined();
    expect(
      AdminFraudCheckSchema.parse({
        status: 'pending',
        risk: null,
        provider: null,
        totalParcels: 0,
        delivered: 0,
        returned: 0,
        successRate: null,
        reports: 0,
        checkedAt: null,
        error: null,
      }).status,
    ).toBe('pending');
  });
});
