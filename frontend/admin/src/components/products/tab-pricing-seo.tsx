'use client';

import * as React from 'react';
import type { ProductDiscountType } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useProductWorkspace } from '@/components/products/product-workspace-provider';

export function TabPricingSeo(): React.JSX.Element {
  const {
    state,
    isReadOnly,
    isSaving,
    savingIntent,
    setSlugLocked,
    updateState,
    resetFields,
    saveDraft,
    goToTab,
  } = useProductWorkspace();

  const sellingNum = Math.max(0, Number(state.basePrice) || 0);
  const discountVal = Math.max(0, Number(state.discountValue) || 0);
  const discountAmount =
    discountVal > 0
      ? state.discountType === 'percentage'
        ? Math.min(sellingNum, Math.round((sellingNum * discountVal) / 100))
        : Math.min(sellingNum, discountVal)
      : 0;
  const discountedSellingPrice = Math.max(0, sellingNum - discountAmount);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Card: Pricing & Discount (matching screen-2.jpg) */}
        <section className="border-ledger bg-paper flex flex-col justify-between rounded-xl border p-6">
          <div className="space-y-4">
            <h2 className="text-espresso text-lg font-semibold">Pricing &amp; Discount</h2>

            <div className="space-y-1.5">
              <Label htmlFor="base-purchase-price" required>
                Base Purchase Price (৳)
              </Label>
              <Input
                id="base-purchase-price"
                type="number"
                min={0}
                step="1"
                disabled={isReadOnly}
                value={state.basePurchasePrice}
                onChange={(e) =>
                  updateState((prev) => ({ ...prev, basePurchasePrice: e.target.value }))
                }
                placeholder="Purchase Price"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="base-selling-price" required>
                Base Selling Price (৳)
              </Label>
              <Input
                id="base-selling-price"
                type="number"
                min={0}
                step="1"
                disabled={isReadOnly}
                value={state.basePrice}
                onChange={(e) => updateState((prev) => ({ ...prev, basePrice: e.target.value }))}
                placeholder="Selling Price"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="base-discount-value">Discount (Optional)</Label>
              <div className="grid grid-cols-[140px_1fr] gap-2.5">
                <Select
                  aria-label="Discount type"
                  value={state.discountType}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      discountType: e.target.value as ProductDiscountType,
                    }))
                  }
                >
                  <option value="percentage">Percentage</option>
                  <option value="flat">Flat (৳)</option>
                </Select>
                <Input
                  id="base-discount-value"
                  type="number"
                  min={0}
                  disabled={isReadOnly}
                  value={state.discountValue}
                  onChange={(e) =>
                    updateState((prev) => ({ ...prev, discountValue: e.target.value }))
                  }
                  placeholder={
                    state.discountType === 'percentage'
                      ? 'Discount Percentage %'
                      : 'Discount Amount in Tk.'
                  }
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-espresso text-sm font-medium">Price Summary</div>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-linen rounded-md p-3">
                  <div className="text-walnut text-xs">Base Selling Price</div>
                  <div className="text-espresso mt-1 font-mono text-sm font-semibold">
                    ৳{sellingNum.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="bg-linen rounded-md p-3">
                  <div className="text-walnut text-xs">Discount Amount</div>
                  <div className="text-espresso mt-1 font-mono text-sm font-semibold">
                    ৳{discountAmount.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="bg-linen rounded-md p-3">
                  <div className="text-walnut text-xs">Discounted Price</div>
                  <div className="text-espresso mt-1 font-mono text-sm font-semibold">
                    ৳{discountedSellingPrice.toLocaleString('en-US')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {!isReadOnly ? (
            <div className="flex items-center justify-end gap-2.5 pt-6">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={isSaving}
                onClick={() =>
                  resetFields({
                    basePurchasePrice: '',
                    basePrice: '',
                    discountType: 'percentage',
                    discountValue: '',
                  })
                }
              >
                Clear All
              </Button>
              <Button
                type="button"
                variant="save"
                size="md"
                disabled={isSaving}
                onClick={() => void saveDraft()}
              >
                {savingIntent === 'draft' ? 'Saving...' : 'Save'}
              </Button>
            </div>
          ) : null}
        </section>

        {/* Right Card: On Page SEO (matching screen-2.jpg) */}
        <section className="border-ledger bg-paper flex flex-col justify-between rounded-xl border p-6">
          <div className="space-y-4">
            <h2 className="text-espresso text-lg font-semibold">On Page SEO</h2>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="seo-meta-title" required>
                  Meta Title
                </Label>
                <span className="text-muted font-mono text-[11px]">
                  {state.metaTitle.length}/60
                </span>
              </div>
              <Input
                id="seo-meta-title"
                disabled={isReadOnly}
                value={state.metaTitle}
                onChange={(e) => updateState((prev) => ({ ...prev, metaTitle: e.target.value }))}
                placeholder="e.g. Buy Liquid Brun EDP in Bangladesh — Ruvlora"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="seo-meta-description" required>
                  Meta Description
                </Label>
                <span className="text-muted font-mono text-[11px]">
                  {state.metaDescription.length}/160
                </span>
              </div>
              <Textarea
                id="seo-meta-description"
                rows={3}
                disabled={isReadOnly}
                value={state.metaDescription}
                onChange={(e) =>
                  updateState((prev) => ({ ...prev, metaDescription: e.target.value }))
                }
                placeholder="Write a concise Google search snippet for this fragrance..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="seo-url-slug" required>
                URL Slug
              </Label>
              <Input
                id="seo-url-slug"
                disabled={isReadOnly}
                value={state.slug}
                onChange={(e) => {
                  setSlugLocked(true);
                  updateState((prev) => ({ ...prev, slug: e.target.value.toLowerCase() }));
                }}
                placeholder="URL Slug"
                className="font-mono text-xs"
              />
            </div>
          </div>

          {!isReadOnly ? (
            <div className="flex items-center justify-end gap-2.5 pt-6">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={isSaving}
                onClick={() => resetFields({ metaTitle: '', metaDescription: '' })}
              >
                Clear All
              </Button>
              <Button
                type="button"
                variant="save"
                size="md"
                disabled={isSaving}
                onClick={() => void saveDraft()}
              >
                {savingIntent === 'draft' ? 'Saving...' : 'Save'}
              </Button>
            </div>
          ) : null}
        </section>
      </div>

      {/* Bottom Right Next CTA */}
      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="primary" size="lg" onClick={() => goToTab('variants')}>
          Next
        </Button>
      </div>
    </div>
  );
}
