'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Award, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BrandFormModal } from '@/components/brands/brand-form-modal';
import { deleteBrand, listAdminBrands, type AdminBrandRecord } from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';
import { useAdminSession } from '@/lib/use-admin-session';

type BrandFilterTab = 'all' | 'marquee' | 'needs-logo' | 'inactive';

export default function BrandsManagementPage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const { isReadOnly } = useAdminSession();

  const [search, setSearch] = React.useState('');
  const [filterTab, setFilterTab] = React.useState<BrandFilterTab>('all');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingBrand, setEditingBrand] = React.useState<AdminBrandRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const brandsQuery = useQuery({
    queryKey: ['admin', 'brands', 'full'],
    queryFn: listAdminBrands,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBrand(id),
    onSuccess: async () => {
      setConfirmDeleteId(null);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'brands'] });
    },
    onError: (err) => {
      setConfirmDeleteId(null);
      setActionError(
        err instanceof ApiError ? err.message : 'Unable to delete brand. Check linked products.',
      );
    },
  });

  const allBrands = React.useMemo(() => brandsQuery.data ?? [], [brandsQuery.data]);

  const filteredBrands = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return allBrands.filter((brand) => {
      if (filterTab === 'marquee' && (!brand.isActive || !brand.logoUrl)) return false;
      if (filterTab === 'needs-logo' && Boolean(brand.logoUrl)) return false;
      if (filterTab === 'inactive' && brand.isActive) return false;
      if (!q) return true;
      return (
        brand.name.toLowerCase().includes(q) ||
        brand.slug.toLowerCase().includes(q) ||
        (brand.countryOfOrigin ?? '').toLowerCase().includes(q)
      );
    });
  }, [allBrands, filterTab, search]);

  const marqueeCount = React.useMemo(
    () => allBrands.filter((b) => b.isActive && Boolean(b.logoUrl)).length,
    [allBrands],
  );

  const handleSaved = async (): Promise<void> => {
    setActionError(null);
    await queryClient.invalidateQueries({ queryKey: ['admin', 'brands'] });
  };

  return (
    <div className="mx-auto w-full max-w-[1360px] flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-espresso text-2xl font-bold tracking-tight">Brands</h1>
            <Badge variant="neutral">{allBrands.length} total</Badge>
            <Badge variant="confirmed">{marqueeCount} in homepage marquee</Badge>
          </div>
          <p className="text-walnut mt-1 text-sm">
            Manage perfume houses and upload brand logos to display in the customer storefront
            homepage marquee.
          </p>
        </div>

        {!isReadOnly ? (
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setEditingBrand(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Brand</span>
          </Button>
        ) : null}
      </div>

      {actionError ? (
        <div
          role="alert"
          className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-4 py-3 text-xs font-medium"
        >
          {actionError}
        </div>
      ) : null}

      {/* Filter & Search Bar */}
      <div className="border-strong bg-paper shadow-sheet flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
        <div className="bg-linen inline-flex flex-wrap rounded-md p-0.5">
          {(
            [
              { id: 'all', label: 'All Brands' },
              { id: 'marquee', label: 'In Marquee' },
              { id: 'needs-logo', label: 'Needs Logo' },
              { id: 'inactive', label: 'Inactive' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={
                filterTab === tab.id
                  ? 'bg-elevated text-espresso shadow-sheet cursor-pointer rounded-sm px-3 py-1.5 text-xs font-semibold'
                  : 'text-walnut hover:text-espresso cursor-pointer rounded-sm px-3 py-1.5 text-xs font-medium'
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="text-muted pointer-events-none absolute top-2.5 left-2.5 h-4 w-4" />
          <Input
            type="search"
            aria-label="Search brands by name, slug, or country"
            placeholder="Search brand, slug, country..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {/* Brands Table */}
      <div className="border-strong bg-paper shadow-sheet overflow-hidden rounded-lg border">
        {brandsQuery.isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-busy="true" aria-label="Loading brands">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : brandsQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Unable to load brands</p>
              <p className="text-walnut text-xs">
                {brandsQuery.error instanceof Error
                  ? brandsQuery.error.message
                  : 'Check backend API connectivity and retry.'}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void brandsQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : filteredBrands.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Award className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">No brands found</h2>
              <p className="text-walnut text-xs">
                {search || filterTab !== 'all'
                  ? 'Try adjusting your search or status filter.'
                  : 'Add your first fragrance house with a logo to showcase it on the storefront.'}
              </p>
            </div>
            {!isReadOnly ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setEditingBrand(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Brand</span>
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-ledger bg-linen text-walnut border-b text-xs font-semibold">
                  <th className="px-4 py-3">Marquee Logo</th>
                  <th className="px-4 py-3">Brand</th>
                  <th className="px-4 py-3">Origin</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Marquee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-ledger divide-y">
                {filteredBrands.map((brand) => {
                  const isInMarquee = brand.isActive && Boolean(brand.logoUrl);

                  return (
                    <tr key={brand.id} className="hover:bg-canvas transition-colors duration-150">
                      <td className="px-4 py-3">
                        {brand.logoUrl ? (
                          <div className="bg-sidebar flex h-11 w-28 items-center justify-center rounded-sm px-2.5">
                            <img
                              src={brand.logoUrl}
                              alt={`${brand.name} logo`}
                              className="max-h-7 max-w-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="border-ledger bg-linen text-muted flex h-11 w-28 items-center justify-center rounded-sm border border-dashed text-[11px]">
                            No logo
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-espresso font-semibold">{brand.name}</div>
                        <div className="text-muted font-mono text-xs">/{brand.slug}</div>
                      </td>
                      <td className="text-walnut px-4 py-3 text-xs">
                        {brand.countryOfOrigin || '—'}
                      </td>
                      <td className="text-espresso px-4 py-3 font-mono text-xs">
                        {brand.productCount ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            isInMarquee ? 'confirmed' : brand.logoUrl ? 'neutral' : 'pending'
                          }
                        >
                          {isInMarquee ? 'Visible' : brand.logoUrl ? 'Hidden' : 'Needs Logo'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={brand.isActive ? 'confirmed' : 'neutral'}>
                          {brand.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isReadOnly ? (
                          confirmDeleteId === brand.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                disabled={deleteMutation.isPending}
                                onClick={() => deleteMutation.mutate(brand.id)}
                              >
                                {deleteMutation.isPending ? 'Deleting...' : 'Confirm'}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Edit ${brand.name}`}
                                onClick={() => {
                                  setEditingBrand(brand);
                                  setModalOpen(true);
                                }}
                                className="border-ledger bg-paper text-walnut hover:text-espresso inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${brand.name}`}
                                onClick={() => {
                                  setActionError(null);
                                  setConfirmDeleteId(brand.id);
                                }}
                                className="border-ledger bg-paper text-walnut hover:text-btn-red inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <BrandFormModal
        isOpen={modalOpen}
        initialBrand={editingBrand}
        onClose={() => setModalOpen(false)}
        onSaved={() => void handleSaved()}
      />
    </div>
  );
}
