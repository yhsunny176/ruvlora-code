'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import {
  BLOCK_REASON_MAX,
  adminCustomerKeys,
  blockAdminCustomer,
  unblockAdminCustomer,
  validateBlockReason,
} from '@/lib/admin-customers-client';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

export interface CustomerBlockDialogProps {
  customer: { id: string; name: string; phone: string };
  /** `block` asks for a reason; `unblock` only confirms. */
  action: 'block' | 'unblock';
  onClose: () => void;
}

/** Block (reason required) or unblock a customer's phone on the COD blocklist. */
export function CustomerBlockDialog({
  customer,
  action,
  onClose,
}: CustomerBlockDialogProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const [reason, setReason] = React.useState('');
  const [touched, setTouched] = React.useState(false);
  const error = action === 'block' ? validateBlockReason(reason) : null;

  const mutation = useMutation({
    mutationFn: () =>
      action === 'block'
        ? blockAdminCustomer(customer.id, reason.trim()).then(() => undefined)
        : unblockAdminCustomer(customer.id),
    onSuccess: async () => {
      toast.success(
        action === 'block'
          ? `${customer.phone} is blocked from Cash on Delivery orders.`
          : `${customer.phone} can order again.`,
      );
      await queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all });
      onClose();
    },
    onError: (e) =>
      toast.error(
        errorMessage(
          e,
          action === 'block' ? 'Couldn’t block the customer.' : 'Couldn’t unblock the customer.',
        ),
      ),
  });

  const submit = (): void => {
    setTouched(true);
    if (!error) mutation.mutate();
  };

  return (
    <Modal
      title={action === 'block' ? `Block ${customer.name}?` : `Unblock ${customer.name}?`}
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            variant={action === 'block' ? 'danger' : 'save'}
            disabled={mutation.isPending}
            onClick={submit}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {action === 'block' ? 'Block' : 'Unblock'}
          </Button>
        </>
      }
    >
      {action === 'block' ? (
        <div className="space-y-3">
          <p className="text-walnut text-sm">
            Checkout will reject new orders from{' '}
            <span className="text-espresso font-medium tabular-nums">{customer.phone}</span>. Only
            the owner can still place a manual order for this number.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="block-reason">Reason</Label>
            <Textarea
              id="block-reason"
              value={reason}
              maxLength={BLOCK_REASON_MAX + 50}
              rows={3}
              placeholder="e.g. Refused 3 parcels at the door"
              aria-invalid={touched && Boolean(error)}
              aria-describedby={touched && error ? 'block-reason-error' : undefined}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
            />
            {touched && error ? (
              <p id="block-reason-error" className="text-status-danger-ink text-xs">
                {error}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="text-walnut text-sm">
          <span className="text-espresso font-medium tabular-nums">{customer.phone}</span> will be
          removed from the blocklist and can place Cash on Delivery orders again.
        </p>
      )}
    </Modal>
  );
}
