'use client';

import * as React from 'react';
import { discountError, type ProductDiscountType } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useProductWorkspace } from '@/components/products/product-workspace-provider';
import { useCan } from '@/lib/use-admin-session';

export function TabPricing(): React.JSX.Element {
  const {
    state,
    isReadOnly,
    isSaving,
    savingIntent,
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
  const seesCost = useCan('products.costPrice');
  const discountedSellingPrice = Math.max(0, sellingNum - discountAmount);
  const discountProblem = discountError(sellingNum, state.discountType, discountVal);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="border-ledger bg-paper flex flex-col justify-between rounded-xl border p-6">
          <div className="space-y-4">
            <h2 className="text-espresso text-lg font-semibold">Pricing &amp; Discount</h2>

            {seesCost ? (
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
                  placeholder="0"
                />
              </div>
            ) : null}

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
                placeholder="0"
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
                  aria-invalid={discountProblem ? true : undefined}
                  aria-describedby={discountProblem ? 'base-discount-error' : undefined}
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
              {discountProblem ? (
                <p id="base-discount-error" className="text-status-danger-ink text-xs font-medium">
                  {discountProblem}.
                </p>
              ) : null}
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
                    ...(seesCost ? { basePurchasePrice: '' } : {}),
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
      </div>

      {/* Bottom Right Next CTA */}
      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="primary" size="lg" onClick={() => goToTab('seo')}>
          Next
        </Button>
      </div>
    </div>
  );
}
