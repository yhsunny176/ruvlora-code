import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminQueryProvider } from '@/lib/query-client';
import { ProductWorkspaceProvider } from '@/components/products/product-workspace-provider';
import { TabMedia } from '@/components/products/tab-media';
import { MediaUploaderPanel } from '@/components/media/media-uploader-panel';
import {
  extractFilenameFromUrl,
  extractProductMatchKeywords,
  getMediaRoleLabel,
  scoreMediaAssetMatch,
  type AdminMediaAsset,
} from '@/lib/admin-media-client';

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

function makeAsset(overrides: Partial<AdminMediaAsset>): AdminMediaAsset {
  return {
    id: 'asset-1',
    fileName: 'bottle.png',
    displayName: 'Bottle',
    altText: null,
    folder: 'products',
    assetRole: 'gallery',
    tags: [],
    thumbnailUrl: 'https://cdn.example.com/products/1-thumb.webp',
    cardUrl: 'https://cdn.example.com/products/1-card.webp',
    fullUrl: 'https://cdn.example.com/products/1-full.webp',
    width: 1000,
    height: 1000,
    sizeBytes: 42000,
    format: 'webp',
    usageCount: 0,
    status: 'ready',
    masterUrl: null,
    masterWidth: null,
    masterHeight: null,
    masterSizeBytes: null,
    originalSizeBytes: null,
    encodeQuality: null,
    createdAt: '2026-11-28T10:00:00Z',
    updatedAt: '2026-11-28T10:00:00Z',
    ...overrides,
  };
}

describe('Media matching & TabMedia UI', () => {
  it('extracts meaningful keywords from product context while filtering stop words', () => {
    const keywords = extractProductMatchKeywords({
      name: 'French Avenue Liquid Brun Eau de Parfum 100ml',
      slug: 'french-avenue-liquid-brun',
      brandName: 'French Avenue',
      skuPrefix: 'FA-LB',
    });

    expect(keywords).toContain('french');
    expect(keywords).toContain('avenue');
    expect(keywords).toContain('liquid');
    expect(keywords).toContain('brun');
    expect(keywords).not.toContain('eau');
    expect(keywords).not.toContain('parfum');
  });

  it('scores assets higher when tags, displayName, or fileName match product keywords', () => {
    const keywords = extractProductMatchKeywords({
      name: 'Liquid Brun',
      brandName: 'French Avenue',
    });

    const exactTagAsset = makeAsset({
      id: 'exact',
      displayName: 'Liquid Brun 100ml Front',
      fileName: 'liquid-brun-front.png',
      tags: ['Liquid Brun', 'French Avenue'],
    });
    const unrelatedAsset = makeAsset({
      id: 'other',
      displayName: 'Lattafa Khamrah Box',
      fileName: 'khamrah-box.png',
      tags: ['Lattafa'],
    });

    expect(scoreMediaAssetMatch(exactTagAsset, keywords)).toBeGreaterThan(
      scoreMediaAssetMatch(unrelatedAsset, keywords),
    );
    expect(scoreMediaAssetMatch(unrelatedAsset, keywords)).toBe(0);
  });

  it('extracts clean filenames from R2 URLs', () => {
    expect(extractFilenameFromUrl('https://pub-123.r2.dev/products/abc-full.webp?v=1')).toBe(
      'abc-full.webp',
    );
  });

  it('renders Select From Gallery, Upload, Select Variant, and Image Alt Text in TabMedia', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <ProductWorkspaceProvider activeTab="media">
          <TabMedia />
        </ProductWorkspaceProvider>
      </AdminQueryProvider>,
    );

    expect(html).toContain('Select Variant');
    expect(html).toContain('Thumbnail Image');
    expect(html).not.toContain('Shown on storefront product cards');
    expect(html).toContain('Gallery Image');
    expect(html).not.toContain('Shown in the product details page');
    expect(html).toContain('Select From Gallery');
    expect(html).toContain('Upload');
    expect(html).toContain('Image Alt Text');
  });

  it('renders separate Product Thumbnail and Product Details Image upload roles in MediaUploaderPanel', () => {
    expect(getMediaRoleLabel('thumbnail')).toBe('Thumbnail');
    expect(getMediaRoleLabel('gallery')).toBe('Product Details');

    const html = renderToStaticMarkup(
      <MediaUploaderPanel
        uploadFolder="products"
        uploadRole="thumbnail"
        uploadTags=""
        uploadStatus={null}
        onChangeFolder={vi.fn()}
        onChangeRole={vi.fn()}
        onChangeTags={vi.fn()}
        onUploadFiles={vi.fn()}
      />,
    );

    expect(html).toContain('Product Thumbnail');
    expect(html).toContain('Product Details Image');
    expect(html).toContain('Upload Product Thumbnail');
  });
});
