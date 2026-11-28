'use client';

import * as React from 'react';
import { ProductNextStepPanel } from '@/components/products/product-next-step-panel';

export default function ProductVariantsPage(): React.JSX.Element {
  return (
    <ProductNextStepPanel
      stepNumber={3}
      title="Add Variants"
      description="Bottle sizes (30 ml, 50 ml, 100 ml, decants), SKU generation, BDT price, compare-at price, and stock thresholds."
      prevSegment="pricing-seo"
      prevLabel="Pricing & SEO"
      nextSegment="media"
      nextLabel="Media"
    />
  );
}
