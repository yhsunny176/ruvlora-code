'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { Check, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  CUSTOMER_ADDRESSES_MAX,
  CustomerAddressInputSchema,
  type CustomerAddress,
} from '@ruvlora/shared';
import { CheckoutSelect } from '@/components/checkout/checkout-select';
import { Skeleton } from '@/components/ui/skeleton';
import { BANGLADESH_DISTRICTS, getUpazilasForDistrict } from '@/lib/bangladesh-locations';
import {
  AuthApiError,
  deleteMyAddress,
  fetchMyAddresses,
  saveMyAddress,
  setMyDefaultAddress,
} from '@/lib/auth-client';

export interface SavedAddressesProps {
  /** Checkout mode: cards become choices and picking one fills the order form. */
  readonly selectedId?: string | null | undefined;
  readonly onSelect?: ((address: CustomerAddress) => void) | undefined;
  /** Called once with the first list loaded (checkout preselects the default). */
  readonly onLoaded?: ((addresses: CustomerAddress[]) => void) | undefined;
}

type Editing = { address: CustomerAddress | null } | null;

const errorMessage = (err: unknown, fallback: string): string =>
  err instanceof AuthApiError ? err.message : fallback;

const outlineButton =
  'border-input-border bg-surface-elevated text-brand hover:border-brand inline-flex h-9 items-center gap-1.5 rounded-[4px] border px-3 text-[13px] font-medium transition-colors duration-150 disabled:opacity-50';

const iconButton =
  'text-secondary hover:text-brand hover:bg-surface-subtle inline-flex size-9 items-center justify-center rounded-[4px] transition-colors duration-150';

