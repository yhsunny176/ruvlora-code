import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VARIANT_TYPE_COPY,
  VARIANT_TYPE_LABELS,
  type ProductVariantType,
} from '@ruvlora/shared';
import type { ProductDetail, ProductGalleryImage, ProductVariant } from '@/lib/product-details';
import { buildVariantView, getInitialVariant, variantForType } from '@/lib/variant-view';

function variant(
  id: string,
  type: ProductVariantType,
  sizeMl: number,
  patch: Partial<ProductVariant> = {},
): ProductVariant {
  return {
    id,
    sizeMl,
    variantType: type,
    formatLabel: VARIANT_TYPE_LABELS[type],
    note: null,
    isMain: false,
    sku: '',
    priceBdt: sizeMl * 10,
    stockQuantity: 10,
    ...patch,
  };
}

function image(id: string, variantId: string | null = null): ProductGalleryImage {
  return { id, src: `/${id}.webp`, alt: id, caption: id, variantId };
}

const FULL = variant('full-100', 'full_presentation', 100, { isMain: true });
const TESTER = variant('tester-100', 'tester_unit', 100);
const D5 = variant('decant-5', 'decant', 5);
const D10 = variant('decant-10', 'decant', 10, { note: 'Glass atomizer, 2025 batch' });

function product(patch: Partial<ProductDetail> = {}): ProductDetail {
  return {
    variants: [D5, D10, FULL, TESTER],
    defaultSizeMl: 100,
    images: [image('main-a'), image('main-b', FULL.id), image('decant-a', D10.id)],
    ...patch,
  } as ProductDetail;
}

const ids = (items: readonly { id: string }[]) => items.map((i) => i.id);

describe('buildVariantView', () => {
  it('lists only the types the product has, in the fixed order', () => {
    const view = buildVariantView(product(), FULL.id, DEFAULT_VARIANT_TYPE_COPY);
    expect(view.types.map((t) => t.type)).toEqual(['full_presentation', 'tester_unit', 'decant']);
    expect(view.types[2]).toEqual({ type: 'decant', label: 'Decant', shortLabel: 'Decant' });
    expect(view.types[0]!.shortLabel).toBe('Full Box');
  });

  it('single-type product: one type, Full Presentation has no badge and the bottle heading', () => {
    const view = buildVariantView(
      product({ variants: [FULL] }),
      FULL.id,
      DEFAULT_VARIANT_TYPE_COPY,
    );
    expect(view.types).toHaveLength(1);
    expect(view.selectedType).toBe('full_presentation');
    expect(view.badge).toBeNull();
    expect(view.sizeHeading).toBe('Bottle size');
  });

  it('decant: only decant sizes, badge, decant heading, type text, note and live status', () => {
    const view = buildVariantView(product(), D10.id, DEFAULT_VARIANT_TYPE_COPY);
    expect(view.selectedVariant).toBe(D10);
    expect(ids(view.sizesForType)).toEqual(['decant-5', 'decant-10']);
    expect(view.badge).toBe('Decant');
    expect(view.sizeHeading).toBe('Decant size');
    expect(view.standardText).toBe(DEFAULT_VARIANT_TYPE_COPY.decant);
    expect(view.note).toBe('Glass atomizer, 2025 batch');
    expect(view.liveStatus).toBe('Selected Decant 10 ml at ৳100');
  });

  it('tester: badge and bottle heading, no note', () => {
    const view = buildVariantView(product(), TESTER.id, DEFAULT_VARIANT_TYPE_COPY);
    expect(view.badge).toBe('Tester Unit');
    expect(view.sizeHeading).toBe('Bottle size');
    expect(view.note).toBeNull();
  });

  it('hides an empty or blank standard text', () => {
    const copy = { ...DEFAULT_VARIANT_TYPE_COPY, decant: '   ' };
    expect(buildVariantView(product(), D5.id, copy).standardText).toBeNull();
  });

  it('a variant with linked images shows only those', () => {
    expect(
      ids(buildVariantView(product(), D10.id, DEFAULT_VARIANT_TYPE_COPY).galleryImages),
    ).toEqual(['decant-a']);
  });

  it('a variant without linked images shows the main images (unlinked + main-variant)', () => {
    const expected = ['main-a', 'main-b'];
    expect(
      ids(buildVariantView(product(), D5.id, DEFAULT_VARIANT_TYPE_COPY).galleryImages),
    ).toEqual(expected);
    expect(
      ids(buildVariantView(product(), TESTER.id, DEFAULT_VARIANT_TYPE_COPY).galleryImages),
    ).toEqual(expected);
    expect(
      ids(buildVariantView(product(), FULL.id, DEFAULT_VARIANT_TYPE_COPY).galleryImages),
    ).toEqual(expected);
  });

  it('the only image linked to the main variant still shows for every type without its own', () => {
    const p = product({ images: [image('only', FULL.id)] });
    expect(ids(buildVariantView(p, D5.id, DEFAULT_VARIANT_TYPE_COPY).galleryImages)).toEqual([
      'only',
    ]);
  });

  it('falls back to every image when no main image exists, never an empty gallery', () => {
    const p = product({ images: [image('decant-a', D10.id)] });
    expect(ids(buildVariantView(p, FULL.id, DEFAULT_VARIANT_TYPE_COPY).galleryImages)).toEqual([
      'decant-a',
    ]);
  });

  it('a product with no images gives an empty gallery', () => {
    const p = product({ images: [] });
    expect(buildVariantView(p, FULL.id, DEFAULT_VARIANT_TYPE_COPY).galleryImages).toEqual([]);
  });

  it('an unknown selected id falls back to the initial variant', () => {
    expect(buildVariantView(product(), 'gone', DEFAULT_VARIANT_TYPE_COPY).selectedVariant).toBe(
      FULL,
    );
  });
});

describe('variantForType', () => {
  it('picks the first in-stock size of the type', () => {
    const p = product({ variants: [{ ...D5, stockQuantity: 0 }, D10, FULL] });
    expect(variantForType(p, 'decant').id).toBe('decant-10');
  });

  it('picks the first size when the whole type is sold out', () => {
    const p = product({
      variants: [{ ...D5, stockQuantity: 0 }, { ...D10, stockQuantity: 0 }, FULL],
    });
    expect(variantForType(p, 'decant').id).toBe('decant-5');
  });
});

describe('getInitialVariant', () => {
  it('keeps the rule: default size if in stock', () => {
    expect(getInitialVariant(product({ defaultSizeMl: 10 })).id).toBe('decant-10');
  });

  it('prefers the main variant when two types share the default size', () => {
    expect(getInitialVariant(product({ variants: [TESTER, FULL] })).id).toBe('full-100');
  });

  it('else the first in-stock variant, sold-out sizes skipped', () => {
    const p = product({
      variants: [{ ...D5, stockQuantity: 0 }, D10, { ...FULL, stockQuantity: 0 }],
    });
    expect(getInitialVariant(p).id).toBe('decant-10');
  });

  it('else the default size even when sold out', () => {
    const p = product({
      variants: [
        { ...D5, stockQuantity: 0 },
        { ...FULL, stockQuantity: 0 },
      ],
    });
    expect(getInitialVariant(p).id).toBe('full-100');
  });
});
