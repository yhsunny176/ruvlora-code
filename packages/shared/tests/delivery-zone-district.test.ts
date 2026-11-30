import { describe, expect, it } from 'vitest';
import {
  CreateOrderDtoSchema,
  deliveryZoneMatchesDistrict,
  zoneKindForDistrict,
  zoneKindForZoneName,
} from '../src';

describe('zoneKindForDistrict', () => {
  it('puts Dhaka inside Dhaka and every other district outside', () => {
    expect(zoneKindForDistrict('Dhaka')).toBe('inside-dhaka');
    expect(zoneKindForDistrict(' Dhaka ')).toBe('inside-dhaka');
    expect(zoneKindForDistrict('Gazipur')).toBe('outside-dhaka');
    expect(zoneKindForDistrict('Chattogram')).toBe('outside-dhaka');
  });

  it('has no zone without a district', () => {
    expect(zoneKindForDistrict('')).toBeNull();
    expect(zoneKindForDistrict('   ')).toBeNull();
  });
});

describe('zoneKindForZoneName', () => {
  it('recognises the two delivery zones by name', () => {
    expect(zoneKindForZoneName('Inside Dhaka')).toBe('inside-dhaka');
    expect(zoneKindForZoneName('outside  dhaka')).toBe('outside-dhaka');
    expect(zoneKindForZoneName('Sub-Dhaka / Suburban Metro')).toBeNull();
  });
});

describe('deliveryZoneMatchesDistrict', () => {
  it('accepts the zone that follows the district', () => {
    expect(deliveryZoneMatchesDistrict('Inside Dhaka', 'Dhaka')).toBe(true);
    expect(deliveryZoneMatchesDistrict('Outside Dhaka', 'Sylhet')).toBe(true);
  });

  it('rejects a cheaper or wrong zone for the district', () => {
    expect(deliveryZoneMatchesDistrict('Inside Dhaka', 'Sylhet')).toBe(false);
    expect(deliveryZoneMatchesDistrict('Outside Dhaka', 'Dhaka')).toBe(false);
    expect(deliveryZoneMatchesDistrict('Sub-Dhaka / Suburban Metro', 'Gazipur')).toBe(false);
  });
});

describe('CreateOrderDtoSchema deliveryDistrict', () => {
  const base = {
    customerName: 'Rahim Khan',
    customerPhone: '01712345678',
    deliveryAddress: 'House 5, Road 2, Dhanmondi',
    deliveryCity: 'Dhanmondi',
    deliveryZoneId: '123e4567-e89b-12d3-a456-426614174000',
    items: [{ variantId: '123e4567-e89b-12d3-a456-426614174001', quantity: 1 }],
    turnstileToken: 'test-valid-turnstile-token',
  };

  it('requires the district', () => {
    expect(CreateOrderDtoSchema.safeParse(base).success).toBe(false);
    expect(CreateOrderDtoSchema.safeParse({ ...base, deliveryDistrict: ' ' }).success).toBe(false);
  });

  it('trims the district', () => {
    const parsed = CreateOrderDtoSchema.parse({ ...base, deliveryDistrict: ' Dhaka ' });
    expect(parsed.deliveryDistrict).toBe('Dhaka');
  });
});
