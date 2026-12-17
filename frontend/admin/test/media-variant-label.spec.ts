import { describe, expect, it } from 'vitest';
import { buildVariantLabelMap, imageVariantLabel } from '@/components/products/tab-media';
import type { WorkspaceVariantItem } from '@/components/products/product-workspace-provider';

const variant = (v: Partial<WorkspaceVariantItem>) => v as WorkspaceVariantItem;

describe('media card variant label', () => {
  const labels = buildVariantLabelMap([
    variant({ id: 'v-main', sku: 'RL-100', variantType: 'full_presentation', volumeMl: 100 }),
    variant({ id: 'v-dec', sku: 'RL-D10', variantType: 'decant', volumeMl: 10 }),
    variant({ sku: 'RL-T50', variantType: 'tester_unit', volumeMl: 50 }),
  ]);

  it('labels an image linked by variant id', () => {
    expect(imageVariantLabel(labels, { variantId: 'v-dec' })).toBe('Decant · 10 ml');
  });

  it('falls back to the sku for unsaved variants', () => {
    expect(imageVariantLabel(labels, { variantId: '', variantSku: 'RL-T50' })).toMatch(/· 50 ml$/);
  });

  it('shows "All variants" for unlinked images', () => {
    expect(imageVariantLabel(labels, { variantId: '' })).toBe('All variants');
  });

  it('shows "All variants" when the linked variant is gone', () => {
    expect(imageVariantLabel(labels, { variantId: 'deleted' })).toBe('All variants');
  });
});
