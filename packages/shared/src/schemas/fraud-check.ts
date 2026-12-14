import { z } from 'zod';

/**
 * Courier fraud check (spec/SPEC-courier-fraud-check.md): every new order gets the customer's
 * delivery record across Bangladeshi couriers. Flag only: it never blocks or changes an order.
 */

/** `disabled` = no provider key configured. */
export const FraudCheckStatusEnum = z.enum(['pending', 'done', 'failed', 'disabled']);

/** Our own label, computed from the counts and the owner's settings (not the provider's). */
export const FraudRiskEnum = z.enum(['safe', 'medium', 'high', 'new']);

/** Grows when another provider (e.g. Steadfast) is added. */
export const FraudCheckProviderEnum = z.enum(['smartpos']);

const count = z.number().int().min(0);
const percent = z.number().min(0).max(100);

export const CourierCheckRowSchema = z.object({
  name: z.string().min(1).max(50),
  total: count,
  delivered: count,
  returned: count,
});

/** What every provider is mapped to. `successRate` is null when there are no parcels. */
export const CourierCheckResultSchema = z.object({
  provider: FraudCheckProviderEnum,
  totalParcels: count,
  delivered: count,
  returned: count,
  successRate: percent.nullable(),
  /** Fraud reports filed by other merchants. */
  reports: count,
  couriers: z.array(CourierCheckRowSchema),
});

export const FraudCheckSettingsSchema = z
  .object({
    /** Success rate (%) from which a customer is `safe`. */
    safeFrom: z.number().int().min(1).max(100),
    /** Success rate (%) below which a customer is `high` risk. */
    highBelow: z.number().int().min(1).max(99),
    /** Fewer finished parcels than this = `new` (not enough history to judge). */
    minParcels: z.number().int().min(0).max(20),
  })
  .refine((s) => s.highBelow < s.safeFrom, {
    path: ['highBelow'],
    message: 'The high-risk limit must be below the safe limit',
  });

export const DEFAULT_FRAUD_CHECK_SETTINGS: FraudCheckSettings = Object.freeze({
  safeFrom: 80,
  highBelow: 50,
  minParcels: 3,
});

/** `GET /admin/fraud-check/settings`: thresholds, whether the key is set, provider quota. */
export const FraudCheckSettingsViewSchema = z.object({
  settings: FraudCheckSettingsSchema,
  configured: z.object({ smartpos: z.boolean() }),
  quota: z
    .object({
      period: z.enum(['day', 'month']).nullable(),
      total: z.number(),
      used: z.number(),
      remaining: z.number(),
      resetsAt: z.string().nullable(),
    })
    .nullable(),
});

/** One order's check as the admin list (no couriers) and detail (with couriers) return it. */
export const AdminFraudCheckSchema = z.object({
  status: FraudCheckStatusEnum,
  /** Only set when `status` is `done`. */
  risk: FraudRiskEnum.nullable(),
  provider: FraudCheckProviderEnum.nullable(),
  totalParcels: count,
  delivered: count,
  returned: count,
  successRate: percent.nullable(),
  reports: count,
  checkedAt: z.string().nullable(),
  /** Short reason when `status` is `failed`. */
  error: z.string().nullable(),
  couriers: z.array(CourierCheckRowSchema).optional(),
});

export type FraudCheckStatus = z.infer<typeof FraudCheckStatusEnum>;
export type FraudRisk = z.infer<typeof FraudRiskEnum>;
export type FraudCheckProvider = z.infer<typeof FraudCheckProviderEnum>;
export type CourierCheckRow = z.infer<typeof CourierCheckRowSchema>;
export type CourierCheckResult = z.infer<typeof CourierCheckResultSchema>;
export type FraudCheckSettings = z.infer<typeof FraudCheckSettingsSchema>;
export type FraudCheckSettingsView = z.infer<typeof FraudCheckSettingsViewSchema>;
export type AdminFraudCheck = z.infer<typeof AdminFraudCheckSchema>;

/** Delivered share of all parcels as a 2-decimal percent; null without parcels. */
export function courierSuccessRate(delivered: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((delivered / total) * 10_000) / 100;
}

/**
 * Risk label: any fraud report -> high; too little history -> new; then the success-rate bands.
 */
export function riskLevel(
  summary: Pick<CourierCheckResult, 'successRate' | 'totalParcels' | 'reports'>,
  settings: FraudCheckSettings,
): FraudRisk {
  if (summary.reports > 0) return 'high';
  if (summary.successRate === null || summary.totalParcels < settings.minParcels) return 'new';
  if (summary.successRate < settings.highBelow) return 'high';
  return summary.successRate < settings.safeFrom ? 'medium' : 'safe';
}
