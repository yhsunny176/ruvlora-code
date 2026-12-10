import { z } from 'zod';
import { BANGLADESH_DISTRICTS } from '../bangladesh-locations';

/** Saved delivery addresses per storefront account. */
export const CUSTOMER_ADDRESSES_MAX = 10;

/** Same limits as checkout (`CreateOrderDtoSchema`), so a saved address always places an order. */
export const CustomerAddressInputSchema = z.object({
  label: z
    .string()
    .trim()
    .max(40, 'Label cannot exceed 40 characters')
    .nullish()
    .transform((v) => v || null),
  district: z
    .string()
    .trim()
    .refine((d) => BANGLADESH_DISTRICTS.includes(d), 'Select your delivery district'),
  city: z.string().trim().min(2, 'Select your Thana or Upazila').max(100),
  address: z
    .string()
    .trim()
    .min(10, 'Enter your detailed street address (road, house number, and flat)')
    .max(500),
});

export const CustomerAddressSchema = z.object({
  id: z.string().uuid(),
  label: z.string().nullable(),
  district: z.string(),
  city: z.string(),
  address: z.string(),
  isDefault: z.boolean(),
});

export const CustomerAddressIdSchema = z.string().uuid('Address not found');

export type CustomerAddressInput = z.infer<typeof CustomerAddressInputSchema>;
export type CustomerAddress = z.infer<typeof CustomerAddressSchema>;
