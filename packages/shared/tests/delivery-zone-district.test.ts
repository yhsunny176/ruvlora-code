import { describe, expect, it } from 'vitest';
import {
  CreateOrderDtoSchema,
  DEFAULT_DELIVERY_ZONES,
  deliveryZoneMatchesDistrict,
  zoneKindForDistrict,
  zoneKindForZoneName,
} from '../src';

describe('zoneKindForDistrict', () => {
  it('puts Dhaka city inside Dhaka and far districts outside', () => {
    expect(zoneKindForDistrict('Dhaka')).toBe('inside-dhaka');
    expect(zoneKindForDistrict(' Dhaka ', 'Dhanmondi')).toBe('inside-dhaka');
    expect(zoneKindForDistrict('Dhaka', 'Demra')).toBe('inside-dhaka');
    expect(zoneKindForDistrict('Chattogram')).toBe('outside-dhaka');
    expect(zoneKindForDistrict('Manikganj', 'Savar')).toBe('outside-dhaka');
  });

  it('puts the outer Dhaka upazilas, Gazipur and Narayanganj in Sub Dhaka', () => {
    for (const area of ['Savar', 'Keraniganj', 'Dhamrai', 'Dohar', 'Nawabganj']) {
      expect(zoneKindForDistrict('Dhaka', area)).toBe('sub-dhaka');
    }
    expect(zoneKindForDistrict('Dhaka', ' savar ')).toBe('sub-dhaka');
    expect(zoneKindForDistrict('Gazipur')).toBe('sub-dhaka');
    expect(zoneKindForDistrict('Gazipur', 'Tongi')).toBe('sub-dhaka');
    expect(zoneKindForDistrict('Narayanganj', 'Narayanganj Sadar')).toBe('sub-dhaka');
  });

  it('has no zone without a district', () => {
    expect(zoneKindForDistrict('')).toBeNull();
    expect(zoneKindForDistrict('   ', 'Savar')).toBeNull();
  });
});

describe('zoneKindForZoneName', () => {
  it('recognises the three delivery zones by name', () => {
    expect(zoneKindForZoneName('Inside Dhaka')).toBe('inside-dhaka');
    expect(zoneKindForZoneName('outside  dhaka')).toBe('outside-dhaka');
    expect(zoneKindForZoneName('Sub Dhaka')).toBe('sub-dhaka');
    expect(zoneKindForZoneName('sub-dhaka')).toBe('sub-dhaka');
    expect(zoneKindForZoneName('Suburban Metro')).toBeNull();
  });
});

describe('deliveryZoneMatchesDistrict', () => {
  it('accepts the zone that follows the address', () => {
    expect(deliveryZoneMatchesDistrict('Inside Dhaka', 'Dhaka', 'Gulshan')).toBe(true);
    expect(deliveryZoneMatchesDistrict('Sub Dhaka', 'Dhaka', 'Savar')).toBe(true);
    expect(deliveryZoneMatchesDistrict('Sub Dhaka', 'Gazipur', 'Tongi')).toBe(true);
    expect(deliveryZoneMatchesDistrict('Outside Dhaka', 'Sylhet')).toBe(true);
  });

  it('rejects a cheaper or wrong zone for the address', () => {
    expect(deliveryZoneMatchesDistrict('Inside Dhaka', 'Sylhet')).toBe(false);
    expect(deliveryZoneMatchesDistrict('Inside Dhaka', 'Dhaka', 'Savar')).toBe(false);
    expect(deliveryZoneMatchesDistrict('Inside Dhaka', 'Gazipur')).toBe(false);
    expect(deliveryZoneMatchesDistrict('Sub Dhaka', 'Sylhet')).toBe(false);
    expect(deliveryZoneMatchesDistrict('Outside Dhaka', 'Dhaka')).toBe(false);
  });
});

describe('DEFAULT_DELIVERY_ZONES', () => {
  it('charges 70 inside Dhaka, 100 in Sub Dhaka and 120 outside', () => {
    expect(DEFAULT_DELIVERY_ZONES.map((z) => [z.name, z.charge])).toEqual([
      ['Inside Dhaka', 70],
      ['Sub Dhaka', 100],
      ['Outside Dhaka', 120],
    ]);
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
