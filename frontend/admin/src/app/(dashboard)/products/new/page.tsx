'use client';

import * as React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  ProductEditorShell,
  type ProductEditorTabId,
} from '@/components/products/product-editor-shell';
import { ProductInformationForm } from '@/components/products/product-information-form';

const CREATE_TAB_DESCRIPTIONS: Record<
  Exclude<ProductEditorTabId, 'information'>,
  { title: string; summary: string }
> = {
  'pricing-seo': {
    title: 'Pricing & SEO',
    summary:
      'Set BDT base purchase/selling price, optional discount, meta title, meta description, and URL slug.',
  },
  variants: {
    title: 'Add Variants',
    summary:
      'Configure bottle sizes (30 ml, 50 ml, 100 ml, decants), SKUs, BDT pricing, and variant stock.',
  },
  media: {
    title: 'Media',
    summary: 'Upload fragrance bottle photography, primary studio shots, and gallery ordering.',
  },
  faq: {
    title: 'FAQ',
    summary: 'Add product-specific authenticity, longevity, and COD delivery questions.',
  },
  related: {
    title: 'Related Products',
    summary: 'Select complementary fragrances to cross-sell on the storefront product page.',
  },
};

export default function NewProductPage(): React.JSX.Element {
  const [activeTab, setActiveTab] = React.useState<ProductEditorTabId>('information');
  const [isDirty, setIsDirty] = React.useState(false);

  return (
    <ProductEditorShell activeTab={activeTab} isDirty={isDirty} onTabSelect={setActiveTab}>
      <div className={activeTab === 'information' ? '' : 'hidden'}>
        <ProductInformationForm mode="create" onDirtyChange={setIsDirty} />
      </div>

      {activeTab !== 'information' ? (
        <div className="border-ledger bg-paper space-y-4 rounded-xl border p-6 sm:p-8">
          <div className="space-y-1">
            <h2 className="text-espresso text-lg font-semibold">
              {CREATE_TAB_DESCRIPTIONS[activeTab].title}
            </h2>
            <p className="text-walnut text-sm">{CREATE_TAB_DESCRIPTIONS[activeTab].summary}</p>
          </div>

          <p className="text-muted text-xs">
            Save Product Information first to create the database record for this fragrance before
            persisting {CREATE_TAB_DESCRIPTIONS[activeTab].title} data.
          </p>

          <div>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setActiveTab('information')}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Return to Product Information</span>
            </Button>
          </div>
        </div>
      ) : null}
    </ProductEditorShell>
  );
}
