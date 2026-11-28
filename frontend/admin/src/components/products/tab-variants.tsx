'use client';

import * as React from 'react';
import type { ProductVariantType } from '@ruvlora/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  getAllVariants,
  useProductWorkspace,
  type WorkspaceVariantItem,
} from '@/components/products/product-workspace-provider';
import { VariantTypeSelector } from './variants/variant-type-selector';
import { VariantBuilderForm, type VariantBuilderDraft } from './variants/variant-builder-form';
import { VariantsLedgerTable } from './variants/variants-ledger-table';
import {
  VARIANT_TYPE_CONFIG,
  buildSuggestedVariantSku,
  formatDefaultVariantName,
  getVariantTypeLabel,
} from './variants/variant-types';

function createEmptyDraft(type: ProductVariantType = 'full_presentation'): VariantBuilderDraft {
  return {
    variantType: type,
    variantName: '',
    sku: '',
    purchasePrice: '',
    sellingPrice: '',
    stockQuantity: '',
    discountType: 'flat',
    discountValue: '',
    selectedSizes: [VARIANT_TYPE_CONFIG[type].defaultSize],
    customMl: '',
  };
}

export function TabVariants(): React.JSX.Element {
  const { state, isReadOnly, isSaving, savingIntent, updateState, saveDraft, goToTab } =
    useProductWorkspace();

  const [editingLocalId, setEditingLocalId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<VariantBuilderDraft>(() =>
    createEmptyDraft('full_presentation'),
  );
  const [formError, setFormError] = React.useState<string | null>(null);

  const allVariants = React.useMemo(() => getAllVariants(state), [state]);

  const countsByType = React.useMemo<Record<ProductVariantType, number>>(
    () => ({
      full_presentation: allVariants.filter((v) => v.variantType === 'full_presentation').length,
      tester_unit: allVariants.filter((v) => v.variantType === 'tester_unit').length,
      decant: allVariants.filter((v) => v.variantType === 'decant').length,
    }),
    [allVariants],
  );

  const handleSelectVariantType = (nextType: ProductVariantType): void => {
    if (isReadOnly) return;
    setFormError(null);
    setDraft((prev) => ({
      ...prev,
      variantType: nextType,
      selectedSizes: editingLocalId
        ? prev.selectedSizes
        : [VARIANT_TYPE_CONFIG[nextType].defaultSize],
    }));
  };

  const resetBuilder = (keepType: ProductVariantType = draft.variantType): void => {
    setEditingLocalId(null);
    setDraft(createEmptyDraft(keepType));
    setFormError(null);
  };

  const handleAddOrUpdateVariant = (): void => {
    if (isReadOnly) return;
    setFormError(null);

    const parsedSizes = [...draft.selectedSizes];
    const customParsed = Number.parseInt(draft.customMl.trim(), 10);
    if (draft.customMl.trim() && Number.isFinite(customParsed) && customParsed > 0) {
      if (!parsedSizes.includes(customParsed)) {
        parsedSizes.push(customParsed);
      }
    }

    if (parsedSizes.length === 0) {
      setFormError('Select at least one bottle or vial size (ml).');
      return;
    }

    const effectiveSelling = Number(draft.sellingPrice || state.basePrice);
    if (!Number.isFinite(effectiveSelling) || effectiveSelling <= 0) {
      setFormError('Enter a valid Selling Price (৳) or set Base Selling Price in Pricing & SEO.');
      return;
    }

    const effectiveStock = draft.stockQuantity.trim()
      ? Math.max(0, Number.parseInt(draft.stockQuantity.trim(), 10) || 0)
      : 0;

    if (editingLocalId) {
      const ml = parsedSizes[0]!;
      const duplicate = allVariants.find(
        (v) =>
          v.localId !== editingLocalId && v.variantType === draft.variantType && v.volumeMl === ml,
      );
      if (duplicate) {
        setFormError(
          `${getVariantTypeLabel(draft.variantType)} (${ml} ml) already exists in this product.`,
        );
        return;
      }

      const nextSku =
        draft.sku.trim() ||
        buildSuggestedVariantSku(
          state.name,
          state.skuPrefix,
          state.concentration,
          draft.variantType,
          ml,
        );

      updateState((prev) => ({
        ...prev,
        variants: prev.variants.map((v) =>
          v.localId === editingLocalId
            ? {
                ...v,
                variantType: draft.variantType,
                variantName:
                  draft.variantName.trim() || formatDefaultVariantName(draft.variantType, ml),
                sku: nextSku,
                volumeMl: ml,
                purchasePrice: draft.purchasePrice || prev.basePurchasePrice,
                price: String(effectiveSelling),
                discountType: draft.discountType,
                discountValue: draft.discountValue,
                stockQuantity: String(effectiveStock),
              }
            : v,
        ),
      }));
      resetBuilder(draft.variantType);
      return;
    }

    const duplicateSize = parsedSizes.find((ml) =>
      allVariants.some((v) => v.variantType === draft.variantType && v.volumeMl === ml),
    );
    if (duplicateSize !== undefined) {
      setFormError(
        `${getVariantTypeLabel(draft.variantType)} (${duplicateSize} ml) is already added. Edit it in the table instead.`,
      );
      return;
    }

    const newVariants: WorkspaceVariantItem[] = parsedSizes.map((ml) => {
      const customBase = draft.variantName.trim();
      const label =
        parsedSizes.length === 1 && customBase
          ? customBase
          : customBase
            ? `${customBase} (${ml} ml)`
            : formatDefaultVariantName(draft.variantType, ml);
      const resolvedSku =
        parsedSizes.length === 1 && draft.sku.trim()
          ? draft.sku.trim()
          : buildSuggestedVariantSku(
              state.name,
              state.skuPrefix,
              state.concentration,
              draft.variantType,
              ml,
            );

      return {
        localId: `var-${Date.now()}-${ml}-${Math.random().toString(36).slice(2, 6)}`,
        variantType: draft.variantType,
        variantName: label,
        sku: resolvedSku,
        volumeMl: ml,
        purchasePrice: draft.purchasePrice || state.basePurchasePrice,
        price: String(effectiveSelling),
        discountType: draft.discountType,
        discountValue: draft.discountValue,
        stockQuantity: String(effectiveStock),
        lowStockThreshold: '5',
        isActive: true,
      };
    });

    updateState((prev) => ({
      ...prev,
      variants: [...prev.variants, ...newVariants],
    }));
    resetBuilder(draft.variantType);
  };

  const handleEditRow = (item: WorkspaceVariantItem): void => {
    if (item.isMain) return;
    setEditingLocalId(item.localId);
    setFormError(null);
    const presetSizes = VARIANT_TYPE_CONFIG[item.variantType].sizes;
    const isPreset = presetSizes.includes(item.volumeMl);
    setDraft({
      variantType: item.variantType,
      variantName: item.variantName,
      sku: item.sku,
      purchasePrice: item.purchasePrice,
      sellingPrice: item.price,
      stockQuantity: item.stockQuantity,
      discountType: item.discountType,
      discountValue: item.discountValue,
      selectedSizes: isPreset ? [item.volumeMl] : [],
      customMl: isPreset ? '' : String(item.volumeMl),
    });
  };

  const handleDeleteRow = (localId: string): void => {
    if (isReadOnly) return;
    updateState((prev) => ({
      ...prev,
      variants: prev.variants.filter((v) => v.localId !== localId),
    }));
    if (editingLocalId === localId) resetBuilder(draft.variantType);
  };

  return (
    <div className="space-y-6">
      <div className="border-ledger bg-paper space-y-6 rounded-xl border p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-espresso text-lg font-semibold">Product Variants</h2>
            <p className="text-walnut mt-0.5 text-xs">
              Offer this fragrance as a Full Presentation, Tester Unit, and/or Decant. At least one
              variant is required before publishing.
            </p>
          </div>
          <Badge variant={allVariants.length > 0 ? 'confirmed' : 'pending'}>
            {allVariants.length > 0
              ? `${allVariants.length} variant${allVariants.length > 1 ? 's' : ''} ready`
              : 'At least 1 variant required to publish'}
          </Badge>
        </div>

        <VariantTypeSelector
          selectedType={draft.variantType}
          countsByType={countsByType}
          disabled={isReadOnly}
          onSelect={handleSelectVariantType}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.15fr]">
          <VariantBuilderForm
            draft={draft}
            isEditing={editingLocalId !== null}
            isReadOnly={isReadOnly}
            basePurchasePrice={state.basePurchasePrice}
            baseSellingPrice={state.basePrice}
            formError={formError}
            onChange={setDraft}
            onSubmit={handleAddOrUpdateVariant}
            onCancelEdit={() => resetBuilder(draft.variantType)}
          />

          <VariantsLedgerTable
            variants={allVariants}
            editingLocalId={editingLocalId}
            isReadOnly={isReadOnly}
            onEdit={handleEditRow}
            onDelete={handleDeleteRow}
          />
        </div>
      </div>

      {/* Bottom Right Save (Purple) & Next (Blue) */}
      <div className="flex items-center justify-end gap-3">
        {!isReadOnly ? (
          <Button
            type="button"
            variant="save"
            size="lg"
            disabled={isSaving}
            onClick={() => void saveDraft()}
          >
            {savingIntent === 'draft' ? 'Saving...' : 'Save'}
          </Button>
        ) : null}
        <Button type="button" variant="primary" size="lg" onClick={() => goToTab('media')}>
          Next
        </Button>
      </div>
    </div>
  );
}
