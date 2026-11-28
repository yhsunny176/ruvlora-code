'use client';

import * as React from 'react';
import { ProductNextStepPanel } from '@/components/products/product-next-step-panel';

export default function ProductMediaPage(): React.JSX.Element {
  return (
    <ProductNextStepPanel
      stepNumber={4}
      title="Media"
      description="Sharp / Cloudflare R2 product photography gallery, primary bottle image, alt text, and variant-linked images."
      prevSegment="variants"
      prevLabel="Add Variants"
      nextSegment="faq"
      nextLabel="FAQ"
    />
  );
}
