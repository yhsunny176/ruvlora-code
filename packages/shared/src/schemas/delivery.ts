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
    charge: 70.0,
    coverageAreas: 'Dhaka city',
    estimatedDeliveryDays: '1-2 Days',
    isActive: true,
  },
  {
    name: 'Sub Dhaka',
    charge: 100.0,
    coverageAreas: 'Savar, Keraniganj, Dhamrai, Dohar, Nawabganj, Gazipur and Narayanganj',
    estimatedDeliveryDays: '1-2 Days',
    isActive: true,
  },
  {
    name: 'Outside Dhaka',
    charge: 120.0,
    coverageAreas: 'All other districts across Bangladesh',
    estimatedDeliveryDays: '3-5 Days',
    isActive: true,
  },
] as const;

/** The three delivery zones the store runs. */
export type DeliveryZoneKind = 'inside-dhaka' | 'sub-dhaka' | 'outside-dhaka';

/** Whole districts around Dhaka that are charged as Sub Dhaka. */
export const SUB_DHAKA_DISTRICTS: readonly string[] = ['Gazipur', 'Narayanganj'];

/** Outer upazilas of Dhaka district that are charged as Sub Dhaka (the rest is Inside Dhaka). */
export const SUB_DHAKA_DHAKA_AREAS: readonly string[] = [
  'Savar',
  'Keraniganj',
  'Dhamrai',
  'Dohar',
  'Nawabganj',
];

const SUB_DHAKA_AREA_KEYS = new Set(SUB_DHAKA_DHAKA_AREAS.map((area) => area.toLowerCase()));

/**
 * The zone follows the address: Dhaka city is Inside Dhaka; the outer Dhaka upazilas,
 * Gazipur and Narayanganj are Sub Dhaka; every other district is Outside Dhaka.
 * A Dhaka address with no area yet counts as Inside Dhaka. No district means no zone.
 */
export function zoneKindForDistrict(district: string, area = ''): DeliveryZoneKind | null {
  const trimmed = district.trim();
  if (!trimmed) return null;
  if (SUB_DHAKA_DISTRICTS.includes(trimmed)) return 'sub-dhaka';
  if (trimmed !== 'Dhaka') return 'outside-dhaka';
  return SUB_DHAKA_AREA_KEYS.has(area.trim().toLowerCase()) ? 'sub-dhaka' : 'inside-dhaka';
}

/** Which of the three zones a delivery-zone record is, by its admin-set name. */
export function zoneKindForZoneName(name: string): DeliveryZoneKind | null {
  if (/^\s*inside\s+dhaka\s*$/i.test(name)) return 'inside-dhaka';
  if (/^\s*sub[\s-]*dhaka\s*$/i.test(name)) return 'sub-dhaka';
  if (/^\s*outside\s+dhaka\s*$/i.test(name)) return 'outside-dhaka';
  return null;
}

/** True when the chosen zone is the one the address (district + area) belongs to. */
export function deliveryZoneMatchesDistrict(
  zoneName: string,
  district: string,
  area = '',
): boolean {
  const expected = zoneKindForDistrict(district, area);
  return expected !== null && zoneKindForZoneName(zoneName) === expected;
}
