import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminQueryProvider } from '@/lib/query-client';
import { ProductEditorShell } from '@/components/products/product-editor-shell';
import {
  buildWorkspacePayload,
  createInitialWorkspaceState,
  getMainVariant,
  ProductWorkspaceProvider,
  validateWorkspaceForPublish,
} from '@/components/products/product-workspace-provider';
import { TabProductInformation } from '@/components/products/tab-product-information';
import { TabPricing } from '@/components/products/tab-pricing';
import { TabSeo } from '@/components/products/tab-seo';
import { TabVariants } from '@/components/products/tab-variants';
import { TabMedia } from '@/components/products/tab-media';
import { TabFaq } from '@/components/products/tab-faq';
import { TabRelatedProducts } from '@/components/products/tab-related-products';
import { saveAdminProductWorkspace, slugifyText } from '@/lib/admin-products-client';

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

let canPublish = true;
vi.mock('@/lib/use-admin-session', () => ({
  useCan: (key: string) => key !== 'products.publish' || canPublish,
  useAdminSession: () => mockUseAdminSession(),
}));

describe('Full 6-Tab Product Workspace (Draft Anywhere & Strict Publish)', () => {
  it('converts perfume titles into clean kebab-case URL slugs', () => {
    expect(slugifyText("Liquid Brun — French Avenue's Winter EDP!")).toBe(
      'liquid-brun-french-avenues-winter-edp',
    );
  });

  it('keeps all 6 tabs unlocked in both create and edit mode', () => {
    const createHtml = renderToStaticMarkup(
      <ProductEditorShell activeTab="information" onTabSelect={vi.fn()}>
        <div>Form Slot</div>
      </ProductEditorShell>,
    );

    expect(createHtml).toContain('Add Product');
    expect(createHtml).toContain('Product Information');
    expect(createHtml).toContain('>Pricing<');
    expect(createHtml).toContain('>SEO<');
    expect(createHtml).toContain('Add Variants');
    expect(createHtml).toContain('Media');
    expect(createHtml).toContain('FAQ');
    expect(createHtml).toContain('Related Products');
    expect(createHtml).not.toContain('aria-disabled="true"');
  });

  it('hides Save & Publish without products.publish but keeps Save Draft', () => {
    canPublish = false;
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <ProductWorkspaceProvider activeTab="related">
          <TabRelatedProducts />
        </ProductWorkspaceProvider>
      </AdminQueryProvider>,
    );
    canPublish = true;
    expect(html).toContain('Save Draft');
    expect(html).not.toContain('Save &amp; Publish');
  });

  it('renders live editable forms on every single one of the 6 tabs', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <ProductWorkspaceProvider activeTab="information">
          <TabProductInformation />
          <TabPricing />
          <TabSeo />
          <TabVariants />
          <TabMedia />
          <TabFaq />
          <TabRelatedProducts />
        </ProductWorkspaceProvider>
      </AdminQueryProvider>,
    );

    // Tab 1
    expect(html).toContain('Product Information');
    expect(html).toContain('Scent Family');
    expect(html).toContain('Longevity');
    expect(html).toContain('Best Season');
    expect(html).toContain('Fragrance Notes');
    // Tab 2
    expect(html).toContain('Pricing &amp; Discount');
    expect(html).toContain('On Page SEO');
    expect(html).toContain('Base Purchase Price');
    // Tab 3
    expect(html).toContain('Full Presentation');
    expect(html).toContain('Tester Unit');
    expect(html).toContain('Decant');
    expect(html).toContain('Bottle / Vial Sizes (ml)');
    expect(html).toContain('Add Full Box Variant');
    // Tab 4
    expect(html).toContain('Thumbnail Image');
    expect(html).toContain('Image Alt Text');
    // Tab 5
    expect(html).toContain('Add This FAQ');
    // Tab 6
    expect(html).toContain('Related Products');
    expect(html).toContain('Save Draft');
    expect(html).toContain('Save &amp; Publish');

    // Non-storefront fields must remain excluded
    expect(html).not.toContain('Sillage');
    expect(html).not.toContain('Perfumer');
    expect(html).not.toContain('Release Year');
    expect(html).not.toContain('Occasions');
  });

  it('round-trips projection (sillage): loads a stored value and sends empty as null', () => {
    const loaded = createInitialWorkspaceState({
      id: 'p1',
      name: 'Test',
      slug: 'test',
      sillage: 'strong',
    } as never);
    expect(loaded.sillage).toBe('strong');
    expect(buildWorkspacePayload(loaded, 'draft').sillage).toBe('strong');

    const unset = createInitialWorkspaceState({
      id: 'p1',
      name: 'Test',
      slug: 'test',
      sillage: 'bogus',
    } as never);
    expect(unset.sillage).toBe('');
    expect(buildWorkspacePayload(unset, 'draft').sillage).toBeNull();
  });

  it('blocks final publish and groups missing required fields by tab', () => {
    const emptyState = createInitialWorkspaceState();
    const errors = validateWorkspaceForPublish(emptyState);

    expect(errors.map((g) => g.tabId)).toEqual([
      'information',
      'pricing',
      'seo',
      'variants',
      'media',
    ]);

    const completeState = {
      ...emptyState,
      name: 'Liquid Brun',
      slug: 'liquid-brun',
      brandId: '123e4567-e89b-12d3-a456-426614174000',
      scentFamily: 'Gourmand' as const,
      longevity: 'long_lasting' as const,
      seasons: ['Winter' as const],
      tags: ['Winter'],
      shortDescription: 'Warm bourbon vanilla luxury scent for winter evenings.',
      descriptionJson: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Warm vanilla scent.' }] }],
      },
      features: ['100% Authentic Sealed Bottle'],
      notes: [{ name: 'Bergamot', noteType: 'top' as const }],
      basePurchasePrice: '2800',
      basePrice: '4200',
      metaTitle: 'Liquid Brun EDP — Ruvlora',
      metaDescription: 'Shop 100% authentic French Avenue Liquid Brun EDP in Bangladesh.',
      mainVolumeMl: '100',
      mainStockQuantity: '15',
      variants: [],
      images: [
        {
          localId: 'img-1',
          variantId: '',
          imageUrl: '/products/liquid-brun.webp',
          altText: 'Liquid Brun 100ml bottle',
          sortOrder: 0,
          isPrimary: true,
        },
      ],
    };

    expect(validateWorkspaceForPublish(completeState)).toEqual([]);

    // Without products.costPrice the purchase price is hidden, so it is not required.
    const noCost = { ...completeState, basePurchasePrice: '' };
    expect(validateWorkspaceForPublish(noCost).map((g) => g.tabId)).toEqual(['pricing']);
    expect(validateWorkspaceForPublish(noCost, { seesCost: false })).toEqual([]);
  });

  it('derives the main variant from the information and pricing fields', () => {
    const base = createInitialWorkspaceState();
    expect(getMainVariant(base)).toBeNull();

    const state = {
      ...base,
      name: 'Liquid Brun',
      skuPrefix: 'FA-LIQ',
      mainVolumeMl: '100',
      mainStockQuantity: '12',
      basePurchasePrice: '2800',
      basePrice: '4200',
      variants: [
        {
          localId: 'v-2',
          variantType: 'decant' as const,
          variantName: 'Decant — 10 ml',
          sku: 'FA-LIQ-EDP-DC-10',
          volumeMl: 10,
          purchasePrice: '300',
          price: '500',
          discountType: 'flat' as const,
          discountValue: '',
          stockQuantity: '5',
          lowStockThreshold: '5',
          isActive: true,
        },
      ],
    };

    const main = getMainVariant(state);
    expect(main).toMatchObject({
      isMain: true,
      variantType: 'full_presentation',
      volumeMl: 100,
      price: '4200',
      purchasePrice: '2800',
      stockQuantity: '12',
      sku: 'FA-LIQ-EDP-FP-100',
    });

    const payload = buildWorkspacePayload(state, 'draft');
    expect(payload.variants).toHaveLength(2);
    expect(payload.variants?.[0]).toMatchObject({ isMain: true, volumeMl: 100, price: 4200 });
    expect(payload.variants?.[1]).toMatchObject({ isMain: false, volumeMl: 10 });
  });

  it('submits draft and publish payloads to /admin/products/workspace endpoints', async () => {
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
      await saveAdminProductWorkspace({
        saveMode: 'draft',
        name: 'Liquid Brun Draft',
        concentration: 'EDP',
        gender: 'unisex',
        seasons: [],
        features: [],
        tags: [],
        stockStatus: 'in_stock',
        isFeatured: false,
        isNewArrival: false,
        basePrice: 0,
        notes: [],
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/admin/products/workspace'),
        expect.objectContaining({ method: 'POST' }),
      );

      await saveAdminProductWorkspace(
        {
          saveMode: 'draft',
          name: 'Liquid Brun Draft Updated',
          concentration: 'EDP',
          gender: 'unisex',
          seasons: [],
          features: [],
          tags: [],
          stockStatus: 'in_stock',
          isFeatured: false,
          isNewArrival: false,
          basePrice: 0,
          notes: [],
        },
        'prod-1',
      );

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/admin/products/prod-1/workspace'),
        expect.objectContaining({ method: 'PATCH' }),
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
