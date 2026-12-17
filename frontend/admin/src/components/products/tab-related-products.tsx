'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Package, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useProductWorkspace } from '@/components/products/product-workspace-provider';
import { RelatedProductsMultiSelect } from '@/components/products/related-products-multi-select';
import { listAdminProducts } from '@/lib/admin-products-client';
import { useCan } from '@/lib/use-admin-session';

export function TabRelatedProducts(): React.JSX.Element {
  const {
    productId,
    state,
    isReadOnly,
    isSaving,
    savingIntent,
    updateState,
    saveDraft,
    publishProduct,
    isActive,
  } = useProductWorkspace();
  const canPublish = useCan('products.publish');

  const [selectedProductIds, setSelectedProductIds] = React.useState<string[]>([]);

  const catalogQuery = useQuery({
    queryKey: ['admin', 'products', { status: 'all', limit: 100 }],
    queryFn: () => listAdminProducts({ status: 'all', limit: 100 }),
    staleTime: 60_000,
  });

  const selectedIds = new Set(state.relatedProducts.map((r) => r.id));
  const candidateProducts = (catalogQuery.data?.data ?? []).filter(
    (item) => item.id !== productId && !selectedIds.has(item.id),
  );

  const handleAddRelated = (): void => {
    if (selectedProductIds.length === 0 || isReadOnly) return;
    const picked = selectedProductIds.flatMap((id) => {
      const found = candidateProducts.find((item) => item.id === id);
      return found ? [found] : [];
    });
    if (picked.length === 0) return;

    updateState((prev) => {
      const existing = new Set(prev.relatedProducts.map((r) => r.id));
      return {
        ...prev,
        relatedProducts: [
          ...prev.relatedProducts,
          ...picked
            .filter((item) => !existing.has(item.id))
            .map((item) => ({
              id: item.id,
              name: item.name,
              slug: item.slug,
              basePrice: item.price,
              primaryImage: item.primaryImage,
            })),
        ],
      };
    });
    setSelectedProductIds([]);
  };

  const handleRemoveRelated = (id: string): void => {
    if (isReadOnly) return;
    updateState((prev) => ({
      ...prev,
      relatedProducts: prev.relatedProducts.filter((r) => r.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="border-ledger bg-paper space-y-5 rounded-xl border p-6 sm:p-8">
        <h2 className="text-espresso text-lg font-semibold">Related Products</h2>

        {!isReadOnly ? (
          <div className="space-y-1.5">
            <Label htmlFor="related-product-select">Add Related Products (Optional)</Label>
            <RelatedProductsMultiSelect
              id="related-product-select"
              options={candidateProducts.map((item) => ({
                id: item.id,
                name: item.name,
                brandName: item.brandName ?? null,
              }))}
              selectedIds={selectedProductIds}
              onChange={setSelectedProductIds}
            />
          </div>
        ) : null}

        {/* Related Products Table matching screen-6.jpg */}
        <div className="border-ledger overflow-hidden rounded-lg border">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-ledger bg-linen/70 text-espresso border-b text-xs font-semibold">
                <th className="w-20 px-4 py-3">Image</th>
                <th className="px-4 py-3">Product Name</th>
                <th className="w-24 px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-ledger divide-y">
              {state.relatedProducts.length === 0 ? (
                <tr>
                  <td colSpan={3} className="text-muted px-4 py-8 text-center text-xs">
                    No related products
                  </td>
                </tr>
              ) : (
                state.relatedProducts.map((item) => (
                  <tr key={item.id} className="hover:bg-linen/40">
                    <td className="px-4 py-3">
                      <div className="bg-linen border-ledger flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border">
                        {item.primaryImage ? (
                          <img
                            src={item.primaryImage}
                            alt=""
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <Package className="text-muted h-4 w-4" aria-hidden="true" />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-espresso font-medium">{item.name}</div>
                      <div className="text-muted font-mono text-xs">/{item.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!isReadOnly ? (
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => handleRemoveRelated(item.id)}
                          className="border-ledger bg-paper text-walnut hover:text-btn-red inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!isReadOnly ? (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="danger"
              size="md"
              disabled={selectedProductIds.length === 0}
              onClick={handleAddRelated}
            >
              {selectedProductIds.length > 1
                ? `Add ${selectedProductIds.length} Related Products`
                : 'Add Related Product'}
            </Button>
          </div>
        ) : null}
      </div>

      {/* Bottom Right Final Save Draft (Purple) + Save & Publish (Blue) */}
      {!isReadOnly ? (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button
            type="button"
            variant="save"
            size="lg"
            disabled={isSaving}
            onClick={() => void saveDraft()}
          >
            {savingIntent === 'draft' ? 'Saving...' : isActive ? 'Save' : 'Save Draft'}
          </Button>
          {canPublish ? (
            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={isSaving}
              onClick={() => void publishProduct()}
            >
              {savingIntent === 'publish' ? 'Publishing...' : 'Save & Publish'}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
