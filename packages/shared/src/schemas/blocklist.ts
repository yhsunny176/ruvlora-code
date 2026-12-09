import { z } from 'zod';
import { BangladeshPhoneRegex } from './order';
import { toLocalBdPhone } from './order-admin';

/** What the COD blocklist can hold. */
export const BlockedEntityTypeEnum = z.enum(['phone', 'ip']);

const ipAddress = z.union([z.ipv4(), z.ipv6()]);

/** Every stored spelling of a BD phone (as given, 01… and +8801…), so rows saved either way match. */
export function bdPhoneSpellings(phone: string): string[] {
  const local = toLocalBdPhone(phone);
  return [...new Set([phone, local, `+88${local}`])];
}

/** Admin adds a phone or IP. Phones are stored in the local `01…` form; IPv6 lowercased. */
export const AdminBlocklistCreateSchema = z
  .object({
    type: BlockedEntityTypeEnum,
    value: z.string().trim().min(1, 'Enter a phone number or IP').max(100),
    reason: z.string().trim().min(1, 'Give a reason').max(500),
  })
  .transform((input, ctx) => {
    if (input.type === 'phone') {
      const local = toLocalBdPhone(input.value);
      if (!BangladeshPhoneRegex.test(local)) {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'Enter a valid Bangladesh mobile number',
        });
        return z.NEVER;
      }
      return { ...input, value: local };
    }
    const ip = input.value.toLowerCase();
    if (!ipAddress.safeParse(ip).success) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Enter a valid IP address' });
      return z.NEVER;
    }
    return { ...input, value: ip };
  });

export const AdminBlocklistQuerySchema = z.object({
  type: BlockedEntityTypeEnum.optional(),
  q: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const AdminBlockedEntitySchema = z.object({
  id: z.string().uuid(),
  type: BlockedEntityTypeEnum,
  value: z.string(),
  reason: z.string().nullable(),
  blockedBy: z.string().uuid().nullable(),
  createdAt: z.string(),
});

export const AdminBlocklistResponseSchema = z.object({
  items: z.array(AdminBlockedEntitySchema),
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
});

export type BlockedEntityType = z.infer<typeof BlockedEntityTypeEnum>;
export type AdminBlocklistCreate = z.infer<typeof AdminBlocklistCreateSchema>;
export type AdminBlocklistCreateInput = z.input<typeof AdminBlocklistCreateSchema>;
export type AdminBlocklistQuery = z.infer<typeof AdminBlocklistQuerySchema>;
export type AdminBlockedEntity = z.infer<typeof AdminBlockedEntitySchema>;
export type AdminBlocklistResponse = z.infer<typeof AdminBlocklistResponseSchema>;

/** POST /admin/fraud-check/lookup — courier history for any phone, not tied to an order. */
export const FraudCheckLookupSchema = z.object({
  phone: z
    .string()
    .transform(toLocalBdPhone)
    .pipe(z.string().regex(BangladeshPhoneRegex, 'Enter a Bangladesh mobile number (01XXXXXXXXX)')),
});

export type FraudCheckLookup = z.infer<typeof FraudCheckLookupSchema>;
