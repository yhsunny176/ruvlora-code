'use client';

import * as React from 'react';
import type { AdminProductRecord } from '@/lib/admin-products-client';

export interface ProductEditorContextValue {
  product: AdminProductRecord | null;
  isLoading: boolean;
  errorMessage: string | null;
  refetch: () => void;
  setIsDirty: (dirty: boolean) => void;
}

const ProductEditorContext = React.createContext<ProductEditorContextValue | null>(null);

export function ProductEditorProvider({
  value,
  children,
}: {
  value: ProductEditorContextValue;
  children: React.ReactNode;
}): React.JSX.Element {
  return <ProductEditorContext.Provider value={value}>{children}</ProductEditorContext.Provider>;
}

export function useProductEditorContext(): ProductEditorContextValue {
  const ctx = React.useContext(ProductEditorContext);
  if (!ctx) {
    throw new Error('useProductEditorContext must be used inside ProductEditorProvider');
  }
  return ctx;
}
