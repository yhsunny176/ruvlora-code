import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminQueryProvider } from '@/lib/query-client';
import { BrandFormModal } from '@/components/brands/brand-form-modal';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/catalog/brands',
  useSearchParams: () => new URLSearchParams(),
}));

describe('Brands Management UI', () => {
  it('renders Brand Name, Slug, Brand Logo upload & gallery picker, and Active switch', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <BrandFormModal isOpen onClose={vi.fn()} onSaved={vi.fn()} />
      </AdminQueryProvider>,
    );

    expect(html).toContain('Add Fragrance House / Brand');
    expect(html).toContain('Brand Name');
    expect(html).toContain('URL Slug');
    expect(html).toContain('Brand Logo (Storefront Marquee)');
    expect(html).toContain('Select From Gallery');
    expect(html).toContain('Upload Logo');
    expect(html).toContain('Active on Storefront');
  });

  it('offers the shop category (Middle Eastern / Designer / Niche) for the brand', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <BrandFormModal isOpen onClose={vi.fn()} onSaved={vi.fn()} />
      </AdminQueryProvider>,
    );

    expect(html).toContain('Shop Category');
    expect(html).toContain('<option value="middle-eastern">Middle Eastern</option>');
    expect(html).toContain('<option value="designer">Designer</option>');
    expect(html).toContain('<option value="niche">Niche</option>');
  });

  it('renders live marquee preview when editing a brand with a logoUrl', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <BrandFormModal
          isOpen
          initialBrand={{
            id: 'brand-1',
            name: 'French Avenue',
            slug: 'french-avenue',
            logoUrl: 'https://pub-123.r2.dev/brands/french-avenue.svg',
            countryOfOrigin: 'UAE',
            category: 'middle-eastern',
            isActive: true,
          }}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />
      </AdminQueryProvider>,
    );

    expect(html).toContain('Edit Brand — French Avenue');
    expect(html).toContain('https://pub-123.r2.dev/brands/french-avenue.svg');
    expect(html).toContain('Save Changes');
    expect(html).toMatch(/<option value="middle-eastern" selected="">Middle Eastern<\/option>/);
  });
});
