'use client';

import * as React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { ProductDiscountType } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  useProductWorkspace,
  type WorkspaceVariantItem,
} from '@/components/products/product-workspace-provider';
import { slugifyText } from '@/lib/admin-products-client';
import { cn } from '@/lib/utils';

const BOTTLE_SIZES_ML = [10, 30, 50, 100, 200] as const;

export function TabVariants(): React.JSX.Element {
  const { state, isReadOnly, isSaving, savingIntent, updateState, saveDraft, goToTab } =
    useProductWorkspace();

  const [editingLocalId, setEditingLocalId] = React.useState<string | null>(null);
  const [variantName, setVariantName] = React.useState('');
  const [sku, setSku] = React.useState('');
  const [purchasePrice, setPurchasePrice] = React.useState('');
  const [sellingPrice, setSellingPrice] = React.useState('');
  const [stockQuantity, setStockQuantity] = React.useState('');
  const [discountType, setDiscountType] = React.useState<ProductDiscountType>('flat');
  const [discountValue, setDiscountValue] = React.useState('');
  const [selectedSizes, setSelectedSizes] = React.useState<number[]>([100]);
  const [customMl, setCustomMl] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);

  const toggleSize = (ml: number): void => {
    if (isReadOnly) return;
    if (editingLocalId) {
      setSelectedSizes([ml]);
      return;
    }
    setSelectedSizes((prev) =>
      prev.includes(ml) ? prev.filter((item) => item !== ml) : [...prev, ml],
    );
  };

  const handleSelectAllSizes = (): void => {
    if (isReadOnly || editingLocalId) return;
    setSelectedSizes((prev) =>
      prev.length === BOTTLE_SIZES_ML.length ? [] : [...BOTTLE_SIZES_ML],
    );
  };

  const resetBuilder = (): void => {
    setEditingLocalId(null);
    setVariantName('');
    setSku('');
    setPurchasePrice('');
    setSellingPrice('');
    setStockQuantity('');
    setDiscountType('flat');
    setDiscountValue('');
    setSelectedSizes([100]);
    setCustomMl('');
    setFormError(null);
  };

  const buildSuggestedSku = (ml: number): string => {
    const prefix =
      state.skuPrefix.trim() ||
      slugifyText(state.name || 'RUVLORA')
        .toUpperCase()
        .replace(/-/g, '')
        .slice(0, 8);
    return `${prefix}-${state.concentration.replace(/\s+/g, '').toUpperCase().slice(0, 4)}-${ml}`;
  };

  const handleAddOrUpdateVariant = (): void => {
    if (isReadOnly) return;
    setFormError(null);

    const parsedSizes = [...selectedSizes];
    const customParsed = Number.parseInt(customMl.trim(), 10);
    if (customMl.trim() && Number.isFinite(customParsed) && customParsed > 0) {
      if (!parsedSizes.includes(customParsed)) parsedSizes.push(customParsed);
    }

    if (parsedSizes.length === 0) {
      setFormError('Select at least one bottle size (ml).');
      return;
    }

    const effectiveSelling = Number(sellingPrice || state.basePrice);
    if (!Number.isFinite(effectiveSelling) || effectiveSelling <= 0) {
      setFormError(
        'Enter a valid Variant Selling Price (or set Base Selling Price in Pricing & SEO).',
      );
      return;
    }

    const effectiveStock = stockQuantity.trim()
      ? Math.max(0, Number.parseInt(stockQuantity.trim(), 10) || 0)
      : 0;

    if (editingLocalId) {
      const ml = parsedSizes[0]!;
      const nextSku = sku.trim() || buildSuggestedSku(ml);
      updateState((prev) => ({
        ...prev,
        variants: prev.variants.map((v) =>
          v.localId === editingLocalId
            ? {
                ...v,
                variantName: variantName.trim() || `${ml} ml`,
                sku: nextSku,
                volumeMl: ml,
                purchasePrice: purchasePrice || prev.basePurchasePrice,
                price: String(effectiveSelling),
                discountType,
                discountValue,
                stockQuantity: String(effectiveStock),
              }
            : v,
        ),
      }));
      resetBuilder();
      return;
    }

    const newVariants: WorkspaceVariantItem[] = parsedSizes.map((ml) => {
      const baseLabel = variantName.trim();
      const label =
        parsedSizes.length === 1 && baseLabel
          ? baseLabel
          : baseLabel
            ? `${baseLabel} (${ml} ml)`
            : `${ml} ml`;
      const resolvedSku =
        parsedSizes.length === 1 && sku.trim() ? sku.trim() : buildSuggestedSku(ml);
      return {
        localId: `var-${Date.now()}-${ml}-${Math.random().toString(36).slice(2, 6)}`,
        variantName: label,
        sku: resolvedSku,
        volumeMl: ml,
        purchasePrice: purchasePrice || state.basePurchasePrice,
        price: String(effectiveSelling),
        discountType,
        discountValue,
        stockQuantity: String(effectiveStock),
        lowStockThreshold: '5',
        isActive: true,
      };
    });

    updateState((prev) => ({
      ...prev,
      variants: [...prev.variants, ...newVariants],
    }));
    resetBuilder();
  };

  const handleEditRow = (item: WorkspaceVariantItem): void => {
    setEditingLocalId(item.localId);
    setVariantName(item.variantName);
    setSku(item.sku);
    setPurchasePrice(item.purchasePrice);
    setSellingPrice(item.price);
    setStockQuantity(item.stockQuantity);
    setDiscountType(item.discountType);
    setDiscountValue(item.discountValue);
    setSelectedSizes([item.volumeMl]);
    setFormError(null);
  };

  const handleDeleteRow = (localId: string): void => {
    if (isReadOnly) return;
    updateState((prev) => ({
      ...prev,
      variants: prev.variants.filter((v) => v.localId !== localId),
    }));
    if (editingLocalId === localId) resetBuilder();
  };

  return (
    <div className="space-y-6">
      <div className="border-ledger bg-paper rounded-xl border p-6 sm:p-8">
        <h2 className="text-espresso mb-6 text-lg font-semibold">Variants</h2>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.15fr]">
          {/* Left Builder (matching screen-3.jpg) */}
          <div className="space-y-4">
            {formError ? (
              <div
                role="alert"
                className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-3 py-2 text-xs font-medium"
              >
                {formError}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="variant-name">Variant Name</Label>
                <Input
                  id="variant-name"
                  disabled={isReadOnly}
                  value={variantName}
                  onChange={(e) => setVariantName(e.target.value)}
                  placeholder="e.g. Retail Bottle"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="variant-sku">SKU (Auto if blank)</Label>
                <Input
                  id="variant-sku"
                  disabled={isReadOnly}
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  placeholder="e.g. FA-LIQ-100"
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="variant-purchase-price">Variant Purchase Price (Optional)</Label>
                <Input
                  id="variant-purchase-price"
                  type="number"
                  min={0}
                  disabled={isReadOnly}
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  placeholder={state.basePurchasePrice || 'Purchase Price'}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="variant-selling-price" required>
                  Variant Selling Price (৳)
                </Label>
                <Input
                  id="variant-selling-price"
                  type="number"
                  min={0}
                  disabled={isReadOnly}
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  placeholder={state.basePrice || 'Selling Price'}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="variant-stock" required>
                Variant Stock
              </Label>
              <Input
                id="variant-stock"
                type="number"
                min={0}
                disabled={isReadOnly}
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                placeholder="Stock Amount"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="variant-discount">Discount (Optional)</Label>
              <div className="grid grid-cols-[120px_1fr] gap-2.5">
                <Select
                  aria-label="Variant discount type"
                  value={discountType}
                  disabled={isReadOnly}
                  onChange={(e) => setDiscountType(e.target.value as ProductDiscountType)}
                >
                  <option value="flat">Flat</option>
                  <option value="percentage">Percentage</option>
                </Select>
                <Input
                  id="variant-discount"
                  type="number"
                  min={0}
                  disabled={isReadOnly}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={discountType === 'flat' ? 'Amount in Tk.' : 'Percentage %'}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label required>Bottle Sizes (ml)</Label>
              <div className="flex flex-wrap items-center gap-2">
                {BOTTLE_SIZES_ML.map((ml) => {
                  const selected = selectedSizes.includes(ml);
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
                {!editingLocalId ? (
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={handleSelectAllSizes}
                    className="border-strong bg-paper text-walnut hover:text-espresso cursor-pointer rounded-sm border px-3 py-1.5 text-xs font-medium"
                  >
                    Select All
                  </button>
                ) : null}
                <Input
                  type="number"
                  min={1}
                  aria-label="Custom ml size"
                  placeholder="Custom ml"
                  disabled={isReadOnly}
                  value={customMl}
                  onChange={(e) => setCustomMl(e.target.value)}
                  className="h-8 w-24 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Right Variants Table (matching screen-3.jpg) */}
          <div className="flex flex-col justify-between gap-4">
            <div className="border-ledger overflow-hidden rounded-lg border">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-ledger bg-linen/70 text-espresso border-b text-xs font-semibold">
                    <th className="px-4 py-3">Variant Name</th>
                    <th className="px-3 py-3">P. Price</th>
                    <th className="px-3 py-3">S. Price</th>
                    <th className="px-3 py-3">Stock</th>
                    <th className="px-3 py-3">Discount</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-ledger divide-y">
                  {state.variants.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-muted px-4 py-10 text-center text-xs">
                        No bottle variants added yet. Select sizes and click Add Variant.
                      </td>
                    </tr>
                  ) : (
                    state.variants.map((item) => (
                      <tr key={item.localId} className="hover:bg-linen/40">
                        <td className="px-4 py-3">
                          <div className="text-espresso font-medium">{item.variantName}</div>
                          <div className="text-muted font-mono text-[11px]">{item.sku}</div>
                        </td>
                        <td className="text-walnut px-3 py-3 font-mono text-xs">
                          {item.purchasePrice ? `৳${item.purchasePrice}` : '—'}
                        </td>
                        <td className="text-espresso px-3 py-3 font-mono text-xs font-semibold">
                          ৳{item.price}
                        </td>
                        <td className="text-walnut px-3 py-3 font-mono text-xs">
                          {item.stockQuantity}
                        </td>
                        <td className="text-walnut px-3 py-3 text-xs">
                          {item.discountValue
                            ? item.discountType === 'percentage'
                              ? `${item.discountValue}%`
                              : `৳${item.discountValue}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {!isReadOnly ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Edit ${item.variantName}`}
                                onClick={() => handleEditRow(item)}
                                className="border-ledger bg-paper text-walnut hover:text-espresso inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${item.variantName}`}
                                onClick={() => handleDeleteRow(item.localId)}
                                className="border-ledger bg-paper text-walnut hover:text-btn-red inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {!isReadOnly ? (
              <div className="flex items-center justify-end gap-2">
                {editingLocalId ? (
                  <Button type="button" variant="outline" size="md" onClick={resetBuilder}>
                    Cancel Edit
                  </Button>
                ) : null}
                <Button type="button" variant="danger" size="md" onClick={handleAddOrUpdateVariant}>
                  {editingLocalId ? 'Update Variant' : 'Add Variant'}
                </Button>
              </div>
            ) : null}
          </div>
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
