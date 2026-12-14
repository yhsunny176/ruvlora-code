import type * as React from 'react';
import { CATALOG_IMAGE_PLACEHOLDER, resolveMediaUrl } from '@/lib/catalog-mappers';
import { cn } from '@/lib/utils';

/** Product photo for an order line; falls back to the catalog placeholder. */
export function OrderItemThumb({
  image,
  alt,
  className,
}: {
  image: string | null | undefined;
  alt: string;
  className?: string;
}): React.JSX.Element {
  return (
    <span
      className={cn(
        'border-hairline bg-surface-subtle block shrink-0 overflow-hidden rounded-[4px] border',
        className,
      )}
    >
      <img
        src={resolveMediaUrl(image, process.env.NEXT_PUBLIC_MEDIA_URL) ?? CATALOG_IMAGE_PLACEHOLDER}
        alt={alt}
        width={160}
        height={192}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
      />
    </span>
  );
}
