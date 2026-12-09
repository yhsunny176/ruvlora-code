'use client';

import * as React from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type ProductEditorTabId =
  'information' | 'pricing' | 'seo' | 'variants' | 'media' | 'faq' | 'related';

export interface ProductEditorTab {
  id: ProductEditorTabId;
  label: string;
  segment: string;
}

export const PRODUCT_EDITOR_TABS: readonly ProductEditorTab[] = [
  { id: 'information', label: 'Product Information', segment: 'information' },
  { id: 'pricing', label: 'Pricing', segment: 'pricing' },
  { id: 'seo', label: 'SEO', segment: 'seo' },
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
  onTabSelect?: ((tabId: ProductEditorTabId) => void) | undefined;
  /** Extra controls on the right of the page title (e.g. CSV bulk upload on Add Product). */
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function ProductEditorShell({
  productId,
  productName,
  isActive,
  activeTab,
  isDirty = false,
  onTabSelect,
  headerActions,
  children,
}: ProductEditorShellProps): React.JSX.Element {
  const isCreateMode = !productId;

  const handleEditTabNavigation = (
    event: React.MouseEvent,
    targetTabId: ProductEditorTabId,
  ): void => {
    if (targetTabId === activeTab) {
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
    <div className="mx-auto w-full max-w-[1320px] flex-1 space-y-5 px-6 py-7 sm:px-8">
      {/* Clean Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-espresso text-2xl font-semibold tracking-tight">
            {isCreateMode ? 'Add Product' : productName || 'Edit Product'}
          </h1>
          {!isCreateMode ? (
            <Badge variant={isActive ? 'confirmed' : 'pending'}>
              {isActive ? 'Published' : 'Draft'}
            </Badge>
          ) : null}
        </div>
        {headerActions}
      </div>

      {/* Horizontal 6-Tab Pill Menu (All tabs unlocked & directly clickable) */}
      <nav aria-label="Product editor sections" className="overflow-x-auto pb-1">
        <div className="bg-linen inline-flex min-w-max items-center gap-1 rounded-md p-1">
          {PRODUCT_EDITOR_TABS.map((tab) => {
            const isSelected = tab.id === activeTab;

            if (isCreateMode) {
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabSelect?.(tab.id)}
                  aria-current={isSelected ? 'page' : undefined}
                  className={cn(
                    'cursor-pointer rounded-sm px-4 py-1.5 text-sm transition-colors duration-150',
                    isSelected
                      ? 'bg-elevated text-espresso shadow-sheet font-medium'
                      : 'text-walnut hover:text-espresso font-normal',
                  )}
                >
                  {tab.label}
                </button>
              );
            }

            return (
              <Link
                key={tab.id}
                href={`/products/${productId}/${tab.segment}`}
                onClick={(e) => handleEditTabNavigation(e, tab.id)}
                aria-current={isSelected ? 'page' : undefined}
                className={cn(
                  'rounded-sm px-4 py-1.5 text-sm transition-colors duration-150',
                  isSelected
                    ? 'bg-elevated text-espresso shadow-sheet font-medium'
                    : 'text-walnut hover:text-espresso font-normal',
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <div>{children}</div>
    </div>
  );
}
