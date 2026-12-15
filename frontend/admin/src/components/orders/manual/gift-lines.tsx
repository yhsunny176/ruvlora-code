'use client';

import * as React from 'react';
import { Gift } from 'lucide-react';
import type { AdminVariantSearchItem } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { OrderLineRow } from '@/components/orders/manual/order-line-row';
import { VariantPicker } from '@/components/orders/manual/variant-picker';
import { lineMaxQuantity, type ManualOrderLine } from '@/lib/manual-order';

export interface GiftLinesProps {
  /** Every line of the order (paid and gift), for the shared stock cap. */
  items: readonly ManualOrderLine[];
  /** Rows are read-only. */
  locked: boolean;
  /** Show the "Add a gift" button and picker. */
  canAdd: boolean;
  onAdd: (variant: AdminVariantSearchItem) => void;
  onQuantity: (line: ManualOrderLine, quantity: number) => void;
  onRemove: (line: ManualOrderLine) => void;
  onGiftPrice: (line: ManualOrderLine, price: string | undefined) => void;
  /** Units the saved order already holds (edit), added back to what the picker shows. */
  held?: ReadonlyMap<string, number> | undefined;
}

/** "Free gifts" block of the Products card: gift rows plus a collapsed gift picker. */
export function GiftLines({
  items,
  locked,
  canAdd,
  onAdd,
  onQuantity,
  onRemove,
  onGiftPrice,
  held,
}: GiftLinesProps): React.JSX.Element | null {
  const headingId = React.useId();
  const pickerId = React.useId();
  const toggleRef = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false);

  const gifts = items.filter((line) => line.isGift);
  const giftIds = React.useMemo(
    () => new Set(items.filter((l) => l.isGift).map((l) => l.variant.variantId)),
    [items],
  );
  /** Units of each variant already taken by paid lines (the picker shows what is left). */
  const reserved = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const l of items) {
      if (!l.isGift) map.set(l.variant.variantId, (map.get(l.variant.variantId) ?? 0) + l.quantity);
    }
    return map;
  }, [items]);
  const pickerReserved = React.useMemo(() => {
    if (!held?.size) return reserved;
    const map = new Map(reserved);
    for (const [variantId, units] of held) {
      map.set(variantId, (map.get(variantId) ?? 0) - units);
    }
    return map;
  }, [reserved, held]);

  if (!canAdd && gifts.length === 0) return null;

  const close = (): void => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <section aria-labelledby={headingId} className="border-ledger space-y-2 border-t pt-3">
      <h3 id={headingId} className="text-espresso text-sm font-medium">
        Gifts
      </h3>
      {gifts.length > 0 ? (
        <ul className="divide-ledger divide-y">
          {gifts.map((line) => (
            <OrderLineRow
              key={line.variant.variantId}
              line={line}
              max={lineMaxQuantity(items, line)}
              shared={reserved.has(line.variant.variantId)}
              locked={locked}
              onQuantity={(quantity) => onQuantity(line, quantity)}
              onRemove={() => onRemove(line)}
              onGiftPrice={(price) => onGiftPrice(line, price)}
            />
          ))}
        </ul>
      ) : null}
      {canAdd ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Button
              ref={toggleRef}
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={open}
              aria-controls={pickerId}
              onClick={() => setOpen((v) => !v)}
              className="min-h-11 sm:min-h-9"
            >
              <Gift className="h-4 w-4" aria-hidden="true" />
              {open ? 'Done adding gifts' : 'Add a gift'}
            </Button>
            <p className="text-muted text-xs">Free or at a special price. Stock still goes down.</p>
          </div>
          {open ? (
            <div id={pickerId}>
              <VariantPicker
                addedIds={giftIds}
                reserved={pickerReserved}
                onAdd={onAdd}
                autoFocus
                onEscape={close}
                label="Search the gift by product, brand or SKU"
                placeholder="Search the gift: product, brand or SKU"
                listLabel="Matching gifts"
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
