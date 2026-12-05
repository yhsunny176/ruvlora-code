'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowRight, Loader2 } from 'lucide-react';
import { stockLevel, type AdminInventoryItem } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { StockLevelChip } from '@/components/inventory/inventory-table';
import {
  adjustInventory,
  forcedDirection,
  MANUAL_CHANGE_LABELS,
  NOTE_MAX_LENGTH,
  planAdjustment,
  type AdjustDirection,
  type ManualChangeType,
} from '@/lib/admin-inventory-client';
import { cn } from '@/lib/utils';

const CHANGE_TYPES: readonly ManualChangeType[] = [
  'manual_restock',
  'manual_adjustment',
  'damage_writeoff',
];

const CHANGE_HINTS: Record<ManualChangeType, string> = {
  manual_restock: 'New units arrived.',
  manual_adjustment: 'Fix a miscount after checking the shelf.',
  damage_writeoff: 'Broken, leaking or unsellable units.',
};

export interface AdjustDialogProps {
  item: AdminInventoryItem;
  onClose: () => void;
}

const pillClass = (active: boolean) =>
  cn(
    'focus-within:ring-focus-ring flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2',
    active
      ? 'border-espresso bg-linen text-espresso font-medium'
      : 'border-strong text-walnut hover:border-walnut',
  );

/** Add or remove units of one variant; every change needs a note for the stock history. */
export function AdjustDialog({ item, onClose }: AdjustDialogProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const [changeType, setChangeType] = React.useState<ManualChangeType>('manual_restock');
  const [direction, setDirection] = React.useState<AdjustDirection>('add');
  const [quantity, setQuantity] = React.useState('');
  const [note, setNote] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);

  const plan = planAdjustment({
    currentStock: item.stockQuantity,
    changeType,
    direction,
    quantity,
    note,
  });
  const forced = forcedDirection(changeType);
  const quantityError =
    !plan.ok && plan.field === 'quantity' && (submitted || quantity !== '') ? plan.message : null;
  const noteError = !plan.ok && plan.field === 'note' && submitted ? plan.message : null;

  const mutation = useMutation({
    mutationFn: adjustInventory,
    onSuccess: async (result) => {
      toast.success(`${result.sku}: stock ${result.previousStock} → ${result.newStock}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'inventory'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] }),
      ]);
      onClose();
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Could not save the stock change.');
    },
  });

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    setSubmitted(true);
    if (!plan.ok || mutation.isPending) return;
    mutation.mutate({
      variantId: item.variantId,
      quantityChange: plan.quantityChange,
      changeType,
      note,
    });
  };

  const formId = `adjust-form-${item.variantId}`;
  const quantityId = `${formId}-qty`;
  const noteId = `${formId}-note`;

  return (
    <Modal
      title="Adjust stock"
      description={`${item.productName} · ${item.volumeMl} ml · ${item.sku}`}
      onClose={onClose}
      locked={mutation.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="save" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Save change
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4" noValidate>
        <fieldset className="space-y-2">
          <legend className="text-espresso mb-1 text-sm font-medium">Reason</legend>
          <div className="flex flex-wrap gap-2">
            {CHANGE_TYPES.map((type) => (
              <label key={type} className={pillClass(changeType === type)}>
                <input
                  type="radio"
                  name="changeType"
                  value={type}
                  checked={changeType === type}
                  onChange={() => setChangeType(type)}
                  className="accent-btn-blue"
                />
                {MANUAL_CHANGE_LABELS[type]}
              </label>
            ))}
          </div>
          <p className="text-muted text-xs">{CHANGE_HINTS[changeType]}</p>
        </fieldset>

        {forced === null ? (
          <fieldset className="space-y-2">
            <legend className="text-espresso mb-1 text-sm font-medium">Direction</legend>
            <div className="flex flex-wrap gap-2">
              {(['add', 'remove'] as const).map((dir) => (
                <label key={dir} className={pillClass(direction === dir)}>
                  <input
                    type="radio"
                    name="direction"
                    value={dir}
                    checked={direction === dir}
                    onChange={() => setDirection(dir)}
                    className="accent-btn-blue"
                  />
                  {dir === 'add' ? 'Add units' : 'Remove units'}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor={quantityId}>
            {(forced ?? direction) === 'add' ? 'Units to add' : 'Units to remove'}
          </Label>
          <Input
            id={quantityId}
            inputMode="numeric"
            autoComplete="off"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            aria-invalid={quantityError ? true : undefined}
            aria-describedby={quantityError ? `${quantityId}-error` : undefined}
            className="w-40 tabular-nums"
          />
          {quantityError ? (
            <p id={`${quantityId}-error`} className="text-status-danger-ink text-xs">
              {quantityError}
            </p>
          ) : null}
        </div>

        <div
          className="bg-linen flex flex-wrap items-center gap-3 rounded-md px-3 py-2.5 text-sm"
          aria-live="polite"
        >
          <span className="text-walnut">Stock</span>
          <span className="text-espresso font-semibold tabular-nums">{item.stockQuantity}</span>
          <ArrowRight className="text-muted h-4 w-4" aria-hidden="true" />
          {plan.ok ? (
            <>
              <span className="text-espresso font-semibold tabular-nums">{plan.newStock}</span>
              <StockLevelChip level={stockLevel(plan.newStock, item.lowStockThreshold)} />
            </>
          ) : (
            <span className="text-muted">—</span>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={noteId}>Note (required)</Label>
          <Textarea
            id={noteId}
            value={note}
            maxLength={NOTE_MAX_LENGTH}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Shipment from supplier, invoice #4411"
            aria-invalid={noteError ? true : undefined}
            aria-describedby={noteError ? `${noteId}-error` : undefined}
            className="min-h-20"
          />
          {noteError ? (
            <p id={`${noteId}-error`} className="text-status-danger-ink text-xs">
              {noteError}
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
