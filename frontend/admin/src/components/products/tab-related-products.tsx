'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useProductWorkspace } from '@/components/products/product-workspace-provider';
import { listAdminProducts } from '@/lib/admin-products-client';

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
  } = useProductWorkspace();

  const [selectedProductId, setSelectedProductId] = React.useState('');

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
    if (!selectedProductId || isReadOnly) return;
    const found = candidateProducts.find((item) => item.id === selectedProductId);
    if (!found) return;

    updateState((prev) => ({
      ...prev,
      relatedProducts: [
        ...prev.relatedProducts,
        {
          id: found.id,
          name: found.name,
          slug: found.slug,
          basePrice: found.basePrice,
          primaryImage: found.primaryImage,
        },
      ],
    }));
    setSelectedProductId('');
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
            <Label htmlFor="related-product-select">Add Related Product (Optional)</Label>
            <Select
              id="related-product-select"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
            >
              <option value="">Select Product</option>
              {candidateProducts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} {item.brandName ? `(${item.brandName})` : ''}
                </option>
              ))}
            </Select>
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
                    No related fragrances selected. Select a fragrance above to cross-sell.
                  </td>
                </tr>
              ) : (
                state.relatedProducts.map((item) => (
                  <tr key={item.id} className="hover:bg-linen/40">
                    <td className="px-4 py-3">
                      {item.primaryImage ? (
                        <img
                          src={item.primaryImage}
                          alt={item.name}
                          className="bg-linen h-10 w-10 rounded-sm object-cover"
                        />
                      ) : (
                        <div className="bg-linen h-10 w-10 rounded-sm" aria-hidden="true" />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-espresso font-medium">{item.name}</div>
                      <div className="text-muted font-mono text-[11px]">/{item.slug}</div>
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
              disabled={!selectedProductId}
              onClick={handleAddRelated}
            >
              Add Related Product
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
            {savingIntent === 'draft' ? 'Saving...' : 'Save Draft'}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={isSaving}
            onClick={() => void publishProduct()}
          >
            {savingIntent === 'publish' ? 'Publishing...' : 'Save & Publish'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
