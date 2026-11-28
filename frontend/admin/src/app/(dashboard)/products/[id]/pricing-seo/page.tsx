'use client';

import * as React from 'react';
import { ProductNextStepPanel } from '@/components/products/product-next-step-panel';

export default function ProductPricingSeoPage(): React.JSX.Element {
  return (
    <ProductNextStepPanel
      stepNumber={2}
      title="Pricing & SEO"
      description="BDT base pricing, discount rules, meta title/description, OG image, canonical URL, and live SERP preview (next task)."
      prevSegment="information"
      prevLabel="Product Information"
      nextSegment="variants"
      nextLabel="Add Variants"
    />
  );
}
