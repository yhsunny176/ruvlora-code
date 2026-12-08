'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminBlockedEntity, BlockedEntityType } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import {
  addToBlocklist,
  adminBlocklistKeys,
  blocklistFormToInput,
  removeFromBlocklist,
  type BlocklistFormField,
} from '@/lib/admin-blocklist-client';
import { BLOCK_REASON_MAX, adminCustomerKeys } from '@/lib/admin-customers-client';
import { cn } from '@/lib/utils';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const typeName = (type: BlockedEntityType) => (type === 'ip' ? 'IP address' : 'phone number');

/** Customer "Blocked" status reads the blocklist, so both caches go stale together. */
function useRefreshBlocklist(): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: adminBlocklistKeys.all }),
      queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all }),
    ]);
  };
}

export function BlocklistAddDialog({
  initialType,
  onClose,
}: {
  initialType: BlockedEntityType;
  onClose: () => void;
}): React.JSX.Element {
  const refresh = useRefreshBlocklist();
  const [type, setType] = React.useState<BlockedEntityType>(initialType);
  const [value, setValue] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [errors, setErrors] = React.useState<Partial<Record<BlocklistFormField, string>>>({});

  const clearError = (field: BlocklistFormField): void =>
    setErrors((prev) => {
      const { [field]: _removed, ...rest } = prev;
      return rest;
    });

  const mutation = useMutation({
    mutationFn: addToBlocklist,
    onSuccess: async (entry) => {
      toast.success(`${entry.value} is blocked from Cash on Delivery orders.`);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, `Couldn’t block this ${typeName(type)}.`)),
  });

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = blocklistFormToInput({ type, value, reason });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    mutation.mutate(result.input);
  };

  return (
    <Modal
      title="Add to blocklist"
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            type="submit"
            form="blocklist-add-form"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Block
          </Button>
        </>
      }
    >
      <form id="blocklist-add-form" className="space-y-4" onSubmit={submit} noValidate>
        <fieldset className="space-y-1.5">
          <legend className="text-espresso mb-1.5 text-sm font-medium">Type</legend>
          <div className="bg-linen inline-flex rounded-md p-1">
            {(['phone', 'ip'] as const).map((t) => (
              <label
                key={t}
                className={cn(
                  'has-focus-visible:ring-focus-ring flex h-8 cursor-pointer items-center rounded-sm px-4 text-sm transition-colors duration-150 has-focus-visible:ring-2',
                  type === t
                    ? 'bg-paper text-espresso font-medium shadow-sm'
                    : 'text-walnut hover:text-espresso',
                )}
              >
                <input
                  type="radio"
                  name="blocklist-type"
                  value={t}
                  checked={type === t}
                  onChange={() => {
                    setType(t);
                    clearError('value');
                  }}
                  className="sr-only"
                />
                {t === 'ip' ? 'IP address' : 'Phone number'}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="space-y-1.5">
          <Label htmlFor="blocklist-value">{type === 'ip' ? 'IP address' : 'Phone number'}</Label>
          <Input
            id="blocklist-value"
            value={value}
            inputMode={type === 'phone' ? 'tel' : 'text'}
            autoComplete="off"
            maxLength={100}
            placeholder={type === 'ip' ? 'e.g. 103.4.145.2' : 'e.g. 01712345678'}
            aria-invalid={errors.value ? true : undefined}
            aria-describedby={errors.value ? 'blocklist-value-error' : undefined}
            onChange={(e) => {
              setValue(e.target.value);
              clearError('value');
            }}
          />
          {errors.value ? (
            <p id="blocklist-value-error" className="text-status-danger-ink text-xs">
              {errors.value}
            </p>
          ) : type === 'phone' ? (
            <p className="text-walnut text-xs">+880 numbers are saved as 01….</p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="blocklist-reason">Reason</Label>
          <Textarea
            id="blocklist-reason"
            value={reason}
            rows={3}
            maxLength={BLOCK_REASON_MAX + 50}
            placeholder="e.g. Fake orders, refused 3 parcels"
            aria-invalid={errors.reason ? true : undefined}
            aria-describedby={errors.reason ? 'blocklist-reason-error' : undefined}
            onChange={(e) => {
              setReason(e.target.value);
              clearError('reason');
            }}
          />
          {errors.reason ? (
            <p id="blocklist-reason-error" className="text-status-danger-ink text-xs">
              {errors.reason}
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}

export function BlocklistRemoveDialog({
  entry,
  onClose,
}: {
  entry: AdminBlockedEntity;
  onClose: () => void;
}): React.JSX.Element {
  const refresh = useRefreshBlocklist();
  const mutation = useMutation({
    mutationFn: () => removeFromBlocklist(entry.id),
    onSuccess: async () => {
      toast.success(`${entry.value} can place orders again.`);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, 'Couldn’t remove the entry.')),
  });

  return (
    <Modal
      title={`Remove ${entry.value}?`}
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="save" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Remove
          </Button>
        </>
      }
    >
      <p className="text-walnut text-sm">
        This {typeName(entry.type)}{' '}
        <span className="text-espresso font-medium tabular-nums">{entry.value}</span> will be able
        to place Cash on Delivery orders again.
        {entry.reason ? ` It was blocked for: “${entry.reason}”.` : ''}
      </p>
    </Modal>
  );
}
