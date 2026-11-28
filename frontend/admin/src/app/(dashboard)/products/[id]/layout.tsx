'use client';

import * as React from 'react';
import { useParams, usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProductEditorProvider } from '@/components/products/product-editor-context';
import {
  ProductEditorShell,
  type ProductEditorTabId,
} from '@/components/products/product-editor-shell';
import { getAdminProduct } from '@/lib/admin-products-client';

function resolveActiveTab(pathname: string): ProductEditorTabId {
  if (pathname.endsWith('/pricing-seo')) return 'pricing-seo';
  if (pathname.endsWith('/variants')) return 'variants';
  if (pathname.endsWith('/media')) return 'media';
  if (pathname.endsWith('/faq')) return 'faq';
  if (pathname.endsWith('/related')) return 'related';
  return 'information';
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

  const [isDirty, setIsDirty] = React.useState(false);

  React.useEffect(() => {
    setIsDirty(false);
  }, [pathname]);

  const productQuery = useQuery({
    queryKey: ['admin', 'product', productId],
    queryFn: () => getAdminProduct(productId),
    enabled: Boolean(productId),
  });

  const product = productQuery.data ?? null;

  return (
    <ProductEditorProvider
      value={{
        product,
        isLoading: productQuery.isLoading,
        errorMessage: productQuery.error instanceof Error ? productQuery.error.message : null,
        refetch: () => void productQuery.refetch(),
        setIsDirty,
      }}
    >
      <ProductEditorShell
        productId={productId}
        productName={product?.name}
        productSlug={product?.slug}
        isActive={product?.isActive}
        activeTab={activeTab}
        isDirty={isDirty}
      >
        {productQuery.isLoading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading product"
            className="border-strong bg-paper shadow-sheet space-y-4 rounded-lg border p-6"
          >
            <div className="bg-linen h-6 w-48 animate-pulse rounded-sm" />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="bg-linen h-64 animate-pulse rounded-md" />
              <div className="bg-linen h-64 animate-pulse rounded-md" />
            </div>
          </div>
        ) : productQuery.isError || !product ? (
          <div className="border-strong bg-paper shadow-sheet flex flex-col items-center gap-3 rounded-lg border p-10 text-center">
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
        ) : (
          children
        )}
      </ProductEditorShell>
    </ProductEditorProvider>
  );
}
