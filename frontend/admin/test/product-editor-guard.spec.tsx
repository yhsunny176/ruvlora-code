import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import type * as ReactQuery from '@tanstack/react-query';
import { AdminQueryProvider } from '@/lib/query-client';
import { ProductEditorShell } from '@/components/products/product-editor-shell';
import { leavesEditor } from '@/components/products/product-workspace-provider';
import type { AdminProductRecord } from '@/lib/admin-products-client';
import EditProductWorkspaceLayout from '@/app/(dashboard)/products/[id]/layout';

const query = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof ReactQuery>()),
  useQuery: () => query.current,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ id: 'p1' }),
  usePathname: () => '/products/p1/pricing',
}));

vi.mock('@/lib/use-admin-session', () => ({ useCan: () => true }));

const product = {
  id: 'p1',
  brandId: 'b1',
  name: 'Khamrah Qahwa',
  slug: 'khamrah-qahwa',
  concentration: 'EDP',
  gender: 'unisex',
  tags: [],
  seasons: [],
  features: [],
  isActive: false,
  stockStatus: 'in_stock',
  basePrice: '4500.00',
  notes: [],
  variants: [],
  images: [],
  faqs: [],
  relatedProducts: [],
} as unknown as AdminProductRecord;

function renderLayout(): string {
  return renderToStaticMarkup(
    <AdminQueryProvider>
      <EditProductWorkspaceLayout>
        <p>TAB-BODY</p>
      </EditProductWorkspaceLayout>
    </AdminQueryProvider>,
  );
}

describe('product editor layout (F-26)', () => {
  it('keeps the editor when a background refetch fails', () => {
    query.current = { isLoading: false, isError: true, error: new Error('down'), data: product };
    const html = renderLayout();
    expect(html).toContain('TAB-BODY');
    expect(html).not.toContain('Unable to load fragrance record');
  });

  it('shows the error card when there is no product at all', () => {
    query.current = { isLoading: false, isError: true, error: new Error('down'), data: undefined };
    expect(renderLayout()).toContain('Unable to load fragrance record');
  });
});

describe('product editor shell (F-27)', () => {
  it('disables every field while saving', () => {
    const html = renderToStaticMarkup(
      <ProductEditorShell productId="p1" activeTab="pricing" isSaving>
        <input name="price" />
      </ProductEditorShell>,
    );
    expect(html).toMatch(/<fieldset[^>]*disabled/);
  });

  it('leaves fields enabled otherwise', () => {
    const html = renderToStaticMarkup(
      <ProductEditorShell productId="p1" activeTab="pricing">
        <input name="price" />
      </ProductEditorShell>,
    );
    expect(html).not.toMatch(/<fieldset[^>]*disabled/);
  });
});

describe('leavesEditor (F-28)', () => {
  const origin = 'https://admin.ruvlora.com';

  it('treats other editor tabs as staying', () => {
    expect(leavesEditor(`${origin}/products/p1/media`, origin, 'p1')).toBe(false);
    expect(leavesEditor(`${origin}/products/new`, origin, undefined)).toBe(false);
  });

  it('flags other admin pages', () => {
    expect(leavesEditor(`${origin}/orders`, origin, 'p1')).toBe(true);
    expect(leavesEditor(`${origin}/products`, origin, 'p1')).toBe(true);
    expect(leavesEditor(`${origin}/products/p10/information`, origin, 'p1')).toBe(true);
    expect(leavesEditor(`${origin}/products`, origin, undefined)).toBe(true);
  });

  it('ignores other sites (beforeunload covers them)', () => {
    expect(leavesEditor('https://ruvlora.com/product/x', origin, 'p1')).toBe(false);
  });
});
