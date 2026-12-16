'use client';

import * as React from 'react';
import Link from 'next/link';
import { Trash2, Upload } from 'lucide-react';
import type { ProductDiscountType, ProductVariantType } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useCan } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';
import { VARIANT_NOTE_MAX, VARIANT_TYPE_CONFIG, computeNetVariantPrice } from './variant-types';
import type { VariantImageDraft } from './variant-images';

export interface VariantBuilderDraft {
  variantType: ProductVariantType;
  variantName: string;
  sku: string;
  purchasePrice: string;
  sellingPrice: string;
  stockQuantity: string;
  discountType: ProductDiscountType;
  discountValue: string;
  selectedSizes: number[];
  customMl: string;
  images: VariantImageDraft[];
  note: string;
}

export interface VariantBuilderFormProps {
  draft: VariantBuilderDraft;
  isEditing: boolean;
  /** Saved variant: stock changes only via Inventory adjust (row lock + log). */
  stockLocked?: boolean;
  isReadOnly: boolean;
  basePurchasePrice: string;
  baseSellingPrice: string;
  formError: string | null;
  isUploadingImages: boolean;
  onUploadImages: (files: FileList | null) => void;
  onChange: (updater: (prev: VariantBuilderDraft) => VariantBuilderDraft) => void;
  onSubmit: () => void;
  onCancelEdit: () => void;
}

