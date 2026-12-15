'use client';

import * as React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { ProductVariantType } from '@ruvlora/shared';
import { Badge } from '@/components/ui/badge';
import type { WorkspaceVariantItem } from '@/components/products/product-workspace-provider';
import { useCan } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';
import {
  VARIANT_TYPES_ORDER,
  computeNetVariantPrice,
  getVariantTypeShortLabel,
} from './variant-types';

export interface VariantsLedgerTableProps {
  variants: WorkspaceVariantItem[];
  editingLocalId: string | null;
  isReadOnly: boolean;
  mainMissing?: boolean;
  onSetupMain?: () => void;
  onEdit: (item: WorkspaceVariantItem) => void;
  onDelete: (localId: string) => void;
}

type FilterOption = 'all' | ProductVariantType;

export function VariantsLedgerTable({
  variants,
  editingLocalId,
  mainMissing = false,
  onSetupMain,
  isReadOnly,
  onEdit,
  onDelete,
}: VariantsLedgerTableProps): React.JSX.Element {
  const [filter, setFilter] = React.useState<FilterOption>('all');
  const seesCost = useCan('products.costPrice');

  const filtered = React.useMemo(() => {
    if (filter === 'all') return variants;
    return variants.filter((v) => v.variantType === filter);
  }, [variants, filter]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-espresso text-sm font-semibold">Variants ({variants.length})</h3>

        <div className="bg-linen inline-flex flex-wrap rounded-md p-0.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={cn(
              'cursor-pointer rounded-sm px-2.5 py-1 text-xs transition-colors duration-150',
              filter === 'all'
                ? 'bg-elevated text-espresso shadow-sheet font-medium'
                : 'text-walnut hover:text-espresso font-medium',
            )}
          >
            All
          </button>
          {VARIANT_TYPES_ORDER.map((type) => {
            const count = variants.filter((v) => v.variantType === type).length;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setFilter(type)}
                className={cn(
                  'cursor-pointer rounded-sm px-2.5 py-1 text-xs transition-colors duration-150',
                  filter === type
                    ? 'bg-elevated text-espresso shadow-sheet font-medium'
                    : 'text-walnut hover:text-espresso font-medium',
                )}
              >
                {getVariantTypeShortLabel(type)} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-ledger overflow-x-auto rounded-lg border">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-ledger bg-linen/70 text-espresso border-b text-xs font-semibold">
              <th className="px-3.5 py-2.5">Variant</th>
              {seesCost ? <th className="px-3 py-2.5">P. Price</th> : null}
              <th className="px-3 py-2.5">S. Price</th>
              <th className="px-3 py-2.5">Stock</th>
              <th className="px-3.5 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-ledger divide-y">
            {mainMissing ? (
              <tr className="bg-linen/40">
                <td colSpan={seesCost ? 4 : 3} className="text-walnut px-3.5 py-3 text-xs">
                  <Badge variant="pending">Main</Badge>
                  <span className="ml-2">Set a bottle size to create the main variant</span>
                </td>
                <td className="px-3.5 py-3 text-right">
                  <button
                    type="button"
                    onClick={onSetupMain}
                    className="text-btn-blue cursor-pointer text-xs font-medium hover:underline"
                  >
                    Set up
                  </button>
                </td>
              </tr>
            ) : null}
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={seesCost ? 5 : 4}
                  className="text-walnut px-4 py-10 text-center text-xs"
                >
                  {variants.length === 0 ? 'No variants yet' : 'None in this format'}
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const selling = Number(item.price) || 0;
                const discount = Number(item.discountValue) || 0;
                const net = computeNetVariantPrice(selling, item.discountType, discount);
                const isRowEditing = editingLocalId === item.localId;

                return (
                  <tr
                    key={item.localId}
                    className={cn(
                      'transition-colors duration-150',
                      isRowEditing ? 'bg-amber-wash/40' : 'hover:bg-linen/40',
                    )}
                  >
                    <td className="px-3.5 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="code">{getVariantTypeShortLabel(item.variantType)}</Badge>
                        <span className="text-espresso text-xs font-medium">
                          {item.volumeMl} ml
                        </span>
                        {item.isMain ? <Badge variant="confirmed">Main</Badge> : null}
                        {item.note?.trim() ? (
                          <Badge variant="neutral" title={item.note.trim()}>
                            Note
                          </Badge>
                        ) : null}
                      </div>
                      <div className="text-walnut mt-0.5 text-xs">{item.variantName}</div>
                      <div className="text-muted font-mono text-xs">{item.sku}</div>
                    </td>
                    {seesCost ? (
                      <td className="text-walnut px-3 py-3 font-mono text-xs">
                        {item.purchasePrice ? `৳${item.purchasePrice}` : '—'}
                      </td>
                    ) : null}
                    <td className="px-3 py-3 font-mono text-xs">
                      <div className="text-espresso font-semibold">৳{net}</div>
                      {discount > 0 && net < selling ? (
                        <div className="text-muted text-xs line-through">৳{selling}</div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs">
                      <span
                        className={cn(
                          'font-medium',
                          Number(item.stockQuantity) > 0
                            ? 'text-espresso'
                            : 'text-status-danger-ink',
                        )}
                      >
                        {item.stockQuantity}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      {item.isMain ? (
                        <span className="text-muted text-xs">Locked</span>
                      ) : !isReadOnly ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Edit ${item.variantName}`}
                            onClick={() => onEdit(item)}
                            className="border-ledger bg-paper text-walnut hover:text-espresso inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${item.variantName}`}
                            onClick={() => onDelete(item.localId)}
                            className="border-ledger bg-paper text-walnut hover:text-btn-red inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
