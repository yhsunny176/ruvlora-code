'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type ProductEditorTabId =
  'information' | 'pricing-seo' | 'variants' | 'media' | 'faq' | 'related';

export interface ProductEditorTab {
  id: ProductEditorTabId;
  label: string;
  segment: string;
}

export const PRODUCT_EDITOR_TABS: readonly ProductEditorTab[] = [
  { id: 'information', label: 'Product Information', segment: 'information' },
  { id: 'pricing-seo', label: 'Pricing & SEO', segment: 'pricing-seo' },
  { id: 'variants', label: 'Add Variants', segment: 'variants' },
  { id: 'media', label: 'Media', segment: 'media' },
  { id: 'faq', label: 'FAQ', segment: 'faq' },
  { id: 'related', label: 'Related Products', segment: 'related' },
];

export interface ProductEditorShellProps {
  productId?: string | undefined;
  productName?: string | undefined;
  productSlug?: string | undefined;
  isActive?: boolean | undefined;
  activeTab: ProductEditorTabId;
  isDirty?: boolean | undefined;
  children: React.ReactNode;
}

export function ProductEditorShell({
  productId,
  productName,
  productSlug,
  isActive,
  activeTab,
  isDirty = false,
  children,
}: ProductEditorShellProps): React.JSX.Element {
  const isCreateMode = !productId;

  const handleTabNavigation = (event: React.MouseEvent, targetTabId: ProductEditorTabId): void => {
    if (isCreateMode || targetTabId === activeTab) {
      event.preventDefault();
      return;
    }
    if (isDirty && typeof window !== 'undefined') {
      const confirmed = window.confirm(
        'You have unsaved changes on this page. Discard changes and switch tabs?',
      );
      if (!confirmed) {
        event.preventDefault();
      }
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1360px] flex-1 space-y-5 px-4 py-6 sm:px-8 sm:py-7">
      {/* Header Row matching screen-1.jpg */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-espresso text-2xl font-bold tracking-tight">
              {isCreateMode ? 'Add Product' : productName || 'Edit Product'}
            </h1>
            {!isCreateMode ? (
              <Badge variant={isActive ? 'confirmed' : 'pending'}>
                {isActive ? 'Published' : 'Draft'}
              </Badge>
            ) : (
              <Badge variant="neutral">New Fragrance</Badge>
            )}
          </div>

          {productSlug ? (
            <p className="text-muted flex items-center gap-1.5 font-mono text-xs">
              <span>/product/{productSlug}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </p>
          ) : null}
        </div>

        <Link
          href="/products"
          className="border-strong bg-paper text-espresso hover:bg-linen inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors duration-150"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>All Products</span>
        </Link>
      </div>

      {/* Horizontal 6-Tab Menu matching screen-1.jpg */}
      <nav aria-label="Product editor sections" className="overflow-x-auto pb-1">
        <div className="border-ledger bg-linen inline-flex min-w-max items-center gap-1 rounded-lg border p-1">
          {PRODUCT_EDITOR_TABS.map((tab) => {
            const isSelected = tab.id === activeTab;
            const locked = isCreateMode && tab.id !== 'information';
            const href = isCreateMode ? '/products/new' : `/products/${productId}/${tab.segment}`;

            if (locked) {
              return (
                <span
                  key={tab.id}
                  aria-disabled="true"
                  title="Save Product Information first to unlock this tab"
                  className="text-muted inline-flex cursor-not-allowed items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium opacity-65 select-none"
                >
                  <span>{tab.label}</span>
                  <Lock className="h-3 w-3" aria-hidden="true" />
                </span>
              );
            }

            return (
              <Link
                key={tab.id}
                href={href}
                onClick={(e) => handleTabNavigation(e, tab.id)}
                aria-current={isSelected ? 'page' : undefined}
                className={cn(
                  'rounded-md px-4 py-2 text-sm font-medium transition-all duration-150',
                  isSelected
                    ? 'bg-elevated text-espresso shadow-sheet font-semibold'
                    : 'text-walnut hover:bg-paper hover:text-espresso',
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Main Content Card */}
      <div>{children}</div>
    </div>
  );
}
