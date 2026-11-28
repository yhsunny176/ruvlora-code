'use client';

import * as React from 'react';
import { ProductEditorShell } from '@/components/products/product-editor-shell';
import { ProductInformationForm } from '@/components/products/product-information-form';

export default function NewProductPage(): React.JSX.Element {
  const [isDirty, setIsDirty] = React.useState(false);

  return (
    <ProductEditorShell activeTab="information" isDirty={isDirty}>
      <ProductInformationForm mode="create" onDirtyChange={setIsDirty} />
    </ProductEditorShell>
  );
}
