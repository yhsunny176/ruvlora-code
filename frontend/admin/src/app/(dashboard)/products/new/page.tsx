'use client';

import * as React from 'react';
import {
  ProductEditorShell,
  type ProductEditorTabId,
} from '@/components/products/product-editor-shell';
import {
  ProductWorkspaceProvider,
  useProductWorkspace,
} from '@/components/products/product-workspace-provider';
import { ProductWorkspaceFeedback } from '@/components/products/publish-validation-alert';
import { TabProductInformation } from '@/components/products/tab-product-information';
import { TabPricing } from '@/components/products/tab-pricing';
import { TabSeo } from '@/components/products/tab-seo';
import { TabVariants } from '@/components/products/tab-variants';
import { TabMedia } from '@/components/products/tab-media';
import { TabFaq } from '@/components/products/tab-faq';
import { TabRelatedProducts } from '@/components/products/tab-related-products';
import { ProductCsvImportActions } from '@/components/products/import/product-csv-import';
import { useAdminSession } from '@/lib/use-admin-session';

function NewProductWorkspaceContent({
  activeTab,
  onTabChange,
}: {
  activeTab: ProductEditorTabId;
  onTabChange: (tabId: ProductEditorTabId) => void;
}): React.JSX.Element {
  const { productId, state, isActive, isDirty } = useProductWorkspace();
  const { isReadOnly } = useAdminSession();

  return (
    <ProductEditorShell
      productId={productId}
      productName={state.name}
      productSlug={state.slug}
      isActive={isActive}
      activeTab={activeTab}
      isDirty={isDirty}
      onTabSelect={onTabChange}
      headerActions={!isReadOnly ? <ProductCsvImportActions /> : undefined}
    >
      <div className="space-y-4">
        <ProductWorkspaceFeedback />
        {activeTab === 'information' ? <TabProductInformation /> : null}
        {activeTab === 'pricing' ? <TabPricing /> : null}
        {activeTab === 'seo' ? <TabSeo /> : null}
        {activeTab === 'variants' ? <TabVariants /> : null}
        {activeTab === 'media' ? <TabMedia /> : null}
        {activeTab === 'faq' ? <TabFaq /> : null}
        {activeTab === 'related' ? <TabRelatedProducts /> : null}
      </div>
    </ProductEditorShell>
  );
}

export default function NewProductPage(): React.JSX.Element {
  const [activeTab, setActiveTab] = React.useState<ProductEditorTabId>('information');

  return (
    <ProductWorkspaceProvider activeTab={activeTab} onTabChange={setActiveTab}>
      <NewProductWorkspaceContent activeTab={activeTab} onTabChange={setActiveTab} />
    </ProductWorkspaceProvider>
  );
}
