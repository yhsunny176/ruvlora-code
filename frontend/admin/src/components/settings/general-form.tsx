'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImageIcon, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { GeneralSettings } from '@ruvlora/shared';
import { MediaPickerModal } from '@/components/media/media-picker-modal';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  adminSettingsKeys,
  generalFormToInput,
  generalToForm,
  saveGeneralSettings,
  type GeneralFormField,
  type GeneralFormValues,
} from '@/lib/admin-settings-client';

export interface GeneralFormProps {
  initial: GeneralSettings | null;
}

/** Store identity: name, logo, support contacts and the addresses printed on invoices. */
export function GeneralForm({ initial }: GeneralFormProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<GeneralFormValues>(() => generalToForm(initial));
  const [errors, setErrors] = React.useState<Partial<Record<GeneralFormField, string>>>({});
  const [picking, setPicking] = React.useState(false);

  const mutation = useMutation({
    mutationFn: saveGeneralSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(adminSettingsKeys.general, saved);
      toast.success('General settings saved.');
    },
    onError: (error) =>
      toast.error(error instanceof Error && error.message ? error.message : 'Couldn’t save.'),
  });

  const set = (name: GeneralFormField, value: string): void => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = generalFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate(result.input);
  };

  const field = (
    name: GeneralFormField,
    label: string,
    input: React.ReactNode,
    hint?: string,
    required?: boolean,
  ): React.JSX.Element => (
    <div className="space-y-1.5">
      <Label htmlFor={`${formId}-${name}`} required={required}>
        {label}
      </Label>
      {input}
      {errors[name] ? (
        <p id={`${formId}-${name}-error`} className="text-status-danger-ink text-xs">
          {errors[name]}
        </p>
      ) : hint ? (
        <p className="text-muted text-xs">{hint}</p>
      ) : null}
    </div>
  );

  const inputProps = (name: GeneralFormField) => ({
    id: `${formId}-${name}`,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(name, e.target.value),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${formId}-${name}-error` : undefined,
  });

  return (
    <>
      <form onSubmit={submit} noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Store details</CardTitle>
          </CardHeader>
          <CardBody className="grid gap-4 md:grid-cols-2">
            {field(
              'storeName',
              'Store name',
              <Input {...inputProps('storeName')} />,
              undefined,
              true,
            )}
            {field(
              'logoUrl',
              'Logo',
              <div
                id={`${formId}-logoUrl`}
                className="border-strong flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-3"
              >
                {values.logoUrl ? (
                  <img
                    src={values.logoUrl}
                    alt="Logo preview"
                    className="bg-linen h-12 w-auto max-w-40 rounded-md object-contain"
                  />
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPicking(true)}
                  aria-describedby={errors.logoUrl ? `${formId}-logoUrl-error` : undefined}
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  {values.logoUrl ? 'Change logo' : 'Choose logo'}
                </Button>
                {values.logoUrl ? (
                  <Button variant="outline" size="sm" onClick={() => set('logoUrl', '')}>
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                ) : null}
              </div>,
              'Leave empty to keep the built-in Ruvlora logo.',
            )}
            {field(
              'supportPhone',
              'Support phone',
              <Input type="tel" inputMode="tel" {...inputProps('supportPhone')} />,
              'Shown to shoppers whose online order is blocked.',
            )}
            {field(
              'supportEmail',
              'Support email',
              <Input type="email" {...inputProps('supportEmail')} />,
              'Printed on invoices.',
            )}
            {field('address', 'Store address', <Textarea rows={3} {...inputProps('address')} />)}
            {field(
              'invoiceAddress',
              'Invoice address',
              <Textarea rows={3} {...inputProps('invoiceAddress')} />,
              'Printed on invoices. Leave empty to use the store address.',
            )}
          </CardBody>
        </Card>

        <div className="border-ledger bg-paper sticky bottom-0 z-10 mt-5 flex justify-end border-t py-3">
          <Button type="submit" variant="save" size="md" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Save Changes
          </Button>
        </div>
      </form>

      <MediaPickerModal
        isOpen={picking}
        mode="single"
        folder="brands"
        preferredRole="general"
        alreadySelectedUrls={values.logoUrl ? [values.logoUrl] : []}
        onClose={() => setPicking(false)}
        onConfirm={(assets) => {
          const chosen = assets[0];
          if (chosen) set('logoUrl', chosen.fullUrl || chosen.cardUrl);
          setPicking(false);
        }}
      />
    </>
  );
}
