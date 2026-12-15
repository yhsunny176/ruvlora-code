'use client';

import * as React from 'react';
import { Gift, Minus, Package, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ManualOrderLine } from '@/lib/manual-order';
import { formatBdt } from '@/lib/utils';

export interface OrderLineRowProps {
  line: ManualOrderLine;
  /** Highest quantity allowed (stock shared with the variant's other line, max 50). */
  max: number;
  /** The variant also has a line of the other kind (paid/gift) in this order. */
  shared: boolean;
  locked: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}

/** One product line of the manual order form: paid, or a free gift (badge, "Free"). */
export function OrderLineRow({
  line,
  max,
  shared,
  locked,
  onQuantity,
  onRemove,
}: OrderLineRowProps): React.JSX.Element {
  const { variant, quantity } = line;
  const gift = line.isGift === true;
  const name = gift ? `gift ${variant.productName}` : variant.productName;
  const stockNote = shared
    ? `${max} left after ${gift ? 'paid' : 'gift'} line`
    : `${variant.stock} in stock`;

  return (
    <li className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap">
      <span className="bg-linen border-ledger flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border">
        {variant.image ? (
          <img src={variant.image} alt="" className="h-full w-full object-cover" />
        ) : (
          <Package className="text-muted h-4 w-4" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="text-espresso flex flex-wrap items-center gap-2 font-medium">
          {variant.productName}
          {gift ? (
            <Badge variant="confirmed">
              <Gift className="h-3 w-3" aria-hidden="true" />
              Gift
            </Badge>
          ) : null}
        </span>
        <span className="text-walnut block text-xs">
          {variant.variantLabel} · {variant.sku} ·{' '}
          {locked ? `${variant.stock} in stock` : stockNote}
        </span>
        <span className="text-xs tabular-nums">
          {gift ? (
            <>
              <span className="text-muted mr-1 line-through">
                {formatBdt(variant.originalUnitPrice)}
              </span>
              <span className="text-espresso">Free</span>
            </>
          ) : (
            <>
              {variant.originalUnitPrice > variant.unitPrice ? (
                <span className="text-muted mr-1 line-through">
                  {formatBdt(variant.originalUnitPrice)}
                </span>
              ) : null}
              <span className="text-espresso">{formatBdt(variant.unitPrice)} each</span>
            </>
          )}
        </span>
      </span>
      {/* Phones: quantity, total and remove share one row under the name; sm+: same row as it. */}
      <span className="flex w-full items-center gap-2 sm:contents">
        {locked ? (
          <span className="text-espresso tabular-nums">× {quantity}</span>
        ) : (
          <span className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 w-11 px-0 sm:h-9 sm:w-9"
              disabled={quantity <= 1}
              onClick={() => onQuantity(quantity - 1)}
              aria-label={`Decrease quantity of ${name}`}
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Input
              type="number"
              min={1}
              max={max}
              value={quantity}
              onChange={(e) => onQuantity(Number(e.target.value) || 1)}
              aria-label={`Quantity of ${name}`}
              className="h-11 w-12 text-center tabular-nums sm:h-9 sm:w-14"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 w-11 px-0 sm:h-9 sm:w-9"
              disabled={quantity >= max}
              onClick={() => onQuantity(quantity + 1)}
              aria-label={`Increase quantity of ${name}`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </span>
        )}
        <span className="text-espresso ml-auto text-right font-medium tabular-nums sm:ml-0 sm:w-24">
          {gift ? 'Free' : formatBdt(variant.unitPrice * quantity)}
        </span>
        {locked ? null : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11 w-11 px-0 sm:h-9 sm:w-9"
            onClick={onRemove}
            aria-label={`Remove ${name}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </span>
    </li>
  );
}
