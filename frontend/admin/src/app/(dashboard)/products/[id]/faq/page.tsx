'use client';

import * as React from 'react';
import { ProductNextStepPanel } from '@/components/products/product-next-step-panel';

export default function ProductFaqPage(): React.JSX.Element {
  return (
    <ProductNextStepPanel
      stepNumber={5}
      title="FAQ"
      description="Per-fragrance customer Q&A items for authenticity, longevity, and Bangladesh COD delivery guidance."
      prevSegment="media"
      prevLabel="Media"
      nextSegment="related"
      nextLabel="Related Products"
    />
  );
}
