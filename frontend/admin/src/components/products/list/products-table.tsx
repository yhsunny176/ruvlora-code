'use client';

import * as React from 'react';
import Link from 'next/link';
import { ExternalLink, Eye, Package } from 'lucide-react';
import type { AdminStockState } from '@ruvlora/shared';
import { Switch } from '@/components/ui/switch';
import type { AdminProductListItem } from '@/lib/admin-products-client';
import { storefrontProductUrl } from '@/lib/env';
import { useCan } from '@/lib/use-admin-session';
import { formatDiscountLabel, formatListDate, STOCK_STATE_LABELS } from '@/lib/product-list-format';
import { cn, formatBdt } from '@/lib/utils';

const STOCK_TONES: Record<AdminStockState, { chip: string; dot: string }> = {
  in_stock: { chip: 'bg-status-success-bg text-status-success-ink', dot: 'bg-status-success-ink' },
  low_stock: { chip: 'bg-status-warning-bg text-status-warning-ink', dot: 'bg-btn-yellow' },
  out_of_stock: { chip: 'bg-status-danger-bg text-status-danger-ink', dot: 'bg-btn-red' },
};

const checkboxClass =
  'accent-btn-blue border-strong h-4 w-4 cursor-pointer rounded-sm align-middle disabled:cursor-not-allowed';

export interface ProductsTableProps {
  items: AdminProductListItem[];
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onTogglePage: (selectAll: boolean) => void;
  selectable: boolean;
  /** Publish/unpublish one product. Omit to hide the switch. */
  onTogglePublish?: ((item: AdminProductListItem) => void) | undefined;
  /** Products whose publish switch is saving. */
  pendingIds?: ReadonlySet<string> | undefined;
  /** Staff can see the switch but not change it. */
  canManage?: boolean | undefined;
  onView?: ((item: AdminProductListItem) => void) | undefined;
}

const iconButtonClass =
  'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none';

