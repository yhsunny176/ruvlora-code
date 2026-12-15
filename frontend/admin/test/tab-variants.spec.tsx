import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminQueryProvider } from '@/lib/query-client';
import {
  ProductWorkspaceProvider,
  createInitialWorkspaceState,
  getMainVariantSaveIssue,
  validateWorkspaceForPublish,
} from '@/components/products/product-workspace-provider';
import { TabVariants } from '@/components/products/tab-variants';
import {
  VARIANT_TYPE_CONFIG,
  buildSuggestedVariantSku,
  computeNetVariantPrice,
  formatDefaultVariantName,
} from '@/components/products/variants/variant-types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/products/new',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/use-admin-session', () => ({
  useCan: () => true,
  useAdminSession: () => ({
    admin: {
      id: 'owner-1',
      email: 'owner@ruvlora.com',
      fullName: 'Ruvlora Owner',
      role: 'owner' as const,
      mfaVerified: true,
      mfaEnrolledAt: null,
    },
    role: 'owner' as const,
    isLoading: false,
    isReadOnly: false,
    isPreviewMode: false,
  }),
}));

describe('Product Variants (Full Presentation, Tester Unit, Decant)', () => {
  it('defines distinct bottle/vial sizes and SKU codes for all 3 variant formats', () => {
    expect(VARIANT_TYPE_CONFIG.full_presentation.sizes).toContain(100);
    expect(VARIANT_TYPE_CONFIG.tester_unit.sizes).toContain(100);
    expect(VARIANT_TYPE_CONFIG.decant.sizes).toEqual([15, 20, 25, 30]);
    expect(VARIANT_TYPE_CONFIG.decant.sizes).toContain(VARIANT_TYPE_CONFIG.decant.defaultSize);

    expect(buildSuggestedVariantSku('Liquid Brun', 'FA-LB', 'EDP', 'full_presentation', 100)).toBe(
      'FA-LB-EDP-FP-100',
    );
    expect(buildSuggestedVariantSku('Liquid Brun', 'FA-LB', 'EDP', 'tester_unit', 100)).toBe(
      'FA-LB-EDP-TU-100',
    );
    expect(buildSuggestedVariantSku('Liquid Brun', 'FA-LB', 'EDP', 'decant', 10)).toBe(
      'FA-LB-EDP-DC-10',
    );

    expect(formatDefaultVariantName('tester_unit', 100)).toBe('Tester Unit — 100 ml');
    expect(computeNetVariantPrice(4000, 'percentage', 10)).toBe(3600);
    expect(computeNetVariantPrice(4000, 'flat', 500)).toBe(3500);
  });

  it('renders all 3 variant format cards and publish requirement badge in TabVariants', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <ProductWorkspaceProvider activeTab="variants">
          <TabVariants />
        </ProductWorkspaceProvider>
      </AdminQueryProvider>,
    );

    expect(html).toContain('Full Presentation');
    expect(html).toContain('Tester Unit');
    expect(html).toContain('Decant');
    expect(html).not.toContain('At least 1 variant required to publish');
    expect(html).toContain('Set a bottle size to create the main variant');
    expect(html).toContain('Variants (0)');
  });

  it('requires at least one variant before allowing publish', () => {
    const base = createInitialWorkspaceState();
    const errorsWithoutVariant = validateWorkspaceForPublish(base);
    const variantGroup = errorsWithoutVariant.find((g) => g.tabId === 'variants');
    expect(variantGroup?.messages[0]).toContain('Full Presentation, Tester Unit, or Decant');

    const withDecantVariant = {
      ...base,
      variants: [
        {
          localId: 'decant-10',
          variantType: 'decant' as const,
          variantName: 'Decant — 10 ml',
          sku: 'FA-LB-EDP-DC-10',
          volumeMl: 10,
          purchasePrice: '350',
          price: '650',
          discountType: 'flat' as const,
          discountValue: '',
          stockQuantity: '25',
          lowStockThreshold: '5',
          isActive: true,
        },
      ],
    };
    const errorsWithVariant = validateWorkspaceForPublish(withDecantVariant);
    expect(errorsWithVariant.find((g) => g.tabId === 'variants')).toBeUndefined();
  });
});

describe('main variant save guard', () => {
  it('warns when a new product has no bottle size', () => {
    const state = createInitialWorkspaceState();
    expect(getMainVariantSaveIssue(state)).toBe('missing');
  });

  it('blocks clearing the bottle size once a main variant is persisted', () => {
    const state = { ...createInitialWorkspaceState(), mainVariantId: 'v-1', mainVolumeMl: '' };
    expect(getMainVariantSaveIssue(state)).toBe('would-delete');
  });

  it('reports no issue when a valid bottle size is set', () => {
    const state = { ...createInitialWorkspaceState(), mainVolumeMl: '100' };
    expect(getMainVariantSaveIssue(state)).toBeNull();
  });
});
