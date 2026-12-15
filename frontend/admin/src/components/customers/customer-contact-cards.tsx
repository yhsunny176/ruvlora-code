'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, MapPin, Pencil, Phone, Plus, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminCustomerPhoneInputSchema,
  type AdminCustomerAddress,
  type AdminCustomerDetail,
  type AdminCustomerPhone,
} from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { CustomerAddressDialog } from '@/components/customers/customer-address-dialog';
import {
  addAdminCustomerPhone,
  adminCustomerKeys,
  formatCustomerAddress,
  removeAdminCustomerAddress,
  removeAdminCustomerPhone,
  updateAdminCustomerAddress,
  updateAdminCustomerPhone,
} from '@/lib/admin-customers-client';
import { formatListDate } from '@/lib/product-list-format';
import { useCan } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const pill = 'inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium';

const iconButton =
  'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

/** Invalidates every customer query after a change, with a toast either way. */
function useCustomerChange<TArgs>(
  fn: (args: TArgs) => Promise<unknown>,
  messages: { ok: string; fail: string },
  onDone?: () => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      toast.success(messages.ok);
      await queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all });
      onDone?.();
    },
    onError: (error) => toast.error(errorMessage(error, messages.fail)),
  });
}

function ConfirmRemove({
  title,
  body,
  pending,
  onConfirm,
  onClose,
}: {
  title: string;
  body: React.ReactNode;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}): React.JSX.Element {
  return (
    <Modal
      title={title}
      onClose={onClose}
      locked={pending}
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Remove
          </Button>
        </>
      }
    >
      <p className="text-walnut text-sm">{body}</p>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

function AddPhoneForm({
  customerId,
  onDone,
}: {
  customerId: string;
  onDone: () => void;
}): React.JSX.Element {
  const id = React.useId();
  const [phone, setPhone] = React.useState('');
  const [label, setLabel] = React.useState('');
  const [isPrimary, setIsPrimary] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof addAdminCustomerPhone>[1]) =>
      addAdminCustomerPhone(customerId, input),
    onSuccess: async () => {
      toast.success('Number added.');
      await queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all });
      onDone();
    },
    onError: (e) => setError(errorMessage(e, 'Couldn’t add the number.')),
  });

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const parsed = AdminCustomerPhoneInputSchema.safeParse({ phone, label, isPrimary });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the number.');
      return;
    }
    mutation.mutate(parsed.data);
  };

  return (
    <form onSubmit={submit} noValidate className="bg-linen space-y-3 rounded-md p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${id}-phone`}>New number</Label>
          <Input
            id={`${id}-phone`}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="01XXXXXXXXX"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className="bg-paper tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-label`}>
            Label <span className="text-muted font-normal">(optional)</span>
          </Label>
          <Input
            id={`${id}-label`}
            autoComplete="off"
            placeholder="e.g. Office, Wife"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="bg-paper"
          />
        </div>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-status-danger-ink text-xs">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-espresso flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-btn-purple h-4 w-4"
            checked={isPrimary}
            onChange={(e) => setIsPrimary(e.target.checked)}
          />
          Make it the main number
        </label>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onDone} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="save" size="sm" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            Add number
          </Button>
        </div>
      </div>
    </form>
  );
}

