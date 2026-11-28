'use client';

import * as React from 'react';
import { useProductEditorContext } from '@/components/products/product-editor-context';
import { ProductInformationForm } from '@/components/products/product-information-form';

export default function EditProductInformationPage(): React.JSX.Element | null {
  const { product, setIsDirty } = useProductEditorContext();
  if (!product) return null;

  return (
    <ProductInformationForm
      key={product.id}
      mode="edit"
      initialProduct={product}
      onDirtyChange={setIsDirty}
    />
  );
}
