import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminCoupon } from '@ruvlora/shared';
import { CouponsTable } from '@/components/coupons/coupons-table';

const held = vi.hoisted(() => ({ keys: new Set<string>() }));
vi.mock('@/lib/use-admin-session', () => ({ useCan: (key: string) => held.keys.has(key) }));
beforeEach(() => {
  held.keys = new Set(['coupons.view', 'coupons.edit']);
});

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const coupon = (overrides: Partial<AdminCoupon> = {}): AdminCoupon => ({
  id: '123e4567-e89b-12d3-a456-426614174005',
  code: 'EID10',
  discountType: 'percentage',
  discountValue: 10,
  minOrderAmount: 1000,
  maxDiscountAmount: null,
  usageLimit: 50,
  usageCount: 0,
  validFrom: null,
  validUntil: '2026-12-31T17:59:59.000Z',
  isActive: true,
  status: 'active',
  createdAt: '2026-11-01T00:00:00.000Z',
  ...overrides,
});

const render = (items: AdminCoupon[]) =>
  renderToStaticMarkup(
    <CouponsTable
      items={items}
      pendingIds={new Set()}
      onEdit={() => undefined}
      onDelete={() => undefined}
      onToggleActive={() => undefined}
    />,
  );

describe('CouponsTable', () => {
  it('shows code, value, minimum, usage, validity and status', () => {
    const out = text(render([coupon()]));
    expect(out).toContain('EID10');
    expect(out).toContain('10%');
    expect(out).toContain('৳1,000');
    expect(out).toContain('0 / 50');
    expect(out).toContain('Until 31/12/26');
    expect(out).toContain('Active');
  });

  it('labels expired and inactive coupons clearly and shows unlimited usage', () => {
    const out = text(
      render([
        coupon({ id: 'a', code: 'OLD', status: 'expired', usageLimit: null }),
        coupon({ id: 'b', code: 'OFF', status: 'inactive', isActive: false }),
      ]),
    );
    expect(out).toContain('Expired');
    expect(out).toContain('Inactive');
    expect(out).toContain('/ ∞');
  });

  it('disables delete for a used coupon and points to deactivating it', () => {
    const html = render([coupon({ usageCount: 2 })]);
    expect(html).toMatch(
      /<button[^>]*disabled=""[^>]*aria-label="EID10 has been used[^"]*deactivate it instead"/,
    );
    expect(render([coupon()])).toContain('aria-label="Delete EID10"');
  });

  it('shows no edit, delete or toggle to a view-only key', () => {
    held.keys = new Set(['coupons.view']);
    const html = render([coupon()]);
    expect(html).not.toContain('Edit EID10');
    expect(html).not.toContain('Delete EID10');
    expect(html).not.toMatch(/<button[^>]*>EID10<\/button>/);
    expect(html).toMatch(
      /<button[^>]*role="switch"[^>]*disabled=""|<button[^>]*disabled=""[^>]*role="switch"/,
    );
    expect(text(html)).toContain('EID10');
  });
});
