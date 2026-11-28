'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ExternalLink, Package, Plus, RefreshCw, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listAdminProducts } from '@/lib/admin-products-client';
import { useAdminSession } from '@/lib/use-admin-session';
import { formatBdt } from '@/lib/utils';

function ProductsPageContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isReadOnly } = useAdminSession();

  const initialStatus = (searchParams?.get('status') ?? 'all') as 'all' | 'active' | 'draft';
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'active' | 'draft'>(initialStatus);

  React.useEffect(() => {
    setStatusFilter(initialStatus);
  }, [initialStatus]);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const productsQuery = useQuery({
    queryKey: ['admin', 'products', { status: statusFilter, search: debouncedSearch }],
    queryFn: () => listAdminProducts({ status: statusFilter, search: debouncedSearch, limit: 50 }),
  });

  const handleStatusTab = (next: 'all' | 'active' | 'draft'): void => {
    setStatusFilter(next);
    const url = next === 'all' ? '/products' : `/products?status=${next}`;
    router.replace(url);
  };

  const items = productsQuery.data?.data ?? [];

  return (
    <div className="mx-auto w-full max-w-[1360px] flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">
            {statusFilter === 'draft' ? 'Product Drafts' : 'All Fragrances'}
          </h1>
          <p className="text-walnut mt-1 text-sm">
            Manage Ruvlora perfumes, olfactory notes, BDT pricing, and variants.
          </p>
        </div>

        {!isReadOnly ? (
          <Link href="/products/new">
            <Button variant="primary" size="md">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add New Product</span>
            </Button>
          </Link>
        ) : null}
      </div>

      {/* Filters Bar */}
      <div className="border-strong bg-paper shadow-sheet flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
        <div className="bg-linen inline-flex rounded-md p-0.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Published' },
              { id: 'draft', label: 'Drafts' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleStatusTab(tab.id)}
              className={
                statusFilter === tab.id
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
            aria-label="Search fragrances by name, slug, or brand"
            placeholder="Search fragrance, brand, slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {/* Catalog Table */}
      <div className="border-strong bg-paper shadow-sheet overflow-hidden rounded-lg border">
        {productsQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading products"
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : productsQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">
                Unable to load fragrance catalog
              </p>
              <p className="text-walnut text-xs">
                {productsQuery.error instanceof Error
                  ? productsQuery.error.message
                  : 'Check API connection and retry.'}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void productsQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Package className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">No fragrances found</h2>
              <p className="text-walnut text-xs">
                {debouncedSearch
                  ? 'Try adjusting your search query or switching status filter.'
                  : 'Create your first fragrance product to populate the catalog.'}
              </p>
            </div>
            {!isReadOnly ? (
              <Link href="/products/new">
                <Button variant="primary" size="sm">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add New Product</span>
                </Button>
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-ledger bg-linen text-walnut border-b text-xs font-semibold">
                  <th className="px-4 py-3">Fragrance</th>
                  <th className="px-4 py-3">Brand</th>
                  <th className="px-4 py-3">Profile</th>
                  <th className="px-4 py-3">Variants &amp; Stock</th>
                  <th className="px-4 py-3 text-right">Base Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-ledger divide-y">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas transition-colors duration-150">
                    <td className="px-4 py-3">
                      <Link
                        href={`/products/${item.id}/information`}
                        className="text-espresso font-semibold hover:underline"
                      >
                        {item.name}
                      </Link>
                      <div className="text-muted mt-0.5 font-mono text-xs">/{item.slug}</div>
                    </td>
                    <td className="text-walnut px-4 py-3 text-xs font-medium">
                      {item.brandName ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="code">{item.concentration}</Badge>
                        <Badge variant="neutral">{item.gender}</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="text-espresso font-medium">{item.variantCount} sizes</span>
                      <span className="text-muted"> · {item.totalStock} units</span>
                    </td>
                    <td className="text-espresso px-4 py-3 text-right font-mono text-xs font-semibold">
                      {Number(item.basePrice) > 0 ? formatBdt(Number(item.basePrice)) : 'Pending'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={item.isActive ? 'confirmed' : 'pending'}>
                        {item.isActive ? 'Published' : 'Draft'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/products/${item.id}/information`}
                        className="text-amber inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                      >
                        <span>Open</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProductsListingPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading catalog...</div>}>
      <ProductsPageContent />
    </React.Suspense>
  );
}
