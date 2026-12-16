import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { createInitialWorkspaceState } from '@/components/products/product-workspace-provider';

vi.mock('@/lib/use-admin-session', () => ({ useCan: () => true }));

let state = createInitialWorkspaceState();
vi.mock('@/components/products/product-workspace-provider', async (orig) => ({
  ...(await orig<object>()),
  useProductWorkspace: () => ({
    state,
    isReadOnly: false,
    isSaving: false,
    savingIntent: null,
    updateState: () => {},
    resetFields: () => {},
    saveDraft: () => {},
    goToTab: () => {},
  }),
}));

const { TabPricing } = await import('@/components/products/tab-pricing');

const render = (basePrice: string, discountType: 'flat' | 'percentage', discountValue: string) => {
  state = { ...createInitialWorkspaceState(), basePrice, discountType, discountValue };
  return renderToStaticMarkup(<TabPricing />);
};

describe('TabPricing discount guard (F-22)', () => {
  it('flags a flat discount at or above the selling price', () => {
    const html = render('500', 'flat', '500');
    expect(html).toContain('id="base-discount-error"');
    expect(html).toContain('Flat discount must be below the selling price');
    expect(html).toContain('aria-invalid="true"');
  });

  it('flags a percentage of 100 or more', () => {
    expect(render('500', 'percentage', '100')).toContain('below 100%');
  });

  it('shows nothing for a discount that leaves a price', () => {
    expect(render('500', 'flat', '499')).not.toContain('base-discount-error');
  });
});