export function VariantBuilderForm({
  draft,
  isEditing,
  stockLocked = false,
  isReadOnly,
  basePurchasePrice,
  baseSellingPrice,
  formError,
  isUploadingImages,
  onUploadImages,
  onChange,
  onSubmit,
  onCancelEdit,
}: VariantBuilderFormProps): React.JSX.Element {
  const typeMeta = VARIANT_TYPE_CONFIG[draft.variantType];
  const imageInputRef = React.useRef<HTMLInputElement>(null);
  const presetSizes = typeMeta.sizes;

  const toggleSize = (ml: number): void => {
    if (isReadOnly) return;
    if (isEditing) {
      onChange((prev) => ({ ...prev, selectedSizes: [ml] }));
      return;
    }
    onChange((prev) => ({
      ...prev,
      selectedSizes: prev.selectedSizes.includes(ml)
        ? prev.selectedSizes.filter((s) => s !== ml)
        : [...prev.selectedSizes, ml],
    }));
  };

  const toggleAllSizes = (): void => {
    if (isReadOnly || isEditing) return;
    onChange((prev) => ({
      ...prev,
      selectedSizes: prev.selectedSizes.length === presetSizes.length ? [] : [...presetSizes],
    }));
  };

  const rawSelling = Number(draft.sellingPrice || baseSellingPrice || 0);
  const seesCost = useCan('products.costPrice');
  const rawPurchase = Number(draft.purchasePrice || basePurchasePrice || 0);
  const rawDiscount = Number(draft.discountValue || 0);
  const netSelling = computeNetVariantPrice(rawSelling, draft.discountType, rawDiscount);
  const noteLength = draft.note.trim().length;
  const noteTooLong = noteLength > VARIANT_NOTE_MAX;
  const estimatedMargin = rawPurchase > 0 && netSelling > 0 ? netSelling - rawPurchase : null;

  return (
    <div className="border-ledger bg-linen/30 space-y-4 rounded-lg border p-4 sm:p-5">
      <h3 className="text-espresso text-sm font-medium">
        {isEditing ? `Edit ${typeMeta.label}` : typeMeta.label}
      </h3>

      {formError ? (
        <div
          role="alert"
          className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-3 py-2 text-xs font-medium"
        >
          {formError}
        </div>
      ) : null}

      {/* Bottle Sizes tailored to selected format */}
      <div className="space-y-2">
        <Label required>Bottle / Vial Sizes (ml)</Label>
        <div className="flex flex-wrap items-center gap-2">
          {presetSizes.map((ml) => {
            const selected = draft.selectedSizes.includes(ml);
            return (
              <button
                key={ml}
                type="button"
                disabled={isReadOnly}
                aria-pressed={selected}
                onClick={() => toggleSize(ml)}
                className={cn(
                  'cursor-pointer rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors duration-150',
                  selected
                    ? 'border-btn-blue bg-btn-blue text-white'
                    : 'border-strong bg-paper text-walnut hover:text-espresso',
                )}
              >
                {ml} ml
              </button>
            );
          })}
          {!isEditing ? (
            <button
              type="button"
              disabled={isReadOnly}
              onClick={toggleAllSizes}
              className="border-strong bg-paper text-walnut hover:text-espresso cursor-pointer rounded-sm border px-3 py-1.5 text-xs font-medium"
            >
              Select All
            </button>
          ) : null}
          <Input
            type="number"
            min={1}
            aria-label="Custom ml size"
            placeholder="Other ml"
            disabled={isReadOnly}
            value={draft.customMl}
            onChange={(e) => onChange((prev) => ({ ...prev, customMl: e.target.value }))}
            className="h-8 w-24 text-xs"
          />
        </div>
      </div>

      {/* Pricing & Stock */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="variant-selling-price" required>
            Selling Price (৳)
          </Label>
          <Input
            id="variant-selling-price"
            type="number"
            min={0}
            disabled={isReadOnly}
            value={draft.sellingPrice}
            onChange={(e) => onChange((prev) => ({ ...prev, sellingPrice: e.target.value }))}
            placeholder={baseSellingPrice || 'Selling Price'}
          />
        </div>

        {seesCost ? (
          <div className="space-y-1.5">
            <Label htmlFor="variant-purchase-price">Purchase Price (৳, Optional)</Label>
            <Input
              id="variant-purchase-price"
              type="number"
              min={0}
              disabled={isReadOnly}
              value={draft.purchasePrice}
              onChange={(e) => onChange((prev) => ({ ...prev, purchasePrice: e.target.value }))}
              placeholder={basePurchasePrice || 'Purchase Price'}
            />
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="variant-stock" required>
            Stock Quantity
          </Label>
          <Input
            id="variant-stock"
            type="number"
            min={0}
            disabled={isReadOnly || stockLocked}
            aria-describedby={stockLocked ? 'variant-stock-hint' : undefined}
            value={draft.stockQuantity}
            onChange={(e) => onChange((prev) => ({ ...prev, stockQuantity: e.target.value }))}
            placeholder="e.g. 15"
          />
          {stockLocked ? <StockInInventoryHint id="variant-stock-hint" /> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="variant-discount">Discount (Optional)</Label>
          <div className="grid grid-cols-[110px_1fr] gap-2">
            <Select
              aria-label="Variant discount type"
              value={draft.discountType}
              disabled={isReadOnly}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  discountType: e.target.value as ProductDiscountType,
                }))
              }
            >
              <option value="flat">Flat (৳)</option>
              <option value="percentage">Percent %</option>
            </Select>
            <Input
              id="variant-discount"
              type="number"
              min={0}
              disabled={isReadOnly}
              value={draft.discountValue}
              onChange={(e) => onChange((prev) => ({ ...prev, discountValue: e.target.value }))}
              placeholder={draft.discountType === 'flat' ? 'Tk.' : '%'}
            />
          </div>
        </div>
      </div>

      {/* Optional Custom Label & SKU */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="variant-name">Custom Display Label (Optional)</Label>
          <Input
            id="variant-name"
            disabled={isReadOnly}
            value={draft.variantName}
            onChange={(e) => onChange((prev) => ({ ...prev, variantName: e.target.value }))}
            placeholder={`Auto: ${typeMeta.label} — ${draft.selectedSizes[0] ?? typeMeta.defaultSize} ml`}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="variant-sku">SKU (Auto if blank)</Label>
          <Input
            id="variant-sku"
            disabled={isReadOnly}
            value={draft.sku}
            onChange={(e) => onChange((prev) => ({ ...prev, sku: e.target.value.toUpperCase() }))}
            placeholder={`Auto (${typeMeta.skuCode})`}
            className="font-mono text-xs"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor="variant-note">Note shown to shoppers (Optional)</Label>
          <span
            id="variant-note-count"
            className={cn(
              'font-mono text-xs tabular-nums',
              noteTooLong ? 'text-status-danger-ink' : 'text-muted',
            )}
          >
            {noteLength}/{VARIANT_NOTE_MAX}
          </span>
        </div>
        <Textarea
          id="variant-note"
          rows={2}
          disabled={isReadOnly}
          value={draft.note}
          aria-invalid={noteTooLong}
          aria-describedby={
            noteTooLong ? 'variant-note-count variant-note-error' : 'variant-note-count'
          }
          onChange={(e) => onChange((prev) => ({ ...prev, note: e.target.value }))}
          placeholder="e.g. Decanted from a 2025 batch into a glass atomizer"
          className={cn('min-h-16', noteTooLong && 'border-status-danger-border')}
        />
        {noteTooLong ? (
          <p id="variant-note-error" className="text-status-danger-ink text-xs font-medium">
            Shorten the note to {VARIANT_NOTE_MAX} characters or fewer.
          </p>
        ) : null}
      </div>

      {/* Variant images: shown when shoppers pick this variant */}
      <div className="space-y-2">
        <Label>Variant Images (Optional)</Label>
        <p className="text-walnut text-xs">
          Shown when shoppers pick this variant. Leave empty to use the main product images.
        </p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {draft.images.map((image) => (
            <div
              key={image.id ?? image.imageUrl}
              className="border-ledger bg-paper relative overflow-hidden rounded-md border"
            >
              <img
                src={image.imageUrl}
                alt={image.altText || 'Variant image'}
                className="h-20 w-full object-cover"
              />
              {!isReadOnly ? (
                <button
                  type="button"
                  aria-label="Remove variant image"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      images: prev.images.filter((i) => i.imageUrl !== image.imageUrl),
                    }))
                  }
                  className="bg-paper/90 text-walnut hover:text-btn-red absolute top-1 right-1 cursor-pointer rounded-sm p-1"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ))}
          {!isReadOnly ? (
            <button
              type="button"
              disabled={isUploadingImages}
              onClick={() => imageInputRef.current?.click()}
              className="border-strong text-walnut hover:text-espresso flex h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs disabled:cursor-wait disabled:opacity-60"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{isUploadingImages ? 'Uploading...' : 'Upload'}</span>
            </button>
          ) : null}
        </div>
        {draft.images.length === 0 && isReadOnly ? (
          <p className="text-muted text-xs">No variant images.</p>
        ) : null}
        <input
          ref={imageInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          aria-label="Upload variant images"
          className="hidden"
          onChange={(e) => {
            onUploadImages(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {/* Live Price Preview */}
      {rawSelling > 0 ? (
        <div className="border-ledger bg-paper flex flex-wrap items-center justify-between gap-2 rounded-md border px-3.5 py-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-walnut">Customer Price:</span>
            <span className="text-espresso font-mono font-semibold">
              ৳{netSelling.toLocaleString('en-US')}
            </span>
            {rawDiscount > 0 && netSelling < rawSelling ? (
              <span className="text-muted font-mono line-through">
                ৳{rawSelling.toLocaleString('en-US')}
              </span>
            ) : null}
          </div>
          {estimatedMargin !== null ? (
            <span
              className={cn(
                'font-mono font-medium',
                estimatedMargin >= 0 ? 'text-status-success-ink' : 'text-status-danger-ink',
              )}
            >
              Est. Margin: {estimatedMargin >= 0 ? '+' : ''}৳
              {estimatedMargin.toLocaleString('en-US')}
            </span>
          ) : null}
        </div>
      ) : null}

      {!isReadOnly ? (
        <div className="flex items-center justify-end gap-2 pt-1">
          {isEditing ? (
            <Button type="button" variant="outline" size="md" onClick={onCancelEdit}>
              Cancel Edit
            </Button>
          ) : null}
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={isUploadingImages}
            onClick={onSubmit}
          >
            {isEditing ? 'Update Variant' : `Add ${typeMeta.shortLabel} Variant`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Shown under a locked stock field: saved stock is changed only from Inventory. */
export function StockInInventoryHint({ id }: { id: string }): React.JSX.Element {
  return (
    <p id={id} className="text-walnut text-xs">
      Change stock in{' '}
      <Link href="/inventory" className="text-espresso font-medium underline underline-offset-2">
        Inventory
      </Link>
      , so every change is logged.
    </p>
  );
}
