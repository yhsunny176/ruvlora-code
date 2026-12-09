'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImageIcon, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { SeoSettings } from '@ruvlora/shared';
import { MediaPickerModal } from '@/components/media/media-picker-modal';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  adminSettingsKeys,
  saveSeoSettings,
  seoFormToInput,
  seoToForm,
  type SeoFormField,
  type SeoFormValues,
} from '@/lib/admin-settings-client';

export interface SeoTabProps {
  initial: SeoSettings | null;
}

/** Storefront metadata defaults and the GA4 / GTM tracking IDs. */
export function SeoTab({ initial }: SeoTabProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<SeoFormValues>(() => seoToForm(initial));
  const [errors, setErrors] = React.useState<Partial<Record<SeoFormField, string>>>({});
  const [picking, setPicking] = React.useState(false);

  const mutation = useMutation({
    mutationFn: saveSeoSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(adminSettingsKeys.seo, saved);
      toast.success('SEO settings saved. The storefront updates within a few minutes.');
    },
    onError: (error) =>
      toast.error(error instanceof Error && error.message ? error.message : 'Couldn’t save.'),
  });

  const set = (name: SeoFormField, value: string): void => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = seoFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate(result.input);
  };

  const field = (
    name: SeoFormField,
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

  const inputProps = (name: SeoFormField) => ({
    id: `${formId}-${name}`,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(name, e.target.value),
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${formId}-${name}-error` : undefined,
  });

  return (
    <>
      <form onSubmit={submit} noValidate className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Search & sharing defaults</CardTitle>
          </CardHeader>
          <CardBody className="grid gap-4 md:grid-cols-2">
            {field(
              'titleTemplate',
              'Title template',
              <Input {...inputProps('titleTemplate')} />,
              '%s is replaced by the page title, e.g. "%s | Ruvlora".',
              true,
            )}
            {field(
              'defaultMetaTitle',
              'Default title',
              <Input {...inputProps('defaultMetaTitle')} />,
              'Used on pages without their own title, like the home page.',
              true,
            )}
            <div className="md:col-span-2">
              {field(
                'defaultMetaDescription',
                'Default meta description',
                <Textarea rows={3} {...inputProps('defaultMetaDescription')} />,
                'Shown under the title in search results. Around 150 characters works best.',
                true,
              )}
            </div>
            {field(
              'ogImageUrl',
              'Social share image',
              <div
                id={`${formId}-ogImageUrl`}
                className="border-strong flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-3"
              >
                {values.ogImageUrl ? (
                  <img
                    src={values.ogImageUrl}
                    alt="Share image preview"
                    className="bg-linen h-16 w-auto max-w-48 rounded-md object-cover"
                  />
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPicking(true)}
                  aria-describedby={errors.ogImageUrl ? `${formId}-ogImageUrl-error` : undefined}
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  {values.ogImageUrl ? 'Change image' : 'Choose image'}
                </Button>
                {values.ogImageUrl ? (
                  <Button variant="outline" size="sm" onClick={() => set('ogImageUrl', '')}>
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                ) : null}
              </div>,
              'Shown when a link is shared on Facebook or WhatsApp. 1200 × 630 works best.',
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tracking</CardTitle>
          </CardHeader>
          <CardBody className="grid gap-4 md:grid-cols-2">
            {field(
              'ga4MeasurementId',
              'GA4 Measurement ID',
              <Input placeholder="G-XXXXXXXXXX" {...inputProps('ga4MeasurementId')} />,
              'Leave empty to turn Google Analytics off.',
            )}
            {field(
              'gtmContainerId',
              'GTM Container ID',
              <Input placeholder="GTM-XXXXXXX" {...inputProps('gtmContainerId')} />,
              'Leave empty to turn Google Tag Manager off.',
            )}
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

      <MediaPickerModal
        isOpen={picking}
        mode="single"
        folder="banners"
        preferredRole="general"
        alreadySelectedUrls={values.ogImageUrl ? [values.ogImageUrl] : []}
        onClose={() => setPicking(false)}
        onConfirm={(assets) => {
          const chosen = assets[0];
          if (chosen) set('ogImageUrl', chosen.fullUrl || chosen.cardUrl);
          setPicking(false);
        }}
      />
    </>
  );
}
