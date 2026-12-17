'use client';

import * as React from 'react';
import type { AdminOrderDetail, AdminVariantSearchItem } from '@ruvlora/shared';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldError } from '@/components/orders/manual/field-error';
import { GiftLines } from '@/components/orders/manual/gift-lines';
import { OrderLineRow } from '@/components/orders/manual/order-line-row';
import type { UpdateOrderDraft } from '@/components/orders/manual/use-order-draft';
import { VariantPicker } from '@/components/orders/manual/variant-picker';
import { lineMaxQuantity, type ManualOrderLine } from '@/lib/manual-order';

export interface ProductsCardProps {
  items: ManualOrderLine[];
  update: UpdateOrderDraft;
  error: string | undefined;
  /** Shipped or later: lines are read-only. */
  locked: boolean;
  /** Lines of the saved order (edit), whose units catalog stock no longer counts. */
  heldItems: AdminOrderDetail['items'] | undefined;
}

export function ProductsCard({
  items,
  update,
  error,
  locked,
  heldItems,
}: ProductsCardProps): React.JSX.Element {
  const paidLines = items.filter((line) => !line.isGift);
  const addedIds = React.useMemo(
    () => new Set(items.filter((l) => !l.isGift).map((l) => l.variant.variantId)),
    [items],
  );
  /** Units the saved order already holds (edit): catalog stock no longer counts them. */
  const held = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const item of heldItems ?? []) {
      map.set(item.variantId, (map.get(item.variantId) ?? 0) + item.quantity);
    }
    return map;
  }, [heldItems]);
  /** Units each variant's gift line takes, so the product picker shows what is left. */
  const giftReserved = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const l of items) {
      if (l.isGift) map.set(l.variant.variantId, l.quantity);
    }
    for (const [variantId, units] of held) {
      map.set(variantId, (map.get(variantId) ?? 0) - units);
    }
    return map;
  }, [items, held]);

  const addVariant = (variant: AdminVariantSearchItem, isGift = false): void =>
    update({
      items: [
        ...items,
        {
          variant: { ...variant, stock: variant.stock + (held.get(variant.variantId) ?? 0) },
          quantity: 1,
          isGift,
        },
      ],
    });
  const setQuantity = (target: ManualOrderLine, quantity: number): void =>
    update({
      items: items.map((line) =>
        line === target
          ? {
              ...line,
              quantity: Math.max(1, Math.min(quantity, lineMaxQuantity(items, line))),
            }
          : line,
      ),
    });
  const setGiftPrice = (target: ManualOrderLine, giftPrice: string | undefined): void =>
    update({
      items: items.map((line) => (line === target ? { ...line, giftPrice } : line)),
    });
  const removeLine = (target: ManualOrderLine): void =>
    update({ items: items.filter((line) => line !== target) });
  const sharesVariant = (line: ManualOrderLine): boolean =>
    items.some((l) => l !== line && l.variant.variantId === line.variant.variantId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Products</CardTitle>
      </CardHeader>
      <CardBody className="space-y-3">
        {locked ? (
          <p className="bg-linen text-walnut rounded-md p-3 text-sm">
            Products and prices can only change while the order is Pending, Confirmed or Processing.
          </p>
        ) : (
          <VariantPicker
            addedIds={addedIds}
            reserved={giftReserved}
            onAdd={(variant) => addVariant(variant)}
            invalid={Boolean(error)}
            describedBy="manual-items-error"
          />
        )}
        <FieldError id="manual-items-error" message={error} />
        {items.length === 0 ? (
          <p className="text-walnut border-ledger rounded-md border border-dashed p-6 text-center text-sm">
            Search above to add a product, or add a free gift below. Prices and stock come from the
            catalog.
          </p>
        ) : paidLines.length > 0 ? (
          <ul className="divide-ledger divide-y">
            {paidLines.map((line) => (
              <OrderLineRow
                key={line.variant.variantId}
                line={line}
                max={lineMaxQuantity(items, line)}
                shared={sharesVariant(line)}
                locked={locked}
                onQuantity={(quantity) => setQuantity(line, quantity)}
                onRemove={() => removeLine(line)}
              />
            ))}
          </ul>
        ) : null}
        <GiftLines
          items={items}
          locked={locked}
          canAdd={!locked}
          held={held}
          onAdd={(variant) => addVariant(variant, true)}
          onQuantity={setQuantity}
          onRemove={removeLine}
          onGiftPrice={setGiftPrice}
        />
      </CardBody>
    </Card>
  );
}
