'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AreaComboboxField } from '@/components/orders/manual/area-combobox-field';
import { BANGLADESH_DISTRICTS, getUpazilasForDistrict } from '@ruvlora/shared';
import {
  adminCustomerKeys,
  createAdminCustomer,
  customerFormToInput,
  emptyCustomerForm,
  type CustomerFormField,
  type CustomerFormValues,
} from '@/lib/admin-customers-client';

const errorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Couldn’t add the customer.';

/** Add a customer by hand (e.g. a regular who orders by phone). Opens their page when saved. */
export function CustomerFormDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const formId = React.useId();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<CustomerFormValues>(emptyCustomerForm);
  const [errors, setErrors] = React.useState<Partial<Record<CustomerFormField, string>>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: createAdminCustomer,
    onSuccess: async ({ id }, input) => {
      toast.success(`${input.name} added.`);
      await queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all });
      onClose();
      router.push(`/customers/${id}`);
    },
    onError: (error) => setServerError(errorMessage(error)),
  });

  const set = (field: CustomerFormField, value: string): void => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setServerError(null);
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = customerFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate(result.input);
  };

  const field = (
    name: CustomerFormField,
    label: string,
    control: React.ReactElement,
    optional = false,
  ): React.JSX.Element => (
    <div className="space-y-1.5">
      <Label htmlFor={`${formId}-${name}`}>
        {label}
        {optional ? <span className="text-muted font-normal"> (optional)</span> : null}
      </Label>
      {control}
      {errors[name] ? (
        <p id={`${formId}-${name}-error`} className="text-status-danger-ink text-xs">
          {errors[name]}
        </p>
      ) : null}
    </div>
  );

  const inputProps = (name: CustomerFormField) => ({
    id: `${formId}-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${formId}-${name}-error` : undefined,
  });

  return (
    <Modal
      title="Add customer"
      description="Save a customer so you can pick them when taking a manual order."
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
            Add customer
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
        <div className="grid gap-4 sm:grid-cols-2">
          {field(
            'phone',
            'Phone number',
            <Input
              {...inputProps('phone')}
              type="tel"
              inputMode="tel"
              autoComplete="off"
              placeholder="01XXXXXXXXX"
              value={values.phone}
              onChange={(e) => set('phone', e.target.value)}
              className="tabular-nums"
            />,
          )}
          {field(
            'name',
            'Name',
            <Input
              {...inputProps('name')}
              autoComplete="off"
              value={values.name}
              onChange={(e) => set('name', e.target.value)}
            />,
          )}
        </div>
        {field(
          'email',
          'Email',
          <Input
            {...inputProps('email')}
            type="email"
            autoComplete="off"
            value={values.email}
            onChange={(e) => set('email', e.target.value)}
          />,
          true,
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {field(
            'district',
            'District',
            <Select
              {...inputProps('district')}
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
            </Select>,
            true,
          )}
          {field(
            'city',
            'Area / thana',
            <AreaComboboxField
              {...inputProps('city')}
              areas={getUpazilasForDistrict(values.district)}
              placeholder={values.district ? 'Type or pick an area' : 'Pick a district first'}
              value={values.city}
              onValueChange={(city) => set('city', city)}
            />,
            true,
          )}
        </div>
        {field(
          'address',
          'Address',
          <Textarea
            {...inputProps('address')}
            rows={2}
            placeholder="House, road, block"
            value={values.address}
            onChange={(e) => set('address', e.target.value)}
          />,
          true,
        )}
      </form>
    </Modal>
  );
}
