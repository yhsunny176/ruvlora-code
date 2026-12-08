'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  BANGLADESH_DISTRICTS,
  getUpazilasForDistrict,
  type AdminCustomerAddress,
} from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AreaComboboxField } from '@/components/orders/manual/area-combobox-field';
import {
  addAdminCustomerAddress,
  addressFormToInput,
  addressToForm,
  adminCustomerKeys,
  emptyAddressForm,
  updateAdminCustomerAddress,
  type AddressFormField,
  type AddressFormValues,
} from '@/lib/admin-customers-client';

export interface CustomerAddressDialogProps {
  customerId: string;
  /** Address being edited; omit to add one. */
  address?: AdminCustomerAddress | undefined;
  onClose: () => void;
}

/** Add or edit a saved address. Orders placed earlier keep their own copy. */
export function CustomerAddressDialog({
  customerId,
  address,
  onClose,
}: CustomerAddressDialogProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<AddressFormValues>(() =>
    address ? addressToForm(address) : emptyAddressForm(),
  );
  const [errors, setErrors] = React.useState<Partial<Record<AddressFormField, string>>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof addAdminCustomerAddress>[1]) =>
      address
        ? updateAdminCustomerAddress(customerId, address.id, input)
        : addAdminCustomerAddress(customerId, input),
    onSuccess: async () => {
      toast.success(address ? 'Address updated.' : 'Address added.');
      await queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all });
      onClose();
    },
    onError: (error) =>
      setServerError(
        error instanceof Error && error.message ? error.message : 'Couldn’t save the address.',
      ),
  });

  const set = <K extends AddressFormField>(field: K, value: AddressFormValues[K]): void => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setServerError(null);
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = addressFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate(result.input);
  };

  const fieldError = (name: AddressFormField) =>
    errors[name] ? (
      <p id={`${formId}-${name}-error`} className="text-status-danger-ink text-xs">
        {errors[name]}
      </p>
    ) : null;

  const aria = (name: AddressFormField) => ({
    id: `${formId}-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${formId}-${name}-error` : undefined,
  });

  return (
    <Modal
      title={address ? 'Edit address' : 'Add address'}
      description={
        address ? 'Orders already placed with this address keep their own copy.' : undefined
      }
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="save" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {address ? 'Save address' : 'Add address'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-4">
        {serverError ? (
          <p
            role="alert"
            className="bg-status-danger-bg text-status-danger-ink rounded-md p-3 text-sm"
          >
            {serverError}
          </p>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor={`${formId}-label`}>
            Label <span className="text-muted font-normal">(optional)</span>
          </Label>
          <Input
            {...aria('label')}
            autoComplete="off"
            placeholder="e.g. Home, Office, Mother’s house"
            value={values.label}
            onChange={(e) => set('label', e.target.value)}
          />
          {fieldError('label')}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-district`}>District</Label>
            <Select
              {...aria('district')}
              value={values.district}
              onChange={(e) => {
                set('district', e.target.value);
                set('city', '');
              }}
            >
              <option value="">Select a district</option>
              {BANGLADESH_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
            {fieldError('district')}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-city`}>Area / thana</Label>
            <AreaComboboxField
              {...aria('city')}
              areas={getUpazilasForDistrict(values.district)}
              placeholder={values.district ? 'Type or pick an area' : 'Pick a district first'}
              value={values.city}
              onValueChange={(city) => set('city', city)}
            />
            {fieldError('city')}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${formId}-address`}>Address</Label>
          <Textarea
            {...aria('address')}
            rows={2}
            placeholder="House, road, block, landmark"
            value={values.address}
            onChange={(e) => set('address', e.target.value)}
          />
          {fieldError('address')}
        </div>
        <label className="text-espresso flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-btn-purple h-4 w-4"
            checked={values.isDefault}
            disabled={address?.isDefault}
            onChange={(e) => set('isDefault', e.target.checked)}
          />
          Use as the default address
        </label>
      </form>
    </Modal>
  );
}
