'use client';

import * as React from 'react';
import { useParams, usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  ProductEditorShell,
  type ProductEditorTabId,
} from '@/components/products/product-editor-shell';
import {
  ProductWorkspaceProvider,
  useProductWorkspace,
} from '@/components/products/product-workspace-provider';
import { ProductWorkspaceFeedback } from '@/components/products/publish-validation-alert';
import { getAdminProduct } from '@/lib/admin-products-client';

function resolveActiveTab(pathname: string): ProductEditorTabId {
  if (pathname.endsWith('/pricing')) return 'pricing';
  if (pathname.endsWith('/seo')) return 'seo';
  if (pathname.endsWith('/variants')) return 'variants';
  if (pathname.endsWith('/media')) return 'media';
  if (pathname.endsWith('/faq')) return 'faq';
  if (pathname.endsWith('/related')) return 'related';
  return 'information';
}

function EditWorkspaceShellWrapper({
  activeTab,
  children,
}: {
  activeTab: ProductEditorTabId;
  children: React.ReactNode;
}): React.JSX.Element {
  const { productId, state, isActive, isSaving } = useProductWorkspace();

  return (
    <ProductEditorShell
      productId={productId}
      productName={state.name}
      productSlug={state.slug}
      isActive={isActive}
      activeTab={activeTab}
      isSaving={isSaving}
    >
      <div className="space-y-4">
        <ProductWorkspaceFeedback />
        {children}
      </div>
    </ProductEditorShell>
  );
}

export default function EditProductWorkspaceLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  const params = useParams<{ id: string }>();
  const pathname = usePathname() || '';
  const productId = params?.id ?? '';
  const activeTab = resolveActiveTab(pathname);

  const productQuery = useQuery({
    queryKey: ['admin', 'product', productId],
    queryFn: () => getAdminProduct(productId),
    enabled: Boolean(productId),
  });

  const product = productQuery.data;

  if (productQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1320px] flex-1 px-6 py-7 sm:px-8">
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading product"
          className="border-ledger bg-paper space-y-4 rounded-xl border p-6"
        >
          <div className="bg-linen h-6 w-48 animate-pulse rounded-sm" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="bg-linen h-64 animate-pulse rounded-md" />
            <div className="bg-linen h-64 animate-pulse rounded-md" />
          </div>
        </div>
      </div>
    );
  }

  // A failed background refetch keeps the cached product, so the editor (and unsaved edits) stay.
  if (!product) {
    return (
      <div className="mx-auto w-full max-w-[1320px] flex-1 px-6 py-7 sm:px-8">
        <div className="border-ledger bg-paper flex flex-col items-center gap-3 rounded-xl border p-10 text-center">
          <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
          <p className="text-espresso text-sm font-semibold">Unable to load fragrance record</p>
          <p className="text-walnut text-xs">
            {productQuery.error instanceof Error
              ? productQuery.error.message
              : 'Product not found or API unavailable.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => void productQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ProductWorkspaceProvider key={product.id} initialProduct={product} activeTab={activeTab}>
      <EditWorkspaceShellWrapper activeTab={activeTab}>{children}</EditWorkspaceShellWrapper>
    </ProductWorkspaceProvider>
  );
}
