import {
  AdminCouponCreateSchema,
  AdminCouponListSchema,
  AdminCouponSchema,
  type AdminCoupon,
  type AdminCouponCreate,
  type AdminCouponStatus,
  type AdminCouponUpdate,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';
import { formatListDate } from './product-list-format';
import { formatBdt } from './utils';

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const adminCouponKeys = {
  all: ['admin', 'coupons'] as const,
};

function parseOrThrow<T>(
  schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } },
  value: unknown,
  what: string,
): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new Error(`The server sent ${what} in an unexpected format.`);
}

export async function listAdminCoupons(): Promise<AdminCoupon[]> {
  const data = await adminApiFetch<unknown>('/admin/coupons');
  return parseOrThrow(AdminCouponListSchema, data, 'the coupon list').items;
}

export async function createAdminCoupon(input: AdminCouponCreate): Promise<AdminCoupon> {
  const data = await adminApiFetch<unknown>('/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return parseOrThrow(AdminCouponSchema, data, 'the coupon');
}

export async function updateAdminCoupon(
  id: string,
  input: AdminCouponUpdate,
): Promise<AdminCoupon> {
  const data = await adminApiFetch<unknown>(`/admin/coupons/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return parseOrThrow(AdminCouponSchema, data, 'the coupon');
}

export async function setAdminCouponActive(id: string, isActive: boolean): Promise<AdminCoupon> {
  const data = await adminApiFetch<unknown>(`/admin/coupons/${id}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
  return parseOrThrow(AdminCouponSchema, data, 'the coupon');
}

export async function deleteAdminCoupon(id: string): Promise<void> {
  await adminApiFetch<unknown>(`/admin/coupons/${id}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export const COUPON_STATUS_LABELS: Record<AdminCouponStatus, string> = {
  active: 'Active',
  scheduled: 'Scheduled',
  expired: 'Expired',
  used_up: 'Used up',
  inactive: 'Inactive',
};

export function formatCouponValue(coupon: AdminCoupon): string {
  if (coupon.discountType === 'fixed_amount') return formatBdt(coupon.discountValue);
  const percent = `${Number(coupon.discountValue.toFixed(2))}%`;
  return coupon.maxDiscountAmount !== null
    ? `${percent} (max ${formatBdt(coupon.maxDiscountAmount)})`
    : percent;
}

export function formatCouponValidity(coupon: AdminCoupon): string {
  const from = coupon.validFrom ? formatListDate(coupon.validFrom) : null;
  const until = coupon.validUntil ? formatListDate(coupon.validUntil) : null;
  if (from && until) return `${from} – ${until}`;
  if (until) return `Until ${until}`;
  if (from) return `From ${from}`;
  return 'No end date';
}

/** Table tabs; "ended" groups expired and used-up coupons. */
export type CouponTab = 'all' | 'active' | 'scheduled' | 'ended' | 'inactive';

export const COUPON_TABS: ReadonlyArray<{ id: CouponTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'ended', label: 'Ended' },
  { id: 'inactive', label: 'Inactive' },
];

const isEnded = (status: AdminCouponStatus) => status === 'expired' || status === 'used_up';

export function filterCoupons(
  items: readonly AdminCoupon[],
  search: string,
  tab: CouponTab,
): AdminCoupon[] {
  const needle = search.trim().toUpperCase();
  return items.filter((coupon) => {
    if (needle && !coupon.code.includes(needle)) return false;
    if (tab === 'all') return true;
    if (tab === 'ended') return isEnded(coupon.status);
    return coupon.status === tab;
  });
}

export interface CouponStats {
  total: number;
  active: number;
  scheduled: number;
  ended: number;
}

export function couponStats(items: readonly AdminCoupon[]): CouponStats {
  return {
    total: items.length,
    active: items.filter((c) => c.status === 'active').length,
    scheduled: items.filter((c) => c.status === 'scheduled').length,
    ended: items.filter((c) => isEnded(c.status)).length,
  };
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

/** `yyyy-mm-dd` -> start of that day in Bangladesh (UTC+6, no DST). */
export const dhakaDayStart = (date: string): string => `${date}T00:00:00+06:00`;
/** `yyyy-mm-dd` -> last second of that day in Bangladesh. */
export const dhakaDayEnd = (date: string): string => `${date}T23:59:59+06:00`;

const dhakaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Dhaka',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** ISO timestamp -> `yyyy-mm-dd` in Bangladesh, for a date input. */
export function isoToDhakaDate(iso: string | null): string {
  return iso ? dhakaDateFormatter.format(new Date(iso)) : '';
}

/** Text fields as typed; numbers are parsed on submit. */
export interface CouponFormValues {
  code: string;
  discountType: 'percentage' | 'fixed_amount';
  discountValue: string;
  minOrderAmount: string;
  maxDiscountAmount: string;
  usageLimit: string;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

export type CouponFormField = keyof CouponFormValues;

export const emptyCouponForm = (): CouponFormValues => ({
  code: '',
  discountType: 'percentage',
  discountValue: '',
  minOrderAmount: '',
  maxDiscountAmount: '',
  usageLimit: '',
  validFrom: '',
  validUntil: '',
  isActive: true,
});

export function couponToForm(coupon: AdminCoupon): CouponFormValues {
  const text = (value: number | null) => (value === null ? '' : String(value));
  return {
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: String(coupon.discountValue),
    minOrderAmount: coupon.minOrderAmount > 0 ? String(coupon.minOrderAmount) : '',
    maxDiscountAmount: text(coupon.maxDiscountAmount),
    usageLimit: text(coupon.usageLimit),
    validFrom: isoToDhakaDate(coupon.validFrom),
    validUntil: isoToDhakaDate(coupon.validUntil),
    isActive: coupon.isActive,
  };
}

export type CouponFormResult =
  | { ok: true; input: AdminCouponCreate }
  | { ok: false; errors: Partial<Record<CouponFormField, string>> };

const NUMBER_FIELDS = [
  'discountValue',
  'minOrderAmount',
  'maxDiscountAmount',
  'usageLimit',
] as const;

/** Parses the form with the same shared rules the API applies. */
export function couponFormToInput(form: CouponFormValues): CouponFormResult {
  const errors: Partial<Record<CouponFormField, string>> = {};
  const numbers: Partial<Record<(typeof NUMBER_FIELDS)[number], number | null>> = {};
  for (const field of NUMBER_FIELDS) {
    const raw = form[field].trim();
    if (raw === '') {
      numbers[field] = null;
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) errors[field] = 'Enter a number';
    else numbers[field] = value;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const parsed = AdminCouponCreateSchema.safeParse({
    code: form.code,
    discountType: form.discountType,
    discountValue: numbers.discountValue ?? undefined,
    minOrderAmount: numbers.minOrderAmount ?? 0,
    maxDiscountAmount:
      form.discountType === 'percentage' ? (numbers.maxDiscountAmount ?? null) : null,
    usageLimit: numbers.usageLimit ?? null,
    validFrom: form.validFrom ? dhakaDayStart(form.validFrom) : null,
    validUntil: form.validUntil ? dhakaDayEnd(form.validUntil) : null,
    isActive: form.isActive,
  });
  if (parsed.success) return { ok: true, input: parsed.data };

  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && field in form && !errors[field as CouponFormField]) {
      errors[field as CouponFormField] =
        field === 'discountValue' && form.discountValue.trim() === ''
          ? 'Enter the discount'
          : issue.message;
    }
  }
  return { ok: false, errors };
}
