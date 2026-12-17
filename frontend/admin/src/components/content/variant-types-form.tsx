'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { VARIANT_TYPE_LABELS, type VariantTypesSettings } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  VARIANT_TYPE_COPY_MAX,
  adminVariantTypesKeys,
  saveVariantTypesSettings,
  variantTypeCopyToInput,
  type VariantTypeCopyErrors,
  type VariantTypeKey,
} from '@/lib/admin-variant-types-client';
import { cn } from '@/lib/utils';

const TYPE_KEYS = Object.keys(VARIANT_TYPE_LABELS) as VariantTypeKey[];

export interface VariantTypesFormProps {
  initial: VariantTypesSettings;
}

/** Standard product-page text per variant type (Full Presentation, Tester Unit, Decant). */
export function VariantTypesForm({ initial }: VariantTypesFormProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<VariantTypesSettings>(initial);
  const [errors, setErrors] = React.useState<VariantTypeCopyErrors>({});

  const mutation = useMutation({
    mutationFn: saveVariantTypesSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(adminVariantTypesKeys.copy, saved);
      setValues(saved);
      toast.success('Variant type texts saved. The storefront updates within a few minutes.');
    },
    onError: (error) =>
      toast.error(error instanceof Error && error.message ? error.message : 'Couldn’t save.'),
  });

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = variantTypeCopyToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      toast.error('Fix the highlighted fields.');
      return;
    }
    mutation.mutate(result.input);
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Standard type texts</CardTitle>
        </CardHeader>
        <CardBody className="space-y-5">
          <p className="text-muted text-xs">
            Shown on the product page under “What you get” for the selected type. Leave a text empty
            to hide that block.
          </p>
          {TYPE_KEYS.map((key) => {
            const id = `${formId}-${key}`;
            const length = values[key].trim().length;
            const tooLong = length > VARIANT_TYPE_COPY_MAX;
            const error = errors[key] ?? (tooLong ? 'At most 400 characters' : undefined);
            return (
              <div key={key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Label htmlFor={id}>{VARIANT_TYPE_LABELS[key]}</Label>
                  <span
                    id={`${id}-count`}
                    className={cn(
                      'font-mono text-xs tabular-nums',
                      tooLong ? 'text-status-danger-ink' : 'text-muted',
                    )}
                  >
                    {length}/{VARIANT_TYPE_COPY_MAX}
                  </span>
                </div>
                <Textarea
                  id={id}
                  rows={3}
                  value={values[key]}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `${id}-count ${id}-error` : `${id}-count`}
                  className={cn(error && 'border-status-danger-border')}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, [key]: e.target.value }));
                    setErrors((prev) => ({ ...prev, [key]: undefined }));
                  }}
                />
                {error ? (
                  <p id={`${id}-error`} className="text-status-danger-ink text-xs font-medium">
                    {error}
                  </p>
                ) : null}
              </div>
            );
          })}
        </CardBody>
      </Card>

      <div className="border-ledger bg-paper sticky bottom-0 z-10 flex justify-end border-t py-3">
        <Button type="submit" variant="save" size="md" disabled={mutation.isPending}>
          {mutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          Save Changes
        </Button>
      </div>
    </form>
  );
}
