'use client';

import * as React from 'react';
import { toast } from 'sonner';
import type { ProductVariantType } from '@ruvlora/shared';
import { discountError } from '@ruvlora/shared';
import { uploadAdminMedia } from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';
import { Button } from '@/components/ui/button';
import {
  getAllVariants,
  getMainVariant,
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
  VARIANT_NOTE_MAX,
} from './variants/variant-types';
import { imagesOfVariant, setVariantImages } from './variants/variant-images';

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
    images: [],
    note: '',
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
  const [isUploadingImages, setIsUploadingImages] = React.useState(false);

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

  const handleUploadImages = async (files: FileList | null): Promise<void> => {
    if (!files || files.length === 0 || isReadOnly) return;
    setIsUploadingImages(true);
    const ml = draft.selectedSizes[0] ?? (Number.parseInt(draft.customMl, 10) || '');
    const altText = [state.name, getVariantTypeLabel(draft.variantType), ml ? `${ml} ml` : '']
      .filter(Boolean)
      .join(' ');
    const tags = [state.name, state.slug].map((v) => v.trim()).filter(Boolean);
    let uploaded = 0;
    try {
      for (const file of Array.from(files)) {
        const result = await uploadAdminMedia(file, 'products', {
          assetRole: 'gallery',
          altText: altText || undefined,
          tags,
        });
        setDraft((prev) => ({
          ...prev,
          images: [
            ...prev.images,
            {
              imageUrl: result.fullUrl || result.cardUrl,
              altText: altText || result.altText || 'Ruvlora perfume bottle',
            },
          ],
        }));
        uploaded += 1;
      }
    } catch (err) {
      toast.error(
        `${uploaded > 0 ? `${uploaded} image(s) uploaded, then: ` : ''}${
          err instanceof ApiError ? err.message : 'Image upload failed. Try again.'
        }`,
      );
    } finally {
      setIsUploadingImages(false);
    }
  };

  const handleAddOrUpdateVariant = (): void => {
    if (isReadOnly || isUploadingImages) return;
    setFormError(null);

    const parsedSizes = [...draft.selectedSizes];
    const customParsed = Number.parseInt(draft.customMl.trim(), 10);
    if (draft.customMl.trim() && Number.isFinite(customParsed) && customParsed > 0) {
      if (!parsedSizes.includes(customParsed)) {
        parsedSizes.push(customParsed);
      }
    }

    if (draft.note.trim().length > VARIANT_NOTE_MAX) {
      setFormError(`Shorten the note to ${VARIANT_NOTE_MAX} characters or fewer.`);
      return;
    }

    if (parsedSizes.length === 0) {
      setFormError('Select at least one bottle or vial size (ml).');
      return;
    }

    const effectiveSelling = Number(draft.sellingPrice || state.basePrice);
    if (!Number.isFinite(effectiveSelling) || effectiveSelling <= 0) {
      setFormError('Enter a valid Selling Price (৳) or set Base Selling Price in Pricing.');
      return;
    }

    const discountProblem = discountError(
      effectiveSelling,
      draft.discountType,
      Number(draft.discountValue || 0),
    );
    if (discountProblem) {
      setFormError(`${discountProblem}.`);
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

      const editedVariant = allVariants.find((v) => v.localId === editingLocalId);
      updateState((prev) => ({
        ...prev,
        images: editedVariant
          ? setVariantImages(
              prev.images,
              editedVariant,
              { id: editedVariant.id, sku: nextSku },
              draft.images,
            )
          : prev.images,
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
                note: draft.note.trim(),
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
        note: draft.note.trim(),
      };
    });

    updateState((prev) => ({
      ...prev,
      // Each image row links one variant, so every new size gets its own copy of the images.
      images: newVariants.reduce(
        (images, v) =>
          setVariantImages(
            images,
            null,
            v,
            draft.images.map(({ imageUrl, altText }) => ({ imageUrl, altText })),
          ),
        prev.images,
      ),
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
      note: item.note ?? '',
      images: imagesOfVariant(state.images, item).map((img) => ({
        id: img.id,
        imageUrl: img.imageUrl,
        altText: img.altText,
        isPrimary: img.isPrimary,
      })),
    });
  };

  const handleDeleteRow = (localId: string): void => {
    if (isReadOnly) return;
    const removed = allVariants.find((v) => v.localId === localId);
    const linkedImages = removed ? imagesOfVariant(state.images, removed).length : 0;
    updateState((prev) => ({
      ...prev,
      // Its images would otherwise fall back into the general gallery; the files stay in Media.
      images: removed ? setVariantImages(prev.images, removed, null, []) : prev.images,
      variants: prev.variants.filter((v) => v.localId !== localId),
    }));
    if (linkedImages > 0) {
      toast.info(
        `Removed ${linkedImages} image(s) of this variant from the product. They stay in the Media library.`,
      );
    }
    if (editingLocalId === localId) resetBuilder(draft.variantType);
  };

  return (
    <div className="space-y-6">
      <div className="border-ledger bg-paper space-y-6 rounded-xl border p-6 sm:p-8">
        <h2 className="text-espresso text-lg font-semibold">Variants</h2>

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
            stockLocked={Boolean(allVariants.find((v) => v.localId === editingLocalId)?.id)}
            isReadOnly={isReadOnly}
            basePurchasePrice={state.basePurchasePrice}
            baseSellingPrice={state.basePrice}
            formError={formError}
            isUploadingImages={isUploadingImages}
            onUploadImages={(files) => void handleUploadImages(files)}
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
            mainMissing={!state.mainVariantId && !getMainVariant(state)}
            onSetupMain={() => goToTab('information')}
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
