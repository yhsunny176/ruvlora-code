import { describe, expect, it } from 'vitest';
import type { WorkspaceImageItem } from '@/components/products/product-workspace-provider';
import { imagesOfVariant, setVariantImages } from '@/components/products/variants/variant-images';

const img = (over: Partial<WorkspaceImageItem>): WorkspaceImageItem => ({
  localId: over.imageUrl ?? 'x',
  variantId: '',
  imageUrl: 'https://m/x.webp',
  altText: 'alt',
  sortOrder: 0,
  isPrimary: false,
  ...over,
});

const general = img({ id: 'g1', imageUrl: 'https://m/general.webp', isPrimary: true });
const saved = { id: 'v-1', sku: 'KQ-EDP-DC-15' };

describe('variant images', () => {
  it('finds a variant image by saved id or by SKU (variant not saved yet)', () => {
    const byId = img({ id: 'i1', variantId: 'v-1', imageUrl: 'https://m/a.webp' });
    const bySku = img({ variantSku: 'KQ-EDP-DC-20', imageUrl: 'https://m/b.webp' });
    const images = [general, byId, bySku];
    expect(imagesOfVariant(images, saved)).toEqual([byId]);
    expect(imagesOfVariant(images, { sku: 'KQ-EDP-DC-20' })).toEqual([bySku]);
    expect(imagesOfVariant(images, { sku: 'NONE' })).toEqual([]);
  });

  it('links new images to a new variant by SKU and leaves the general images alone', () => {
    const next = setVariantImages([general], null, { sku: 'KQ-EDP-DC-20' }, [
      { imageUrl: 'https://m/vial.webp', altText: 'vial' },
    ]);
    expect(next[0]).toBe(general);
    expect(next[1]).toMatchObject({
      variantId: '',
      variantSku: 'KQ-EDP-DC-20',
      imageUrl: 'https://m/vial.webp',
      isPrimary: false,
    });
  });

  it('replaces a variant image list on edit, keeps saved ids and follows a SKU change', () => {
    const old = img({
      id: 'i1',
      variantId: 'v-1',
      variantSku: saved.sku,
      imageUrl: 'https://m/a.webp',
    });
    const gone = img({ id: 'i2', variantId: 'v-1', imageUrl: 'https://m/b.webp' });
    const next = setVariantImages(
      [general, old, gone],
      saved,
      { id: 'v-1', sku: 'KQ-EDP-DC-15-NEW' },
      [{ id: 'i1', imageUrl: 'https://m/a.webp', altText: 'alt', isPrimary: false }],
    );
    expect(next.map((i) => i.imageUrl)).toEqual(['https://m/general.webp', 'https://m/a.webp']);
    expect(next[1]).toMatchObject({ id: 'i1', variantId: 'v-1', variantSku: 'KQ-EDP-DC-15-NEW' });
  });

  it('removes a deleted variant images and keeps one primary image', () => {
    const primaryVariantImage = img({ id: 'i1', variantId: 'v-1', isPrimary: true });
    const other = img({ id: 'g2', imageUrl: 'https://m/g2.webp' });
    const next = setVariantImages([primaryVariantImage, other], saved, null, []);
    expect(next).toEqual([{ ...other, isPrimary: true }]);
    expect(setVariantImages([primaryVariantImage], saved, null, [])).toEqual([]);
  });
});