function EditPhoneLabel({
  customerId,
  phone,
  onClose,
}: {
  customerId: string;
  phone: AdminCustomerPhone;
  onClose: () => void;
}): React.JSX.Element {
  const id = React.useId();
  const [label, setLabel] = React.useState(phone.label ?? '');
  const change = useCustomerChange(
    () => updateAdminCustomerPhone(customerId, phone.id, { label: label.trim() || null }),
    { ok: 'Label saved.', fail: 'Couldn’t save the label.' },
    onClose,
  );
  return (
    <Modal
      title={`Label for ${phone.phone}`}
      onClose={onClose}
      locked={change.isPending}
      className="sm:max-w-sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button
            variant="save"
            onClick={() => change.mutate(undefined)}
            disabled={change.isPending}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-label`}>Label</Label>
        <Input
          id={`${id}-label`}
          maxLength={30}
          autoComplete="off"
          placeholder="e.g. Office"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>
    </Modal>
  );
}

/** The customer's numbers: add, label, make main, remove (not the last one). */
export function CustomerPhonesCard({
  customer,
}: {
  customer: AdminCustomerDetail;
}): React.JSX.Element {
  const canEdit = useCan('customers.edit');
  const [adding, setAdding] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminCustomerPhone | null>(null);
  const [removing, setRemoving] = React.useState<AdminCustomerPhone | null>(null);
  const makePrimary = useCustomerChange(
    (p: AdminCustomerPhone) =>
      updateAdminCustomerPhone(customer.id, p.id, { label: p.label, isPrimary: true }),
    { ok: 'Main number changed.', fail: 'Couldn’t change the main number.' },
  );
  const remove = useCustomerChange(
    (p: AdminCustomerPhone) => removeAdminCustomerPhone(customer.id, p.id),
    { ok: 'Number removed.', fail: 'Couldn’t remove the number.' },
    () => setRemoving(null),
  );
  const only = customer.phones.length <= 1;

  return (
    <section className="border-strong bg-paper rounded-lg border p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-espresso text-base font-semibold">Phone numbers</h2>
        {canEdit && !adding ? (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </Button>
        ) : null}
      </div>
      <ul className="divide-ledger divide-y">
        {customer.phones.map((p) => (
          <li key={p.id} className="flex items-center gap-2 py-2.5">
            <Phone className="text-muted h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <span className="text-espresso text-sm tabular-nums">{p.phone}</span>
              <span className="mt-1 flex flex-wrap gap-1">
                {p.isPrimary ? (
                  <span className={cn(pill, 'bg-status-info-bg text-status-info-ink')}>Main</span>
                ) : null}
                {p.label ? (
                  <span className={cn(pill, 'bg-linen text-walnut')}>{p.label}</span>
                ) : null}
                {p.isBlocked ? (
                  <span className={cn(pill, 'bg-status-danger-bg text-status-danger-ink')}>
                    Blocked
                  </span>
                ) : null}
              </span>
            </div>
            {canEdit ? (
              <>
                {!p.isPrimary ? (
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => makePrimary.mutate(p)}
                    disabled={makePrimary.isPending}
                    aria-label={`Make ${p.phone} the main number`}
                    title="Make main number"
                  >
                    <Star className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
                <button
                  type="button"
                  className={iconButton}
                  onClick={() => setEditing(p)}
                  aria-label={`Edit the label of ${p.phone}`}
                  title="Edit label"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={iconButton}
                  onClick={() => setRemoving(p)}
                  disabled={only}
                  aria-label={
                    only
                      ? `${p.phone} is the only number and can’t be removed`
                      : `Remove ${p.phone}`
                  }
                  title={only ? 'A customer needs at least one number' : 'Remove number'}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : null}
          </li>
        ))}
      </ul>
      {adding ? (
        <div className="mt-2">
          <AddPhoneForm customerId={customer.id} onDone={() => setAdding(false)} />
        </div>
      ) : null}

      {editing ? (
        <EditPhoneLabel customerId={customer.id} phone={editing} onClose={() => setEditing(null)} />
      ) : null}
      {removing ? (
        <ConfirmRemove
          title={`Remove ${removing.phone}?`}
          pending={remove.isPending}
          onConfirm={() => remove.mutate(removing)}
          onClose={() => setRemoving(null)}
          body={
            <>
              Use this when the number no longer belongs to {customer.name} (for example the SIM was
              given to someone else). Past orders stay with {customer.name}; the next order from
              this number creates a new customer.
              {removing.isBlocked
                ? ' The number stays on the blocklist; remove it there if the new owner should be able to order.'
                : ''}
            </>
          }
        />
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------

/** Saved delivery addresses: add, edit, make default, delete. */
export function CustomerAddressesCard({
  customer,
}: {
  customer: AdminCustomerDetail;
}): React.JSX.Element {
  const canEdit = useCan('customers.edit');
  const [dialog, setDialog] = React.useState<{ address?: AdminCustomerAddress } | null>(null);
  const [removing, setRemoving] = React.useState<AdminCustomerAddress | null>(null);
  const makeDefault = useCustomerChange(
    (a: AdminCustomerAddress) =>
      updateAdminCustomerAddress(customer.id, a.id, {
        label: a.label,
        district: a.district,
        city: a.city,
        address: a.address,
        isDefault: true,
      }),
    { ok: 'Default address changed.', fail: 'Couldn’t change the default address.' },
  );
  const remove = useCustomerChange(
    (a: AdminCustomerAddress) => removeAdminCustomerAddress(customer.id, a.id),
    { ok: 'Address removed.', fail: 'Couldn’t remove the address.' },
    () => setRemoving(null),
  );

  return (
    <section className="border-strong bg-paper rounded-lg border p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-espresso text-base font-semibold">Addresses</h2>
        {canEdit ? (
          <Button variant="outline" size="sm" onClick={() => setDialog({})}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </Button>
        ) : null}
      </div>
      {customer.addresses.length === 0 ? (
        <p className="text-walnut text-sm">
          No saved address yet. Addresses from new orders are saved here automatically.
        </p>
      ) : (
        <ul className="divide-ledger divide-y">
          {customer.addresses.map((a) => (
            <li key={a.id} className="flex items-start gap-2 py-2.5">
              <MapPin className="text-muted mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <span className="flex flex-wrap gap-1">
                  {a.isDefault ? (
                    <span className={cn(pill, 'bg-status-info-bg text-status-info-ink')}>
                      Default
                    </span>
                  ) : null}
                  {a.label ? (
                    <span className={cn(pill, 'bg-linen text-walnut')}>{a.label}</span>
                  ) : null}
                </span>
                <span className="text-espresso mt-0.5 block text-sm break-words">
                  {formatCustomerAddress(a)}
                </span>
                {a.lastUsedAt ? (
                  <span className="text-walnut block text-xs tabular-nums">
                    Last used {formatListDate(a.lastUsedAt)}
                  </span>
                ) : null}
              </div>
              {canEdit ? (
                <>
                  {!a.isDefault ? (
                    <button
                      type="button"
                      className={iconButton}
                      onClick={() => makeDefault.mutate(a)}
                      disabled={makeDefault.isPending}
                      aria-label={`Make ${formatCustomerAddress(a)} the default address`}
                      title="Make default"
                    >
                      <Star className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => setDialog({ address: a })}
                    aria-label={`Edit ${formatCustomerAddress(a)}`}
                    title="Edit address"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => setRemoving(a)}
                    aria-label={`Remove ${formatCustomerAddress(a)}`}
                    title="Remove address"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {dialog ? (
        <CustomerAddressDialog
          customerId={customer.id}
          address={dialog.address}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {removing ? (
        <ConfirmRemove
          title="Remove this address?"
          pending={remove.isPending}
          onConfirm={() => remove.mutate(removing)}
          onClose={() => setRemoving(null)}
          body={
            <>
              {formatCustomerAddress(removing)} will be removed from {customer.name}’s saved
              addresses. Orders already placed with it are not changed.
            </>
          }
        />
      ) : null}
    </section>
  );
}
