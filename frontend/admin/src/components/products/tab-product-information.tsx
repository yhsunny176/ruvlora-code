'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FragranceConcentrationEnum,
  GenderEnum,
  LongevityEnum,
  SillageEnum,
  ScentFamilyEnum,
  SeasonEnum,
  StockStatusEnum,
  type FragranceConcentration,
  type Gender,
  type Longevity,
  type Sillage,
  type ScentFamily,
  type Season,
  type StockStatus,
} from '@ruvlora/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { EMPTY_PROSEMIRROR_DOC, TiptapEditor } from '@/components/editor/tiptap-editor';
import { NoteTierInputs } from '@/components/products/note-tier-inputs';
import { QuickBrandDialog } from '@/components/products/quick-brand-dialog';
import { TagChipInput } from '@/components/products/tag-chip-input';
import { HighlightsEditor } from '@/components/products/highlights-editor';
import { StockInInventoryHint } from '@/components/products/variants/variant-builder-form';
import { useProductWorkspace } from '@/components/products/product-workspace-provider';
import { listBrands, slugifyText, type AdminBrandRecord } from '@/lib/admin-products-client';
import { cn } from '@/lib/utils';

const GENDER_LABELS: Record<Gender, string> = {
  unisex: 'Unisex',
  male: 'Men',
  female: 'Women',
};

const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
  pre_order: 'Pre-Order',
};

const LONGEVITY_LABELS: Record<Longevity, string> = {
  moderate: 'Moderate (4–6 hrs)',
  long_lasting: 'Long-Lasting (6–10 hrs)',
  eternal: 'Eternal (12+ hrs)',
};

const SILLAGE_LABELS: Record<Sillage, string> = {
  intimate: 'Intimate (close to skin)',
  moderate: "Moderate (arm's length)",
  strong: 'Strong (fills a room)',
  enormous: 'Enormous (whole room)',
};

