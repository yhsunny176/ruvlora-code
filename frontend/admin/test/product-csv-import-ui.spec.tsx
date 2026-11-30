import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ProductWorkspaceDraft } from '@ruvlora/shared';

const { bulkImportAdminProducts } = vi.hoisted(() => ({ bulkImportAdminProducts: vi.fn() }));
vi.mock('@/lib/admin-products-client', () => ({
  bulkImportAdminProducts,
  listBrands: vi.fn(),
}));

const { importInChunks, ProductCsvImportActions } =
  await import('@/components/products/import/product-csv-import');

const drafts = (count: number): ProductWorkspaceDraft[] =>
  Array.from({ length: count }, (_, i) => ({ name: `Perfume ${i}` }) as ProductWorkspaceDraft);

describe('importInChunks', () => {
  beforeEach(() => {
    bulkImportAdminProducts.mockReset();
  });

  it('sends at most 50 products per request and reports progress', async () => {
    bulkImportAdminProducts.mockImplementation(async (chunk: ProductWorkspaceDraft[]) => ({
      created: chunk.map((d, index) => ({ index, id: 'x', name: d.name, slug: 's' })),
      failed: [],
    }));
    const progress: number[] = [];

    const outcome = await importInChunks(drafts(120), (done) => progress.push(done));

    expect(bulkImportAdminProducts.mock.calls.map(([chunk]) => chunk.length)).toEqual([50, 50, 20]);
    expect(progress).toEqual([50, 100, 120]);
    expect(outcome).toEqual({ created: 120, failed: [] });
  });

  it('keeps going after a failed request and marks only that chunk as failed', async () => {
    bulkImportAdminProducts.mockRejectedValueOnce(new Error('Network down')).mockResolvedValueOnce({
      created: [],
      failed: [{ index: 0, name: 'Perfume 50', error: 'SKU already exists: X' }],
    });

    const outcome = await importInChunks(drafts(51), () => undefined);

    expect(outcome.created).toBe(0);
    expect(outcome.failed).toHaveLength(51);
    expect(outcome.failed[0]).toEqual({ name: 'Perfume 0', error: 'Network down' });
    expect(outcome.failed[50]).toEqual({ name: 'Perfume 50', error: 'SKU already exists: X' });
  });
});

describe('ProductCsvImportActions', () => {
  it('renders the example download link and the upload button', () => {
    const html = renderToStaticMarkup(<ProductCsvImportActions />);
    expect(html).toContain('href="/templates/ruvlora-product-import-template.csv"');
    expect(html).toContain('download=""');
    expect(html).toContain('Download Example CSV');
    expect(html).toContain('Bulk Upload CSV');
  });
});
