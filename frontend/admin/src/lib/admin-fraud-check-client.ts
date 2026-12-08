import type { AdminFraudCheck, FraudRisk } from '@ruvlora/shared';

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