export function TabProductInformation(): React.JSX.Element {
  const queryClient = useQueryClient();
  const {
    state,
    isReadOnly,
    isSaving,
    savingIntent,
    slugLocked,
    setSlugLocked,
    updateState,
    resetFields,
    saveDraft,
    goToTab,
  } = useProductWorkspace();

  const [showSlugInput, setShowSlugInput] = React.useState(false);
  const [brandDialogOpen, setBrandDialogOpen] = React.useState(false);
  const [extraBrands, setExtraBrands] = React.useState<AdminBrandRecord[]>([]);

  const brandsQuery = useQuery({
    queryKey: ['admin', 'brands'],
    queryFn: listBrands,
    staleTime: 60_000,
  });

  const brands = React.useMemo(() => {
    const base = brandsQuery.data ?? [];
    const seen = new Set(base.map((b) => b.id));
    return [...base, ...extraBrands.filter((b) => !seen.has(b.id))];
  }, [brandsQuery.data, extraBrands]);

  const handleNameChange = (nextName: string): void => {
    updateState((prev) => ({
      ...prev,
      name: nextName,
      slug: !slugLocked ? slugifyText(nextName) : prev.slug,
    }));
  };

  const toggleSeason = (season: Season): void => {
    if (isReadOnly) return;
    updateState((prev) => {
      const exists = prev.seasons.includes(season);
      return {
        ...prev,
        seasons: exists
          ? prev.seasons.filter((entry) => entry !== season)
          : [...prev.seasons, season],
      };
    });
  };

  const handleClear = (): void => {
    if (isReadOnly) return;
    resetFields({
      name: '',
      slug: '',
      brandId: '',
      concentration: 'EDP',
      gender: 'unisex',
      scentFamily: '',
      longevity: '',
      sillage: '',
      seasons: [],
      skuPrefix: '',
      mainVolumeMl: '',
      mainStockQuantity: '',
      mainSku: '',
      tags: [],
      stockStatus: 'in_stock',
      isFeatured: false,
      isNewArrival: false,
      shortDescription: '',
      descriptionJson: EMPTY_PROSEMIRROR_DOC,
      features: [],
      notes: [],
    });
    setSlugLocked(false);
  };

  return (
    <div className="border-ledger bg-paper rounded-xl border p-6 sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-espresso text-lg font-semibold">Product Information</h2>
        {isReadOnly ? <Badge variant="neutral">Read-only (Staff)</Badge> : null}
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
          {/* LEFT COLUMN */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="product-name" required>
                  Product Name
                </Label>
                {!isReadOnly ? (
                  <button
                    type="button"
                    onClick={() => setShowSlugInput((prev) => !prev)}
                    className="text-btn-blue cursor-pointer text-xs font-medium hover:underline"
                  >
                    {showSlugInput ? 'Hide slug' : 'Edit slug'}
                  </button>
                ) : null}
              </div>
              <Input
                id="product-name"
                value={state.name}
                disabled={isReadOnly}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Enter Product Name here"
              />

              {showSlugInput ? (
                <div className="pt-1.5">
                  <Label htmlFor="product-slug" required className="mb-1 text-xs">
                    URL Slug
                  </Label>
                  <Input
                    id="product-slug"
                    value={state.slug}
                    disabled={isReadOnly}
                    onChange={(e) => {
                      setSlugLocked(true);
                      updateState((prev) => ({
                        ...prev,
                        slug: e.target.value.toLowerCase(),
                      }));
                    }}
                    placeholder="liquid-brun-eau-de-parfum"
                    className="h-9 font-mono text-xs"
                  />
                </div>
              ) : (
                <p className="text-muted truncate font-mono text-xs">
                  /product/{state.slug || 'auto-generated-slug'}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="product-brand" required>
                  Brand
                </Label>
                {!isReadOnly ? (
                  <button
                    type="button"
                    onClick={() => setBrandDialogOpen(true)}
                    className="text-btn-blue cursor-pointer text-xs font-medium hover:underline"
                  >
                    + Add Brand
                  </button>
                ) : null}
              </div>
              <Select
                id="product-brand"
                value={state.brandId}
                disabled={isReadOnly}
                onChange={(e) => updateState((prev) => ({ ...prev, brandId: e.target.value }))}
              >
                <option value="">Select Brand</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="product-concentration" required>
                  Concentration
                </Label>
                <Select
                  id="product-concentration"
                  value={state.concentration}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      concentration: e.target.value as FragranceConcentration,
                    }))
                  }
                >
                  {FragranceConcentrationEnum.options.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product-gender" required>
                  Gender
                </Label>
                <Select
                  id="product-gender"
                  value={state.gender}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({ ...prev, gender: e.target.value as Gender }))
                  }
                >
                  {GenderEnum.options.map((g) => (
                    <option key={g} value={g}>
                      {GENDER_LABELS[g]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="product-scent-family" required>
                  Scent Family
                </Label>
                <Select
                  id="product-scent-family"
                  value={state.scentFamily}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      scentFamily: e.target.value as ScentFamily | '',
                    }))
                  }
                >
                  <option value="">Select Scent Family</option>
                  {ScentFamilyEnum.options.map((family) => (
                    <option key={family} value={family}>
                      {family}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product-longevity" required>
                  Longevity
                </Label>
                <Select
                  id="product-longevity"
                  value={state.longevity}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      longevity: e.target.value as Longevity | '',
                    }))
                  }
                >
                  <option value="">Select Longevity</option>
                  {LongevityEnum.options.map((item) => (
                    <option key={item} value={item}>
                      {LONGEVITY_LABELS[item]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product-sillage">Projection</Label>
                <Select
                  id="product-sillage"
                  value={state.sillage}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      sillage: e.target.value as Sillage | '',
                    }))
                  }
                >
                  <option value="">Not set (hidden on product page)</option>
                  {SillageEnum.options.map((item) => (
                    <option key={item} value={item}>
                      {SILLAGE_LABELS[item]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label required>Best Season</Label>
              <div className="flex flex-wrap gap-1.5">
                {SeasonEnum.options.map((season) => {
                  const selected = state.seasons.includes(season);
                  return (
                    <button
                      key={season}
                      type="button"
                      disabled={isReadOnly}
                      aria-pressed={selected}
                      onClick={() => toggleSeason(season)}
                      className={cn(
                        'cursor-pointer rounded-sm border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60',
                        selected
                          ? 'border-btn-blue bg-btn-blue text-white'
                          : 'border-strong bg-paper text-walnut hover:text-espresso',
                      )}
                    >
                      {season}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="product-tags" required>
                Tags
              </Label>
              <TagChipInput
                id="product-tags"
                tags={state.tags}
                disabled={isReadOnly}
                onChange={(nextTags) => updateState((prev) => ({ ...prev, tags: nextTags }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="product-stock-status" required>
                  Stock Status
                </Label>
                <Select
                  id="product-stock-status"
                  value={state.stockStatus}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      stockStatus: e.target.value as StockStatus,
                    }))
                  }
                >
                  {StockStatusEnum.options.map((status) => (
                    <option key={status} value={status}>
                      {STOCK_STATUS_LABELS[status]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product-sku-prefix">SKU Prefix (Optional)</Label>
                <Input
                  id="product-sku-prefix"
                  value={state.skuPrefix}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      skuPrefix: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="e.g. FA-LIQBRUN"
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-espresso text-sm font-medium">Main Variant</div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="main-variant-ml" required>
                    Bottle Size (ml)
                  </Label>
                  <Input
                    id="main-variant-ml"
                    type="number"
                    min={1}
                    step="1"
                    value={state.mainVolumeMl}
                    disabled={isReadOnly}
                    onChange={(e) =>
                      updateState((prev) => ({ ...prev, mainVolumeMl: e.target.value }))
                    }
                    placeholder="e.g. 100"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="main-variant-stock">Stock Quantity</Label>
                  <Input
                    id="main-variant-stock"
                    type="number"
                    min={0}
                    step="1"
                    value={state.mainStockQuantity}
                    disabled={isReadOnly || Boolean(state.mainVariantId)}
                    aria-describedby={state.mainVariantId ? 'main-variant-stock-hint' : undefined}
                    onChange={(e) =>
                      updateState((prev) => ({ ...prev, mainStockQuantity: e.target.value }))
                    }
                    placeholder="0"
                  />
                  {state.mainVariantId ? (
                    <StockInInventoryHint id="main-variant-stock-hint" />
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="main-variant-sku">SKU (Optional)</Label>
                  <Input
                    id="main-variant-sku"
                    value={state.mainSku}
                    disabled={isReadOnly}
                    onChange={(e) =>
                      updateState((prev) => ({ ...prev, mainSku: e.target.value.toUpperCase() }))
                    }
                    placeholder="Auto-generated"
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="text-espresso inline-flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={state.isFeatured}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({ ...prev, isFeatured: e.target.checked }))
                  }
                  className="border-strong accent-btn-blue h-4 w-4 rounded-xs"
                />
                <span>Featured</span>
              </label>

              <label className="text-espresso inline-flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={state.isNewArrival}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({ ...prev, isNewArrival: e.target.checked }))
                  }
                  className="border-strong accent-btn-blue h-4 w-4 rounded-xs"
                />
                <span>New Arrival</span>
              </label>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="product-short-description" required>
                  Short Description
                </Label>
                <span className="text-muted font-mono text-xs">
                  {state.shortDescription.length}/400
                </span>
              </div>
              <Textarea
                id="product-short-description"
                rows={3}
                maxLength={400}
                disabled={isReadOnly}
                value={state.shortDescription}
                onChange={(e) =>
                  updateState((prev) => ({ ...prev, shortDescription: e.target.value }))
                }
                placeholder="Two or three sentences for product cards"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="product-long-description" required>
                Long Description
              </Label>
              <TiptapEditor
                id="product-long-description"
                value={state.descriptionJson}
                disabled={isReadOnly || isSaving}
                onChange={(nextJson) =>
                  updateState((prev) => ({ ...prev, descriptionJson: nextJson }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="product-features" required>
                Features
              </Label>
              <HighlightsEditor
                id="product-features"
                features={state.features}
                disabled={isReadOnly}
                onChange={(nextFeatures) =>
                  updateState((prev) => ({ ...prev, features: nextFeatures }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label required>Fragrance Notes</Label>
              <NoteTierInputs
                notes={state.notes}
                disabled={isReadOnly}
                onChange={(nextNotes) => updateState((prev) => ({ ...prev, notes: nextNotes }))}
              />
            </div>
          </div>
        </div>

        {/* Bottom-Right Action Buttons: Clear All, Save Draft (Purple), Next (Blue) */}
        {!isReadOnly ? (
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isSaving}
              onClick={handleClear}
            >
              Clear All
            </Button>
            <Button
              type="button"
              variant="save"
              size="lg"
              disabled={isSaving}
              onClick={() => void saveDraft()}
            >
              {savingIntent === 'draft' ? 'Saving...' : 'Save'}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={isSaving}
              onClick={() => goToTab('pricing')}
            >
              Next
            </Button>
          </div>
        ) : null}
      </div>

      <QuickBrandDialog
        isOpen={brandDialogOpen}
        onClose={() => setBrandDialogOpen(false)}
        onCreated={(created) => {
          setExtraBrands((prev) => [...prev, created]);
          updateState((prev) => ({ ...prev, brandId: created.id }));
          void queryClient.invalidateQueries({ queryKey: ['admin', 'brands'] });
        }}
      />
    </div>
  );
}
