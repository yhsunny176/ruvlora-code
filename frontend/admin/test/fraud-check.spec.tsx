import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminFraudCheck } from '@ruvlora/shared';
import { fraudBadge } from '@/lib/admin-fraud-check-client';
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
