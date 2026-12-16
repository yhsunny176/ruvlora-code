'use client';

import * as React from 'react';
import type { VariantTypesSettings } from '@ruvlora/shared';
import { ImageGallery } from '@/components/product/image-gallery';
import { VariantPicker } from '@/components/product/variant-picker';
import type { ProductDetail } from '@/lib/product-details';
import { buildVariantView } from '@/lib/variant-view';

export interface ProductPurchaseAreaProps {
  product: ProductDetail;
  typeCopy: VariantTypesSettings;
  /** Server-rendered content under the picker (fragrance notes). */
  children?: React.ReactNode;
}

/** Gallery + purchase column sharing one selected variant, so the gallery follows the picker. */
export function ProductPurchaseArea({
  product,
  typeCopy,
  children,
}: ProductPurchaseAreaProps): React.JSX.Element {
  const [selectedVariantId, setSelectedVariantId] = React.useState<string | null>(null);
  const { galleryImages } = buildVariantView(product, selectedVariantId, typeCopy);

  return (
    <>
      <ImageGallery
        images={galleryImages}
        productId={product.id}
        productName={product.name}
        className="lg:col-span-6"
      />
      <div className="flex flex-col lg:col-span-6">
        <VariantPicker
          product={product}
          typeCopy={typeCopy}
          selectedVariantId={selectedVariantId}
          onSelectVariant={setSelectedVariantId}
        />
        {children}
      </div>
    </>
  );
}
