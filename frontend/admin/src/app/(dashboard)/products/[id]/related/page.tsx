'use client';

import * as React from 'react';
import { ProductNextStepPanel } from '@/components/products/product-next-step-panel';

export default function ProductRelatedPage(): React.JSX.Element {
  return (
    <ProductNextStepPanel
      stepNumber={6}
      title="Related Products"
      description="Curated complementary fragrances displayed on the storefront product detail page."
      prevSegment="faq"
      prevLabel="FAQ"
    />
  );
}
