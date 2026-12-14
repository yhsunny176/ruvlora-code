import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminFraudCheck } from '@ruvlora/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AdminOrderDetail } from '@ruvlora/shared';
import {
  checkedAgo,
  fraudBadge,
  fraudCheckSettingsKey,
  parseSettingsForm,
} from '@/lib/admin-fraud-check-client';
import { CourierCheckSettings } from '@/components/customers/courier-check-settings';

const session = vi.hoisted(() => ({ role: 'owner' as 'owner' | 'manager', canRecheck: true }));
vi.mock('@/lib/use-admin-session', () => ({
  useAdminSession: () => ({ role: session.role }),
  useCan: () => session.canRecheck,
}));
import { FraudCheckCard } from '@/components/orders/fraud-check-card';
import { FraudCheckBadge } from '@/components/orders/fraud-check-badge';

const done = (over: Partial<AdminFraudCheck>): AdminFraudCheck => ({
  status: 'done',
  risk: 'safe',
  provider: 'smartpos',
  totalParcels: 25,
  delivered: 24,
  returned: 1,
  successRate: 96,
  reports: 0,
  checkedAt: '2026-12-08T04:00:00.000Z',
  error: null,
  ...over,
});

describe('fraudBadge', () => {
  it.each([
    [done({}), 'Safe 96%'],
    [done({ risk: 'medium', successRate: 64.4 }), 'Medium 64%'],
    [done({ risk: 'high', successRate: 29.6 }), 'High 30%'],
    [done({ risk: 'high', successRate: null, reports: 2 }), 'High'],
    [done({ risk: 'new', successRate: 100, totalParcels: 1 }), 'New'],
    [done({ status: 'pending', risk: null }), 'Checking…'],
    [done({ status: 'failed', risk: null, error: 'Timed out' }), 'Check failed'],
    [null, 'Not checked'],
  ])('labels %# as %s with a colour', (check, label) => {
    const badge = fraudBadge(check);
    expect(badge?.label).toBe(label);
    expect(badge?.chip).toBeTruthy();
    expect(badge?.dot).toBeTruthy();
  });

  it('gives a disabled check no badge', () => {
    expect(fraudBadge(done({ status: 'disabled', risk: null }))).toBeNull();
  });
});

describe('FraudCheckBadge', () => {
  it('renders the label', () => {
    expect(renderToStaticMarkup(<FraudCheckBadge check={done({})} />)).toContain('Safe 96%');
  });

  it('renders nothing for no check or a disabled one', () => {
    expect(renderToStaticMarkup(<FraudCheckBadge check={null} />)).toBe('');
    expect(renderToStaticMarkup(<FraudCheckBadge check={undefined} />)).toBe('');
    expect(
      renderToStaticMarkup(<FraudCheckBadge check={done({ status: 'disabled', risk: null })} />),
    ).toBe('');
  });
});

describe('checkedAgo', () => {
  const now = Date.parse('2026-12-08T10:00:00.000Z');
  it.each([
    ['2026-12-08T09:59:30.000Z', 'just now'],
    ['2026-12-08T09:55:00.000Z', '5 min ago'],
    ['2026-12-08T07:00:00.000Z', '3 h ago'],
    ['2026-12-07T09:00:00.000Z', '1 day ago'],
    ['2026-12-05T09:00:00.000Z', '3 days ago'],
  ])('%s -> %s', (iso, label) => expect(checkedAgo(iso, now)).toBe(label));
});

describe('FraudCheckCard', () => {
  const render = (fraudCheck: AdminFraudCheck | null) =>
    renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <FraudCheckCard order={{ id: 'o1', fraudCheck } as AdminOrderDetail} />
      </QueryClientProvider>,
    );

  it('shows the rate, counts, couriers and source when done', () => {
    const html = render(
      done({ couriers: [{ name: 'Pathao', total: 25, delivered: 24, returned: 1 }] }),
    );
    expect(html).toContain('96%');
    expect(html).toContain('Safe 96%');
    expect(html).toContain('Pathao');
    expect(html).toContain('via SmartPOS');
    expect(html).toContain('Check again');
  });

  it('shows fraud reports', () => {
    expect(render(done({ risk: 'high', reports: 2 }))).toContain('2 fraud reports');
  });

  it('disables the button while checking', () => {
    const html = render(done({ status: 'pending', risk: null, checkedAt: null }));
    expect(html).toContain('Checking the courier history');
    expect(html).toMatch(/<button[^>]*disabled/);
  });

  it('shows the failure reason', () => {
    expect(render(done({ status: 'failed', risk: null, error: 'Timed out' }))).toContain(
      'Check failed: Timed out',
    );
  });

  it('says the check is off without a button when disabled', () => {
    const html = render(done({ status: 'disabled', risk: null, checkedAt: null }));
    expect(html).toContain('Courier check is off');
    expect(html).not.toContain('<button');
  });

  it('offers Check now when the order has no check', () => {
    const html = render(null);
    expect(html).toContain('not been checked yet');
    expect(html).toContain('Check now');
  });

  it('hides the button without fraudCheck.order but still shows the result', () => {
    session.canRecheck = false;
    try {
      const html = render(done({}));
      expect(html).toContain('Safe 96%');
      expect(html).not.toContain('<button');
    } finally {
      session.canRecheck = true;
    }
  });
});

describe('parseSettingsForm', () => {
  it('turns valid strings into settings', () => {
    expect(parseSettingsForm({ safeFrom: '85', highBelow: '40', minParcels: '0' })).toEqual({
      ok: true,
      settings: { safeFrom: 85, highBelow: 40, minParcels: 0 },
    });
  });

  it('gives one error per bad field', () => {
    const r = parseSettingsForm({ safeFrom: '', highBelow: '50', minParcels: '21' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.safeFrom).toBe('Enter a whole number');
    expect(r.errors.minParcels).toBeTruthy();
    expect(r.errors.highBelow).toBeUndefined();
  });

  it('rejects a high-risk limit at or above the safe limit', () => {
    const r = parseSettingsForm({ safeFrom: '60', highBelow: '60', minParcels: '3' });
    expect(r.ok ? null : r.errors.highBelow).toBe(
      'The high-risk limit must be below the safe limit',
    );
  });
});

describe('CourierCheckSettings', () => {
  const render = (role: 'owner' | 'manager') => {
    session.role = role;
    const client = new QueryClient();
    client.setQueryData(fraudCheckSettingsKey, {
      settings: { safeFrom: 80, highBelow: 50, minParcels: 3 },
      configured: { smartpos: true },
      quota: { period: 'day', total: 20, used: 5, remaining: 15, resetsAt: null },
    });
    return renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <CourierCheckSettings />
      </QueryClientProvider>,
    );
  };

  it('lets the owner edit and save', () => {
    const html = render('owner');
    expect(html).toContain('Configured');
    expect(html).toContain('15 of 20');
    expect(html).toContain('Save');
    expect(html).not.toMatch(/<fieldset[^>]*disabled/);
  });

  it('shows the manager read-only values without Save', () => {
    const html = render('manager');
    expect(html).toContain('value="80"');
    expect(html).not.toContain('>Save<');
    expect(html).toMatch(/<fieldset[^>]*disabled/);
    expect(html).toContain('Only the owner');
  });
});
