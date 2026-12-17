'use client';

import * as React from 'react';
import { Gift, Minus, Package, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { giftUnitPrice, type ManualOrderLine } from '@/lib/manual-order';
import { cn, formatBdt } from '@/lib/utils';

export interface OrderLineRowProps {
  line: ManualOrderLine;
  /** Highest quantity allowed (stock shared with the variant's other line, max 50). */
  max: number;
  /** The variant also has a line of the other kind (paid/gift) in this order. */
  shared: boolean;
  locked: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
  /** Gift rows: set a special price (as typed), or undefined for free. */
  onGiftPrice?: ((price: string | undefined) => void) | undefined;
}

const choiceClass = (active: boolean): string =>
  cn(
    'focus-visible:ring-focus-ring h-11 cursor-pointer rounded-sm px-3 text-xs transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none sm:h-8',
    active ? 'bg-paper text-espresso font-medium shadow-sm' : 'text-walnut hover:text-espresso',
  );

/** Free / Special price choice for a gift, with the price box and how much is taken off. */
function GiftPriceControl({
  line,
  onGiftPrice,
}: {
  line: ManualOrderLine;
  onGiftPrice: (price: string | undefined) => void;
}): React.JSX.Element {
  const inputId = React.useId();
  const hintId = React.useId();
  const special = line.giftPrice !== undefined;
  const price = giftUnitPrice(line);
  const worth = line.variant.originalUnitPrice;
  const hint =
    price === null
      ? `Enter 0 to ${formatBdt(worth)}`
      : price < worth
        ? `${formatBdt(worth - price)} off (${Math.round(((worth - price) / worth) * 100)}%)`
        : 'Full price';

  return (
    <span className="mt-2 flex flex-wrap items-center gap-2">
      <span
        role="radiogroup"
        aria-label={`Price of gift ${line.variant.productName}`}
        className="bg-linen inline-flex rounded-md p-0.5"
      >
        <button
          type="button"
          role="radio"
          aria-checked={!special}
          className={choiceClass(!special)}
          onClick={() => onGiftPrice(undefined)}
        >
          Free
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={special}
          className={choiceClass(special)}
          onClick={() => {
            if (!special) onGiftPrice('');
          }}
        >
          Special price
        </button>
      </span>
      {special ? (
        <span className="flex items-center gap-2">
          <label htmlFor={inputId} className="sr-only">
            Special price per unit for gift {line.variant.productName}
          </label>
          <span className="relative">
            <span className="text-walnut pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm">
              ৳
            </span>
            <Input
              id={inputId}
              type="number"
              inputMode="decimal"
              min={0}
              max={worth}
              autoFocus
              value={line.giftPrice}
              onChange={(e) => onGiftPrice(e.target.value)}
              aria-describedby={hintId}
              aria-invalid={price === null ? true : undefined}
              className="h-11 w-28 pl-6 tabular-nums sm:h-8"
            />
          </span>
          <span
            id={hintId}
            className={cn(
              'text-xs',
              price === null ? 'text-status-danger-ink' : 'text-status-success-ink',
            )}
          >
            {hint}
          </span>
        </span>
      ) : null}
    </span>
  );
}

/** One product line of the manual order form: paid, or a free gift (badge, "Free"). */
export function OrderLineRow({
  line,
  max,
  shared,
  locked,
  onQuantity,
  onRemove,
  onGiftPrice,
}: OrderLineRowProps): React.JSX.Element {
  const { variant, quantity } = line;
  const gift = line.isGift === true;
  const giftPrice = gift ? giftUnitPrice(line) : null;
  /** Gift charged something (special price). */
  const charged = giftPrice !== null && giftPrice > 0;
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
              <span className="text-espresso">
                {charged ? `${formatBdt(giftPrice)} each` : 'Free'}
              </span>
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
        {gift && !locked && onGiftPrice ? (
          <GiftPriceControl line={line} onGiftPrice={onGiftPrice} />
        ) : null}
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
          {gift
            ? charged
              ? formatBdt(giftPrice * quantity)
              : 'Free'
            : formatBdt(variant.unitPrice * quantity)}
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
