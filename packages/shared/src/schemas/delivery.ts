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