/** The signed-in customer's saved delivery addresses: list, add, edit, delete, default. */
export function SavedAddresses({
  selectedId,
  onSelect,
  onLoaded,
}: SavedAddressesProps): React.JSX.Element | null {
  const [addresses, setAddresses] = React.useState<CustomerAddress[] | null>(null);
  const [loadError, setLoadError] = React.useState(false);
  const [editing, setEditing] = React.useState<Editing>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const onLoadedRef = React.useRef(onLoaded);
  const checkoutMode = Boolean(onSelect);

  const load = React.useCallback((signal?: AbortSignal) => {
    setLoadError(false);
    fetchMyAddresses({ signal })
      .then((list) => {
        setAddresses(list);
        onLoadedRef.current?.(list);
        onLoadedRef.current = undefined;
      })
      .catch((err: unknown) => {
        if (!signal?.aborted) setLoadError(true);
        if (err instanceof Error && err.name !== 'AbortError') console.warn(err);
      });
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const handleSaved = (saved: CustomerAddress, wasNew: boolean): void => {
    setAddresses((prev) =>
      wasNew ? [...(prev ?? []), saved] : (prev ?? []).map((a) => (a.id === saved.id ? saved : a)),
    );
    // A new address at checkout is meant for this order; an edited one refreshes the form if picked.
    if (onSelect && (wasNew || saved.id === selectedId)) onSelect(saved);
    setEditing(null);
    toast.success(wasNew ? 'Address saved.' : 'Address updated.');
  };

  const handleDelete = async (address: CustomerAddress): Promise<void> => {
    setBusyId(address.id);
    try {
      await deleteMyAddress(address.id);
      // The API hands the default to another address; reload to show which.
      setAddresses((prev) => (prev ?? []).filter((a) => a.id !== address.id));
      if (address.isDefault) load();
      toast.success('Address deleted.');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not delete the address. Please try again.'));
    } finally {
      setBusyId(null);
      setConfirmDeleteId(null);
    }
  };

  const handleSetDefault = async (address: CustomerAddress): Promise<void> => {
    setBusyId(address.id);
    try {
      setAddresses(await setMyDefaultAddress(address.id));
      toast.success('Default address updated.');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update the default address.'));
    } finally {
      setBusyId(null);
    }
  };

  if (loadError) {
    // At checkout the manual form still works, so a failed load is only a quiet note there.
    return (
      <p className="text-secondary text-[13px]" role="status">
        Couldn&apos;t load your saved addresses.{' '}
        <button type="button" onClick={() => load()} className="text-brand font-medium underline">
          Try again
        </button>
      </p>
    );
  }

  if (!addresses) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-busy="true">
        <Skeleton className="h-[92px] rounded-[6px]" />
        <Skeleton className="h-[92px] rounded-[6px]" />
      </div>
    );
  }

  // First checkout: nothing saved yet, the order form below saves the address.
  if (checkoutMode && addresses.length === 0) return null;

  const canAdd = addresses.length < CUSTOMER_ADDRESSES_MAX;

  return (
    <div>
      {addresses.length === 0 ? (
        <p className="border-hairline text-secondary rounded-[6px] border border-dashed px-4 py-6 text-center text-sm">
          No saved addresses yet. The address of your next order is saved here automatically.
        </p>
      ) : (
        <ul
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          aria-label={checkoutMode ? 'Choose a saved address' : 'Saved addresses'}
        >
          {addresses.map((address) => {
            const selected = checkoutMode && address.id === selectedId;
            const busy = busyId === address.id;
            return (
              <li
                key={address.id}
                className={`bg-surface-elevated relative flex flex-col rounded-[6px] border p-3.5 transition-colors duration-150 ${
                  selected ? 'border-brand' : 'border-hairline'
                }`}
              >
                <button
                  type="button"
                  disabled={!checkoutMode}
                  aria-pressed={checkoutMode ? selected : undefined}
                  onClick={() => onSelect?.(address)}
                  className="flex min-w-0 flex-1 items-start gap-2.5 pr-20 text-left disabled:cursor-default"
                >
                  <span
                    className={`mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border ${
                      selected ? 'border-brand bg-brand text-white' : 'border-input-border'
                    } ${checkoutMode ? '' : 'hidden'}`}
                    aria-hidden="true"
                  >
                    {selected ? <Check className="size-3" strokeWidth={3} /> : null}
                  </span>
                  {!checkoutMode ? (
                    <MapPin className="text-secondary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  ) : null}
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-brand text-sm font-semibold">
                        {address.label ?? address.city}
                      </span>
                      {address.isDefault ? (
                        <span className="bg-surface-subtle text-secondary rounded-full px-2 py-0.5 text-[11px] font-medium">
                          Default
                        </span>
                      ) : null}
                    </span>
                    <span className="text-secondary mt-1 block text-[13px] leading-snug break-words">
                      {address.address}, {address.city}, {address.district}
                    </span>
                  </span>
                </button>

                {confirmDeleteId === address.id ? null : (
                  <div className="absolute top-2 right-2 flex gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing({ address })}
                      className={iconButton}
                      aria-label={`Edit ${address.label ?? 'address'}: ${address.address}`}
                      title="Edit"
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(address.id)}
                      className={iconButton}
                      aria-label={`Delete ${address.label ?? 'address'}: ${address.address}`}
                      title="Delete"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {confirmDeleteId === address.id ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-brand text-[13px]">Delete this address?</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(address)}
                      className="bg-badge-discount inline-flex h-9 items-center rounded-[4px] px-3 text-[13px] font-medium text-white disabled:opacity-50"
                    >
                      {busy ? 'Deleting…' : 'Delete'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteId(null)}
                      className={outlineButton}
                    >
                      Keep
                    </button>
                  </div>
                ) : !checkoutMode && !address.isDefault ? (
                  <div className="mt-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSetDefault(address)}
                      className="text-brand h-9 px-1 text-[13px] font-medium underline-offset-2 hover:underline disabled:opacity-50"
                    >
                      Set as default
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-3">
        {canAdd ? (
          <button
            type="button"
            onClick={() => setEditing({ address: null })}
            className={outlineButton}
          >
            <Plus className="size-4" aria-hidden="true" /> Add new address
          </button>
        ) : (
          <p className="text-secondary text-[13px]">
            You have {CUSTOMER_ADDRESSES_MAX} saved addresses, the most allowed. Delete one to add
            another.
          </p>
        )}
      </div>

      {editing ? (
        <AddressDialog
          address={editing.address}
          onClose={() => setEditing(null)}
          onSaved={(saved) => handleSaved(saved, !editing.address)}
        />
      ) : null}
    </div>
  );
}

type FormErrors = Partial<
  Record<'label' | 'district' | 'city' | 'address' | 'form', string | undefined>
>;

function AddressDialog({
  address,
  onClose,
  onSaved,
}: {
  address: CustomerAddress | null;
  onClose: () => void;
  onSaved: (saved: CustomerAddress) => void;
}): React.JSX.Element {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const [label, setLabel] = React.useState(address?.label ?? '');
  const [district, setDistrict] = React.useState(address?.district ?? '');
  const [city, setCity] = React.useState(address?.city ?? '');
  const [street, setStreet] = React.useState(address?.address ?? '');
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [saving, setSaving] = React.useState(false);
  const upazilas = React.useMemo(() => getUpazilasForDistrict(district), [district]);

  // Native modal dialog: focus trap, Escape and an inert page come with it.
  React.useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const submit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    const parsed = CustomerAddressInputSchema.safeParse({ label, district, city, address: street });
    if (!parsed.success) {
      const next: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormErrors;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setSaving(true);
    try {
      onSaved(await saveMyAddress(parsed.data, address?.id));
    } catch (err) {
      setErrors({ form: errorMessage(err, 'Could not save the address. Please try again.') });
    } finally {
      setSaving(false);
    }
  };

  const inputClass = (error?: string) =>
    `bg-surface-elevated text-brand placeholder:text-placeholder h-[44px] w-full rounded-[4px] border px-3.5 font-sans text-[14px] focus:outline-none ${
      error ? 'border-badge-discount' : 'border-input-border focus:border-focus'
    }`;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={(e) => saving && e.preventDefault()}
      aria-labelledby="address-dialog-title"
      className="border-hairline bg-surface-elevated backdrop:bg-brand/50 m-auto w-[calc(100%-1.5rem)] max-w-[520px] overflow-visible rounded-[8px] border p-0 shadow-xl"
    >
      <form onSubmit={(e) => void submit(e)} noValidate>
        <div className="border-hairline flex items-center justify-between gap-4 border-b px-5 py-4">
          <h2 id="address-dialog-title" className="text-brand text-[19px] font-bold">
            {address ? 'Edit address' : 'Add new address'}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            disabled={saving}
            aria-label="Close"
            className="text-secondary hover:text-brand p-1"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 px-5 py-4">
          {errors.form ? (
            <p role="alert" className="text-badge-discount text-[13px]">
              {errors.form}
            </p>
          ) : null}
          <div>
            <label
              htmlFor="address-label"
              className="text-brand mb-1.5 block text-[13.5px] font-medium"
            >
              Label{' '}
              <span className="text-secondary font-normal">(optional, e.g. Home, Office)</span>
            </label>
            <input
              id="address-label"
              maxLength={40}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className={inputClass(errors.label)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <CheckoutSelect
                id="address-district"
                label="District"
                value={district}
                options={BANGLADESH_DISTRICTS}
                placeholder="Select District"
                searchPlaceholder="Search district..."
                error={errors.district}
                onChange={(next) => {
                  setDistrict(next);
                  setCity('');
                  setErrors((p) => ({ ...p, district: undefined, city: undefined }));
                }}
              />
              {errors.district ? (
                <p className="text-badge-discount mt-1 text-[12px]">{errors.district}</p>
              ) : null}
            </div>
            <div>
              <CheckoutSelect
                id="address-thana"
                label="Thana / Upazila"
                value={city}
                options={upazilas}
                placeholder={district ? 'Select Thana / Upazila' : 'Select a district first'}
                disabled={!district}
                searchPlaceholder={`Search in ${district}...`}
                error={errors.city}
                onChange={(next) => {
                  setCity(next);
                  setErrors((p) => ({ ...p, city: undefined }));
                }}
              />
              {errors.city ? (
                <p className="text-badge-discount mt-1 text-[12px]">{errors.city}</p>
              ) : null}
            </div>
          </div>
          <div>
            <label htmlFor="address-street" className="sr-only">
              Street Address
            </label>
            <input
              id="address-street"
              autoComplete="street-address"
              placeholder="Road Name, House Name / Number, Flat / Sector"
              value={street}
              aria-invalid={Boolean(errors.address)}
              onChange={(e) => {
                setStreet(e.target.value);
                setErrors((p) => ({ ...p, address: undefined }));
              }}
              className={inputClass(errors.address)}
            />
            {errors.address ? (
              <p className="text-badge-discount mt-1 text-[12px]">{errors.address}</p>
            ) : null}
          </div>
        </div>

        <div className="border-hairline flex justify-end gap-2 border-t px-5 py-4">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            disabled={saving}
            className={outlineButton.replace('h-9', 'h-11')}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="bg-brand hover:bg-primary inline-flex h-11 items-center rounded-[4px] px-5 text-sm font-medium text-white transition-colors duration-150 disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save address'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
