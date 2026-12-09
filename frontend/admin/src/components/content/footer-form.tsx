'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { FooterSettings } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  SOCIAL_NETWORKS,
  adminFooterKeys,
  footerFormToInput,
  footerToForm,
  saveFooterSettings,
  type FooterFormErrors,
  type FooterFormValues,
  type FooterLinkRow,
  type SocialNetwork,
} from '@/lib/admin-footer-client';

const MAX_LINKS = 10;
const SOCIAL_LABELS: Record<SocialNetwork, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  tiktok: 'TikTok',
};

type LinkListName = 'informationLinks' | 'usefulLinks';

export interface FooterFormProps {
  initial: FooterSettings | null;
}

/** Storefront footer: tagline, contact, social links and the two link columns. */
export function FooterForm({ initial }: FooterFormProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<FooterFormValues>(() => footerToForm(initial));
  const [errors, setErrors] = React.useState<FooterFormErrors>({});

  const mutation = useMutation({
    mutationFn: saveFooterSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(adminFooterKeys.footer, saved);
      setValues(footerToForm(saved));
      toast.success('Footer saved. The storefront updates within a few minutes.');
    },
    onError: (error) =>
      toast.error(error instanceof Error && error.message ? error.message : 'Couldn’t save.'),
  });

  const update = (patch: Partial<FooterFormValues>, clear: string): void => {
    setValues((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => ({ ...prev, [clear]: undefined }));
  };

  const setRows = (name: LinkListName, rows: FooterLinkRow[]): void => {
    setValues((prev) => ({ ...prev, [name]: rows }));
    // Row indices shift on add/remove, so stale per-row errors are dropped for the list.
    setErrors((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith(`${name}.`))),
    );
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = footerFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      toast.error('Fix the highlighted fields.');
      return;
    }
    mutation.mutate(result.input);
  };

  const errorProps = (key: string) => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `${formId}-${key}-error` : undefined,
  });
  const errorText = (key: string): React.ReactNode =>
    errors[key] ? (
      <p id={`${formId}-${key}-error`} className="text-status-danger-ink text-xs">
        {errors[key]}
      </p>
    ) : null;

  const linkList = (name: LinkListName, title: string): React.JSX.Element => {
    const rows = values[name];
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardBody className="space-y-3">
          {rows.length === 0 ? (
            <p className="text-muted text-sm">No links. Column hidden.</p>
          ) : null}
          {rows.map((row, index) => {
            const key = `${name}.${index}`;
            const change = (patch: Partial<FooterLinkRow>): void =>
              setRows(
                name,
                rows.map((r, i) => (i === index ? { ...r, ...patch } : r)),
              );
            return (
              <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto] sm:items-start">
                <div className="space-y-1">
                  <Input
                    aria-label={`${title} link ${index + 1} label`}
                    placeholder="Label"
                    value={row.label}
                    onChange={(e) => change({ label: e.target.value })}
                    {...errorProps(`${key}.label`)}
                  />
                  {errorText(`${key}.label`)}
                </div>
                <div className="space-y-1">
                  <Input
                    aria-label={`${title} link ${index + 1} address`}
                    placeholder="/shop or https://…"
                    value={row.href}
                    onChange={(e) => change({ href: e.target.value })}
                    {...errorProps(`${key}.href`)}
                  />
                  {errorText(`${key}.href`)}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Remove ${title} link ${index + 1}`}
                  onClick={() =>
                    setRows(
                      name,
                      rows.filter((_, i) => i !== index),
                    )
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            );
          })}
          <Button
            variant="outline"
            size="sm"
            disabled={rows.length >= MAX_LINKS}
            onClick={() => setRows(name, [...rows, { label: '', href: '' }])}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add link
          </Button>
        </CardBody>
      </Card>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Brand & contact</CardTitle>
        </CardHeader>
        <CardBody className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor={`${formId}-tagline`}>Tagline</Label>
            <Textarea
              id={`${formId}-tagline`}
              rows={3}
              value={values.tagline}
              onChange={(e) => update({ tagline: e.target.value }, 'tagline')}
              {...errorProps('tagline')}
            />
            {errorText('tagline') ?? (
              <p className="text-muted text-xs">Shown under the logo. Leave empty to hide.</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-phone`}>Phone</Label>
            <Input
              id={`${formId}-phone`}
              type="tel"
              value={values.phone}
              onChange={(e) => update({ phone: e.target.value }, 'phone')}
              {...errorProps('phone')}
            />
            {errorText('phone')}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-addressLines`}>Address</Label>
            <Textarea
              id={`${formId}-addressLines`}
              rows={3}
              value={values.addressLines}
              onChange={(e) => update({ addressLines: e.target.value }, 'addressLines')}
              {...errorProps('addressLines')}
            />
            {errorText('addressLines') ?? (
              <p className="text-muted text-xs">One line per row, up to 3.</p>
            )}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Follow us</CardTitle>
        </CardHeader>
        <CardBody className="grid gap-4 md:grid-cols-2">
          {SOCIAL_NETWORKS.map((network) => {
            const key = `social.${network}`;
            return (
              <div key={network} className="space-y-1.5">
                <Label htmlFor={`${formId}-${key}`}>{SOCIAL_LABELS[network]}</Label>
                <Input
                  id={`${formId}-${key}`}
                  type="url"
                  placeholder="https://…"
                  value={values.social[network]}
                  onChange={(e) =>
                    update({ social: { ...values.social, [network]: e.target.value } }, key)
                  }
                  {...errorProps(key)}
                />
                {errorText(key)}
              </div>
            );
          })}
          <p className="text-muted text-xs md:col-span-2">Leave a link empty to hide it.</p>
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {linkList('informationLinks', 'Information')}
        {linkList('usefulLinks', 'Useful Links')}
      </div>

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
