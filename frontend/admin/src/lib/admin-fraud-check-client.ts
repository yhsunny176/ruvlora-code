import {
  AdminFraudCheckSchema,
  FraudCheckSettingsSchema,
  FraudCheckSettingsViewSchema,
  type AdminFraudCheck,
  type FraudCheckSettingsView,
  type FraudCheckSettings,
  type FraudRisk,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export interface FraudBadge {
  label: string;
  chip: string;
  dot: string;
}

const RISK: Record<FraudRisk, { label: string; chip: string; dot: string }> = {
  safe: {
    label: 'Safe',
    chip: 'bg-status-success-bg text-status-success-ink',
    dot: 'bg-status-success-ink',
  },
  medium: {
    label: 'Medium',
    chip: 'bg-status-warning-bg text-status-warning-ink',
    dot: 'bg-btn-yellow',
  },
  high: { label: 'High', chip: 'bg-status-danger-bg text-status-danger-ink', dot: 'bg-btn-red' },
  new: { label: 'New', chip: 'bg-status-info-bg text-status-info-ink', dot: 'bg-btn-blue' },
};

const GRAY = { chip: 'bg-btn-gray text-walnut', dot: 'bg-muted' };

/**
 * Badge for a courier check: `Safe 96%`, `High 30%`, `New`, `Checking…`, `Check failed`,
 * `Not checked` (no row). A disabled check has no badge.
 */
export function fraudBadge(check: AdminFraudCheck | null | undefined): FraudBadge | null {
  if (!check) return { label: 'Not checked', ...GRAY };
  switch (check.status) {
    case 'disabled':
      return null;
    case 'pending':
      return { label: 'Checking…', ...GRAY };
    case 'failed':
      return { label: 'Check failed', chip: RISK.medium.chip, dot: RISK.medium.dot };
    case 'done': {
      const tone = RISK[check.risk ?? 'new'];
      const showRate = check.risk !== 'new' && check.successRate !== null;
      return {
        ...tone,
        label: showRate ? `${tone.label} ${Math.round(check.successRate!)}%` : tone.label,
      };
    }
  }
}

/** "Check again": runs the courier check now. The API answers 429 within a minute of the last one. */
export async function recheckFraud(orderId: string): Promise<AdminFraudCheck> {
  const data = await adminApiFetch<unknown>(
    `/admin/orders/${encodeURIComponent(orderId)}/fraud-check`,
    { method: 'POST' },
  );
  const parsed = AdminFraudCheckSchema.safeParse(data);
  if (!parsed.success)
    throw new Error('The server sent the courier check in an unexpected format.');
  return parsed.data;
}

/** Fraud Checker page: courier history for any phone; free when an order checked it in 24 h. */
export async function lookupFraud(phone: string): Promise<AdminFraudCheck> {
  const data = await adminApiFetch<unknown>('/admin/fraud-check/lookup', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
  const parsed = AdminFraudCheckSchema.safeParse(data);
  if (!parsed.success)
    throw new Error('The server sent the courier check in an unexpected format.');
  return parsed.data;
}

/** `just now`, `5 min ago`, `3 h ago`, `2 days ago`. */
export function checkedAgo(iso: string, now: number = Date.now()): string {
  const min = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

export const fraudCheckSettingsKey = ['admin', 'fraud-check', 'settings'] as const;

/** Thresholds, whether the SmartPOS key is set and today's quota (owner, manager). */
export async function getFraudCheckSettings(): Promise<FraudCheckSettingsView> {
  const parsed = FraudCheckSettingsViewSchema.safeParse(
    await adminApiFetch<unknown>('/admin/fraud-check/settings'),
  );
  if (!parsed.success) throw new Error('The server sent the settings in an unexpected format.');
  return parsed.data;
}

/** Owner only. Stored checks re-label on the next read; no provider calls. */
export async function saveFraudCheckSettings(
  settings: FraudCheckSettings,
): Promise<FraudCheckSettings> {
  const parsed = FraudCheckSettingsSchema.safeParse(
    await adminApiFetch<unknown>('/admin/fraud-check/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  );
  if (!parsed.success) throw new Error('The server sent the settings in an unexpected format.');
  return parsed.data;
}

export type SettingsForm = Record<keyof FraudCheckSettings, string>;

/** Form strings -> settings, or one error per field. Empty or non-numeric input is an error. */
export function parseSettingsForm(
  form: SettingsForm,
): { ok: true; settings: FraudCheckSettings } | { ok: false; errors: Partial<SettingsForm> } {
  const toNumber = (v: string) => (v.trim() === '' ? NaN : Number(v));
  const parsed = FraudCheckSettingsSchema.safeParse({
    safeFrom: toNumber(form.safeFrom),
    highBelow: toNumber(form.highBelow),
    minParcels: toNumber(form.minParcels),
  });
  if (parsed.success) return { ok: true, settings: parsed.data };
  const errors: Partial<SettingsForm> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof SettingsForm;
    errors[key] ??= issue.code === 'invalid_type' ? 'Enter a whole number' : issue.message;
  }
  return { ok: false, errors };
}
