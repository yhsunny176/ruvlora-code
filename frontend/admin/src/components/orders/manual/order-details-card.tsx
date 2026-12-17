'use client';

import * as React from 'react';
import { ManualOrderSourceEnum, type ManualOrderSource } from '@ruvlora/shared';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { OrderDateField } from '@/components/orders/manual/order-date-field';
import type { UpdateOrderDraft } from '@/components/orders/manual/use-order-draft';
import type { OrderEditDraft } from '@/lib/order-edit';
import { ORDER_SOURCE_LABELS } from '@/lib/order-list-format';
import { cn } from '@/lib/utils';

export interface OrderDetailsCardProps {
  draft: OrderEditDraft;
  update: UpdateOrderDraft;
  /** Order date error. */
  error: string | undefined;
  isEdit: boolean;
  /** Saved order date (edit), for the reset control. */
  initialOrderDate: string | undefined;
}

export function OrderDetailsCard({
  draft,
  update,
  error,
  isEdit,
  initialOrderDate,
}: OrderDetailsCardProps): React.JSX.Element {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Order details</CardTitle>
      </CardHeader>
      <CardBody className="space-y-4">
        {isEdit ? null : (
          <>
            <fieldset>
              <legend className="text-espresso mb-2 text-sm font-medium">Order came from</legend>
              <div className="flex flex-wrap gap-2">
                {ManualOrderSourceEnum.options.map((source: ManualOrderSource) => (
                  <label
                    key={source}
                    className={cn(
                      'focus-within:ring-focus-ring flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2',
                      draft.source === source
                        ? 'border-espresso bg-linen text-espresso font-medium'
                        : 'border-strong text-walnut hover:border-walnut',
                    )}
                  >
                    <input
                      type="radio"
                      name="source"
                      value={source}
                      checked={draft.source === source}
                      onChange={() => update({ source })}
                      className="accent-btn-blue"
                    />
                    {ORDER_SOURCE_LABELS[source]}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-espresso mb-2 text-sm font-medium">Start as</legend>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['confirmed', 'Confirmed (already agreed with the customer)'],
                    ['pending', 'Pending (call to confirm later)'],
                  ] as const
                ).map(([status, label]) => (
                  <label
                    key={status}
                    className={cn(
                      'focus-within:ring-focus-ring flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2',
                      draft.initialStatus === status
                        ? 'border-espresso bg-linen text-espresso font-medium'
                        : 'border-strong text-walnut hover:border-walnut',
                    )}
                  >
                    <input
                      type="radio"
                      name="initialStatus"
                      value={status}
                      checked={draft.initialStatus === status}
                      onChange={() => update({ initialStatus: status })}
                      className="accent-btn-blue"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <OrderDateField
          value={draft.orderDate}
          onChange={(orderDate) => update({ orderDate })}
          error={error}
          initialValue={initialOrderDate}
        />
        <div className="space-y-1.5">
          <Label htmlFor="manual-note">Order note (printed on the invoice)</Label>
          <Textarea
            id="manual-note"
            rows={2}
            maxLength={500}
            placeholder="e.g. Call before delivery"
            value={draft.note}
            onChange={(e) => update({ note: e.target.value })}
          />
        </div>
        {isEdit ? (
          <div className="space-y-1.5">
            <Label htmlFor="manual-courier-note">Courier note (internal, not printed)</Label>
            <Textarea
              id="manual-courier-note"
              rows={2}
              maxLength={500}
              value={draft.courierNote}
              onChange={(e) => update({ courierNote: e.target.value })}
            />
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
