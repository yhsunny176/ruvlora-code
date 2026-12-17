import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  AdminVariantInputSchema,
  VARIANT_TYPE_LABELS,
  VARIANT_TYPE_SHORT_LABELS,
} from '@ruvlora/shared';
import {
  VariantBuilderForm,
  type VariantBuilderDraft,
} from '@/components/products/variants/variant-builder-form';
import { VariantsLedgerTable } from '@/components/products/variants/variants-ledger-table';
import {
  VARIANT_NOTE_MAX,
  VARIANT_TYPE_CONFIG,
  VARIANT_TYPES_ORDER,
} from '@/components/products/variants/variant-types';
import {
  buildWorkspacePayload,
  createInitialWorkspaceState,
  type WorkspaceVariantItem,
} from '@/components/products/product-workspace-provider';

vi.mock('@/lib/use-admin-session', () => ({ useCan: () => true }));

const draft = (note: string): VariantBuilderDraft => ({
  variantType: 'decant',
  variantName: '',
  sku: '',
  purchasePrice: '',
  sellingPrice: '650',
  stockQuantity: '5',
  discountType: 'flat',
  discountValue: '',
  selectedSizes: [15],
  customMl: '',
  images: [],
  note,
});

const renderForm = (note: string): string =>
  renderToStaticMarkup(
    <VariantBuilderForm
      draft={draft(note)}
      isEditing={false}
      isReadOnly={false}
      basePurchasePrice=""
      baseSellingPrice=""
      formError={null}
      isUploadingImages={false}
      onUploadImages={() => {}}
      onChange={() => {}}
      onSubmit={() => {}}
      onCancelEdit={() => {}}
    />,
  );

const variant = (note?: string): WorkspaceVariantItem => ({
  id: 'v-1',
  localId: 'v-1',
  variantType: 'decant',
  variantName: 'Decant — 15 ml',
  sku: 'X-DC-15',
  volumeMl: 15,
  purchasePrice: '',
  price: '650',
  discountType: 'flat',
  discountValue: '',
  stockQuantity: '5',
  lowStockThreshold: '5',
  isActive: true,
  ...(note !== undefined ? { note } : {}),
});

const renderTable = (note?: string): string =>
  renderToStaticMarkup(
    <VariantsLedgerTable
      variants={[variant(note)]}
      editingLocalId={null}
      isReadOnly={false}
      onEdit={() => {}}
      onDelete={() => {}}
    />,
  );

describe('variant note field', () => {
  it('shows the field with a live counter', () => {
    const html = renderForm('Glass atomizer');
    expect(html).toContain('Note shown to shoppers');
    expect(html).toContain(`14/${VARIANT_NOTE_MAX}`);
    expect(html).not.toContain('role="alert"');
  });

  it('counts the trimmed text, matching what the API stores', () => {
    expect(renderForm('  ab  ')).toContain(`2/${VARIANT_NOTE_MAX}`);
  });

  it('shows an error over the limit', () => {
    const html = renderForm('x'.repeat(VARIANT_NOTE_MAX + 1));
    expect(html).toContain(`${VARIANT_NOTE_MAX + 1}/${VARIANT_NOTE_MAX}`);
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain(`Shorten the note to ${VARIANT_NOTE_MAX} characters or fewer.`);
  });

  it('accepts exactly the limit', () => {
    expect(renderForm('x'.repeat(VARIANT_NOTE_MAX))).not.toContain('aria-invalid="true"');
  });
});

describe('variants table note marker', () => {
  it('marks a variant that has a note', () => {
    expect(renderTable('Glass atomizer')).toContain('>Note</span>');
  });

  it('shows no marker without a note or with only spaces', () => {
    expect(renderTable(undefined)).not.toContain('>Note</span>');
    expect(renderTable('   ')).not.toContain('>Note</span>');
  });
});

describe('variant type labels', () => {
  it('come from the shared labels', () => {
    for (const type of VARIANT_TYPES_ORDER) {
      expect(VARIANT_TYPE_CONFIG[type].label).toBe(VARIANT_TYPE_LABELS[type]);
      expect(VARIANT_TYPE_CONFIG[type].shortLabel).toBe(VARIANT_TYPE_SHORT_LABELS[type]);
    }
  });
});

describe('variant note in the save payload', () => {
  it('sends the note of added variants and leaves the main variant note untouched', () => {
    const state = {
      ...createInitialWorkspaceState(),
      mainVolumeMl: '100',
      basePrice: '4000',
      variants: [variant('Glass atomizer'), { ...variant(''), localId: 'v-2', id: 'v-2' }],
    };
    const sent = buildWorkspacePayload(state, 'draft').variants ?? [];
    const main = sent.find((v) => v.isMain);
    expect(main).toBeDefined();
    expect(main && 'note' in main).toBe(false);
    expect(sent.filter((v) => !v.isMain).map((v) => v.note)).toEqual(['Glass atomizer', '']);
    // The API's Zod stores an empty note as null, so clearing the field clears the column.
    expect(AdminVariantInputSchema.shape.note.parse('')).toBeNull();
  });
});

describe('variant stock lock (F-21)', () => {
  const builder = (stockLocked: boolean) =>
    renderToStaticMarkup(
      <VariantBuilderForm
        draft={draft('')}
        isEditing
        stockLocked={stockLocked}
        isReadOnly={false}
        basePurchasePrice=""
        baseSellingPrice=""
        formError={null}
        isUploadingImages={false}
        onUploadImages={() => {}}
        onChange={() => {}}
        onSubmit={() => {}}
        onCancelEdit={() => {}}
      />,
    );
  const stockInput = (html: string) => html.match(/<input[^>]*id="variant-stock"[^>]*>/)![0];

  it('locks stock on a saved variant and points to Inventory', () => {
    const html = builder(true);
    expect(stockInput(html)).toContain('disabled=""');
    expect(stockInput(html)).toContain('aria-describedby="variant-stock-hint"');
    expect(html).toContain('href="/inventory"');
  });

  it('keeps stock editable for a variant that is not saved yet', () => {
    const html = builder(false);
    expect(stockInput(html)).not.toContain('disabled=""');
    expect(html).not.toContain('href="/inventory"');
  });
});