export function ProductsTable({
  items,
  selectedIds,
  onToggle,
  onTogglePage,
  selectable,
  onTogglePublish,
  pendingIds,
  canManage = false,
  onView,
}: ProductsTableProps): React.JSX.Element {
  const headerRef = React.useRef<HTMLInputElement>(null);
  const seesCost = useCan('products.costPrice');
  const selectedOnPage = items.filter((item) => selectedIds.has(item.id)).length;
  const allSelected = items.length > 0 && selectedOnPage === items.length;

  React.useEffect(() => {
    if (headerRef.current) {
      headerRef.current.indeterminate = selectedOnPage > 0 && !allSelected;
    }
  }, [selectedOnPage, allSelected]);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-ledger text-espresso border-b text-sm font-semibold">
            <th scope="col" className="w-12 py-3.5 pr-2 pl-4">
              {selectable ? (
                <input
                  ref={headerRef}
                  type="checkbox"
                  className={checkboxClass}
                  checked={allSelected}
                  onChange={() => onTogglePage(!allSelected)}
                  aria-label={allSelected ? 'Deselect all on this page' : 'Select all on this page'}
                />
              ) : null}
            </th>
            <th scope="col" className="px-3 py-3.5">
              Product Name
            </th>
            <th scope="col" className="px-3 py-3.5">
              Brand
            </th>
            <th scope="col" className="px-3 py-3.5">
              SKU
            </th>
            <th scope="col" className="px-3 py-3.5">
              Created
            </th>
            <th scope="col" className="px-3 py-3.5">
              Stock
            </th>
            {seesCost ? (
              <th scope="col" className="px-3 py-3.5 text-right">
                P. Price
              </th>
            ) : null}
            <th scope="col" className="px-3 py-3.5 text-right">
              S. Price
            </th>
            <th scope="col" className="px-3 py-3.5">
              Discount
            </th>
            <th scope="col" className="px-3 py-3.5">
              Status
            </th>
            <th scope="col" className="py-3.5 pr-4 pl-3">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-ledger divide-y">
          {items.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const discount = formatDiscountLabel(item.discountType, item.discountValue);
            const tone = STOCK_TONES[item.stockState];
            const purchase = Number(item.purchasePrice ?? 0);
            const sale = Number(item.price);
            return (
              <tr
                key={item.id}
                className={cn(
                  'transition-colors duration-150',
                  isSelected ? 'bg-linen' : 'hover:bg-linen/60',
                )}
              >
                <td className="py-3 pr-2 pl-4">
                  {selectable ? (
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={isSelected}
                      onChange={() => onToggle(item.id)}
                      aria-label={`Select ${item.name}`}
                    />
                  ) : null}
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-3">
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
                    <div className="min-w-0">
                      <Link
                        href={`/products/${item.id}/information`}
                        title={item.name}
                        className="text-espresso hover:text-amber block max-w-56 truncate font-medium underline underline-offset-2"
                      >
                        {item.name}
                      </Link>
                      <span className="text-muted text-xs">
                        {item.concentration} · {item.variantCount}{' '}
                        {item.variantCount === 1 ? 'size' : 'sizes'}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="text-espresso px-3 py-3">{item.brandName ?? '—'}</td>
                <td className="px-3 py-3">
                  <span
                    title={item.sku ?? undefined}
                    className="text-espresso block max-w-32 truncate"
                  >
                    {item.sku ?? '—'}
                  </span>
                </td>
                <td className="text-espresso px-3 py-3 tabular-nums">
                  {formatListDate(item.createdAt)}
                </td>
                <td className="px-3 py-3">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
                      tone.chip,
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} aria-hidden="true" />
                    {STOCK_STATE_LABELS[item.stockState]}
                  </span>
                  <span className="text-muted mt-0.5 block text-xs tabular-nums">
                    {item.totalStock} {item.totalStock === 1 ? 'unit' : 'units'}
                  </span>
                </td>
                {seesCost ? (
                  <td className="text-espresso px-3 py-3 text-right tabular-nums">
                    {purchase > 0 ? formatBdt(purchase) : '—'}
                  </td>
                ) : null}
                <td className="text-espresso px-3 py-3 text-right tabular-nums">
                  {sale > 0 ? formatBdt(sale) : '—'}
                </td>
                <td className="px-3 py-3">
                  <span
                    className={cn(
                      'inline-block rounded-sm px-1.5 py-0.5 text-sm tabular-nums',
                      discount === 'None'
                        ? 'bg-linen text-walnut'
                        : 'bg-status-warning-bg text-status-warning-ink font-medium',
                    )}
                  >
                    {discount}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <span
                    className={cn(
                      'inline-block rounded-sm px-1.5 py-0.5 text-sm font-medium',
                      item.isActive
                        ? 'bg-status-info-bg text-status-info-ink'
                        : 'bg-linen text-espresso',
                    )}
                  >
                    {item.isActive ? 'Published' : 'Draft'}
                  </span>
                </td>
                <td className="py-3 pr-4 pl-3">
                  <div className="flex items-center gap-1">
                    {onTogglePublish ? (
                      <span
                        title={
                          canManage
                            ? item.isActive
                              ? 'Unpublish'
                              : 'Publish'
                            : 'You need permission to publish'
                        }
                        className="mr-1 inline-flex"
                      >
                        <Switch
                          checked={item.isActive}
                          disabled={!canManage || pendingIds?.has(item.id)}
                          onCheckedChange={() => onTogglePublish(item)}
                          ariaLabel={`Published: ${item.name}`}
                        />
                      </span>
                    ) : null}
                    {(() => {
                      const href = item.isActive ? storefrontProductUrl(item.slug) : null;
                      return href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={iconButtonClass}
                          aria-label={`Open ${item.name} on the storefront (new tab)`}
                          title="Open on storefront"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      ) : (
                        <span
                          className="text-muted inline-flex h-8 w-8 items-center justify-center opacity-40"
                          title={
                            item.isActive
                              ? 'Storefront URL is not configured'
                              : 'Publish to view on the storefront'
                          }
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </span>
                      );
                    })()}
                    {onView ? (
                      <button
                        type="button"
                        className={iconButtonClass}
                        onClick={() => onView(item)}
                        aria-label={`View details of ${item.name}`}
                        title="View details"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
