import { z } from 'zod';

export const DeliveryZoneSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2, 'Zone name required').max(100),
  charge: z.number().min(0, 'Delivery charge in BDT cannot be negative'),
  coverageAreas: z.string().optional().nullable(),
  estimatedDeliveryDays: z.string().min(2).max(50),
  isActive: z.boolean().default(true),
});

export const DEFAULT_DELIVERY_ZONES = [
  {
    name: 'Inside Dhaka',
    charge: 80.0,
    coverageAreas: 'Dhaka North & South City Corporation',
    estimatedDeliveryDays: '1-2 Days',
    isActive: true,
  },
  {
    name: 'Sub-Dhaka / Suburban Metro',
    charge: 120.0,
    coverageAreas: 'Savar, Gazipur, Keraniganj, Narayanganj',
    estimatedDeliveryDays: '2-3 Days',
    isActive: true,
  },
  {
    name: 'Outside Dhaka',
    charge: 150.0,
    coverageAreas: 'All other 63 districts across Bangladesh',
    estimatedDeliveryDays: '3-5 Days',
    isActive: true,
  },
] as const;

/** The two delivery zones the store runs: Dhaka district, and every other district. */
export type DeliveryZoneKind = 'inside-dhaka' | 'outside-dhaka';

/** Dhaka is Inside Dhaka, every other district is Outside Dhaka; no district has no zone. */
export function zoneKindForDistrict(district: string): DeliveryZoneKind | null {
  const trimmed = district.trim();
  if (!trimmed) return null;
  return trimmed === 'Dhaka' ? 'inside-dhaka' : 'outside-dhaka';
}

/** Which of the two zones a delivery-zone record is, by its admin-set name. */
export function zoneKindForZoneName(name: string): DeliveryZoneKind | null {
  if (/^\s*inside\s+dhaka\s*$/i.test(name)) return 'inside-dhaka';
  if (/^\s*outside\s+dhaka\s*$/i.test(name)) return 'outside-dhaka';
  return null;
}

/** True when the chosen zone is the one the district belongs to. */
export function deliveryZoneMatchesDistrict(zoneName: string, district: string): boolean {
  const expected = zoneKindForDistrict(district);
  return expected !== null && zoneKindForZoneName(zoneName) === expected;
}
