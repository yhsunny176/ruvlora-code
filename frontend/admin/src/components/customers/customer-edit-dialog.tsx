'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { AdminCustomerUpdateSchema, type AdminCustomerDetail } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { adminCustomerKeys, updateAdminCustomer } from '@/lib/admin-customers-client';

type Field = 'name' | 'email';

/** Edit the name and email. Past orders keep the name they were placed with. */
export function CustomerEditDialog({
  customer,
  onClose,
}: {
  customer: AdminCustomerDetail;
  onClose: () => void;
}): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [name, setName] = React.useState(customer.name);
  const [email, setEmail] = React.useState(customer.email ?? '');
  const [errors, setErrors] = React.useState<Partial<Record<Field, string | undefined>>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof updateAdminCustomer>[1]) =>
      updateAdminCustomer(customer.id, input),
    onSuccess: async () => {
      toast.success('Customer updated.');
      await queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all });
      onClose();
    },
    onError: (e) =>
      setServerError(e instanceof Error && e.message ? e.message : 'Couldn’t save the customer.'),
  });

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const parsed = AdminCustomerUpdateSchema.safeParse({ name, email });
    if (!parsed.success) {
      const next: Partial<Record<Field, string | undefined>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Field | undefined;
        if (field && !next[field]) next[field] = issue.message;
      }
      setErrors(next);
      return;
    }
    mutation.mutate(parsed.data);
  };

  const field = (key: Field, label: string, control: React.ReactElement) => (
    <div className="space-y-1.5">
      <Label htmlFor={`${formId}-${key}`}>{label}</Label>
      {control}
      {errors[key] ? (
        <p id={`${formId}-${key}-error`} className="text-status-danger-ink text-xs">
          {errors[key]}
        </p>
      ) : null}
    </div>
  );

  return (
    <Modal
      title="Edit customer"
      description="Numbers and addresses are edited on the customer page. Past orders keep the name they were placed with."
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="save" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Save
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
        {field(
          'name',
          'Name',
          <Input
            id={`${formId}-name`}
            autoComplete="off"
            value={name}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${formId}-name-error` : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((p) => ({ ...p, name: undefined }));
            }}
          />,
        )}
        {field(
          'email',
          'Email (optional)',
          <Input
            id={`${formId}-email`}
            type="email"
            autoComplete="off"
            value={email}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? `${formId}-email-error` : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((p) => ({ ...p, email: undefined }));
            }}
          />,
        )}
      </form>
    </Modal>
  );
}
