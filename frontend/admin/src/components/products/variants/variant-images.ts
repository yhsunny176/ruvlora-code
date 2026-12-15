import type { WorkspaceImageItem } from '@/components/products/product-workspace-provider';

/** A variant as images point at it: by id once saved, by SKU before (the API maps SKU -> id). */
export interface VariantImageTarget {
  id?: string | undefined;
  sku: string;
}

/** One image in the variant form; `id` is kept for images already saved. */
export interface VariantImageDraft {
  id?: string | undefined;
  imageUrl: string;
  altText: string;
  isPrimary?: boolean | undefined;
}

function linksTo(image: WorkspaceImageItem, target: VariantImageTarget): boolean {
  if (target.id && image.variantId === target.id) return true;
  return Boolean(image.variantSku && image.variantSku === target.sku);
}

export function imagesOfVariant(
  images: readonly WorkspaceImageItem[],
  target: VariantImageTarget,
): WorkspaceImageItem[] {
  return images.filter((image) => linksTo(image, target));
}

/**
 * Drops the images of `previous` (null when adding) and links `drafts` to `next` (null when the
 * variant is deleted). The product always keeps one primary image while it has any.
 */
export function setVariantImages(
  images: readonly WorkspaceImageItem[],
  previous: VariantImageTarget | null,
  next: VariantImageTarget | null,
  drafts: readonly VariantImageDraft[],
): WorkspaceImageItem[] {
  const kept = previous ? images.filter((image) => !linksTo(image, previous)) : [...images];
  const added: WorkspaceImageItem[] = next
    ? drafts.map((draft) => ({
        ...(draft.id ? { id: draft.id } : {}),
        localId: draft.id ?? `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        variantId: next.id ?? '',
        variantSku: next.sku,
        imageUrl: draft.imageUrl,
        altText: draft.altText,
        sortOrder: kept.length,
        isPrimary: draft.isPrimary ?? false,
      }))
    : [];
  const result = [...kept, ...added];
  if (result.length === 0 || result.some((image) => image.isPrimary)) return result;
  return result.map((image, idx) => ({ ...image, isPrimary: idx === 0 }));
}
