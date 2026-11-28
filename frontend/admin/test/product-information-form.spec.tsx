import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminQueryProvider } from '@/lib/query-client';
import { ProductEditorShell } from '@/components/products/product-editor-shell';
import { ProductInformationForm } from '@/components/products/product-information-form';
import {
  createAdminProductInformation,
  slugifyText,
  updateAdminProductInformation,
} from '@/lib/admin-products-client';

const mockUseAdminSession = vi.fn(() => ({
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
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/products/new',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/use-admin-session', () => ({
  useAdminSession: () => mockUseAdminSession(),
}));

describe('Product Information Screen-1 & 6-Tab Editor Shell', () => {
  it('converts perfume titles into clean kebab-case URL slugs', () => {
    expect(slugifyText("Liquid Brun — French Avenue's Winter EDP!")).toBe(
      'liquid-brun-french-avenues-winter-edp',
    );
  });

  it('keeps all 6 tabs unlocked in both create mode and edit mode', () => {
    const createHtml = renderToStaticMarkup(
      <ProductEditorShell activeTab="information" onTabSelect={vi.fn()}>
        <div>Form Slot</div>
      </ProductEditorShell>,
    );

    expect(createHtml).toContain('Add Product');
    expect(createHtml).toContain('Product Information');
    expect(createHtml).toContain('Pricing &amp; SEO');
    expect(createHtml).toContain('Add Variants');
    expect(createHtml).toContain('Media');
    expect(createHtml).toContain('FAQ');
    expect(createHtml).toContain('Related Products');
    expect(createHtml).not.toContain('aria-disabled="true"');

    const editHtml = renderToStaticMarkup(
      <ProductEditorShell
        productId="123e4567-e89b-12d3-a456-426614174000"
        productName="Liquid Brun EDP"
        productSlug="liquid-brun-edp"
        isActive
        activeTab="information"
      >
        <div>Form Slot</div>
      </ProductEditorShell>,
    );

    expect(editHtml).toContain('Liquid Brun EDP');
    expect(editHtml).toContain('Published');
    expect(editHtml).toContain('href="/products/123e4567-e89b-12d3-a456-426614174000/pricing-seo"');
    expect(editHtml).toContain('href="/products/123e4567-e89b-12d3-a456-426614174000/variants"');
    expect(editHtml).not.toContain('aria-disabled="true"');
  });

  it('renders required storefront fragrance fields and omits unused fields', () => {
    mockUseAdminSession.mockReturnValueOnce({
      admin: {
        id: 'owner-1',
        email: 'owner@ruvlora.com',
        fullName: 'Ruvlora Owner',
        role: 'owner',
        mfaVerified: true,
        mfaEnrolledAt: null,
      },
      role: 'owner',
      isLoading: false,
      isReadOnly: false,
      isPreviewMode: false,
    });

    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <ProductInformationForm mode="create" />
      </AdminQueryProvider>,
    );

    expect(html).toContain('Product Name');
    expect(html).toContain('Edit slug');
    expect(html).toContain('Brand');
    expect(html).toContain('Concentration');
    expect(html).toContain('Gender');
    expect(html).toContain('Scent Family');
    expect(html).toContain('Longevity');
    expect(html).toContain('Best Season');
    expect(html).toContain('Tags');
    expect(html).toContain('Stock Status');
    expect(html).toContain('Short Description');
    expect(html).toContain('Long Description');
    expect(html).toContain('Features');
    expect(html).toContain('Fragrance Notes');
    expect(html).toContain('Clear All');
    expect(html).toContain('>Save<');
    expect(html).toContain('>Next<');

    // Non-storefront fields must be excluded
    expect(html).not.toContain('Sillage');
    expect(html).not.toContain('Perfumer');
    expect(html).not.toContain('Release Year');
    expect(html).not.toContain('Occasions');
  });

  it('hides mutation actions in read-only mode for staff', () => {
    mockUseAdminSession.mockReturnValueOnce({
      admin: {
        id: 'staff-1',
        email: 'staff@ruvlora.com',
        fullName: 'Desk Staff',
        role: 'staff' as unknown as 'owner',
        mfaVerified: true,
        mfaEnrolledAt: null,
      },
      role: 'staff' as unknown as 'owner',
      isLoading: false,
      isReadOnly: true,
      isPreviewMode: false,
    });

    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <ProductInformationForm mode="create" />
      </AdminQueryProvider>,
    );

    expect(html).toContain('Read-only (Staff)');
    expect(html).not.toContain('>Next<');
    expect(html).not.toContain('Clear All');
  });

  it('submits create and update requests to /admin/products endpoints', async () => {
    const fetchSpy = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ id: 'prod-1', name: 'Liquid Brun' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    try {
      const payload = {
        brandId: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Liquid Brun',
        slug: 'liquid-brun',
        concentration: 'EDP' as const,
        gender: 'unisex' as const,
        scentFamily: 'Gourmand' as const,
        longevity: 'long_lasting' as const,
        seasons: ['Winter' as const],
        shortDescription: 'Warm bourbon vanilla luxury scent for winter evenings.',
        descriptionJson: { type: 'doc', content: [{ type: 'paragraph' }] },
        features: ['100% Authentic Sealed Bottle'],
        tags: ['Winter'],
        stockStatus: 'in_stock' as const,
        isActive: true,
        isFeatured: false,
        isNewArrival: false,
        basePrice: 0,
        notes: [{ noteId: '123e4567-e89b-12d3-a456-426614174010', noteType: 'top' as const }],
      };

      await createAdminProductInformation(payload);
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/admin/products'),
        expect.objectContaining({ method: 'POST' }),
      );

      await updateAdminProductInformation('prod-1', { name: 'Liquid Brun Reserve' });
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/admin/products/prod-1'),
        expect.objectContaining({ method: 'PATCH' }),
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
