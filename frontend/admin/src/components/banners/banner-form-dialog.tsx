'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image as ImageIcon, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminBanner, AdminBannerCreate, BannerLocation } from '@ruvlora/shared';
import { MediaPickerModal } from '@/components/media/media-picker-modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  BANNER_LOCATIONS,
  adminBannerKeys,
  bannerFormToInput,
  bannerToForm,
  createAdminBanner,
  emptyBannerForm,
  updateAdminBanner,
  type BannerFormField,
  type BannerFormValues,
} from '@/lib/admin-banners-client';

export interface BannerFormDialogProps {
  /** Banner being edited; omit to create one. */
  banner?: AdminBanner | undefined;
  /** Location a new banner starts in. */
  location: BannerLocation;
  onClose: () => void;
}

type ImageField = 'desktopImageUrl' | 'mobileImageUrl';

const errorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Couldn’t save the banner.';

export function BannerFormDialog({
  banner,
  location,
  onClose,
}: BannerFormDialogProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<BannerFormValues>(() =>
    banner ? bannerToForm(banner) : emptyBannerForm(location),
  );
  const [errors, setErrors] = React.useState<Partial<Record<BannerFormField, string>>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [picking, setPicking] = React.useState<ImageField | null>(null);

  const mutation = useMutation({
    mutationFn: (input: AdminBannerCreate) =>
      banner ? updateAdminBanner(banner.id, input) : createAdminBanner(input),
    onSuccess: async (saved) => {
      toast.success(banner ? `Banner “${saved.title}” updated.` : `Banner “${saved.title}” added.`);
      await queryClient.invalidateQueries({ queryKey: adminBannerKeys.all });
      onClose();
    },
    onError: (error) => setServerError(errorMessage(error)),
  });

  const set = <K extends BannerFormField>(field: K, value: BannerFormValues[K]): void => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setServerError(null);
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = bannerFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate(result.input);
  };

  const field = (
    name: BannerFormField,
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

  const inputProps = (name: BannerFormField) => ({
    id: `${formId}-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${formId}-${name}-error` : undefined,
  });

  const imageSlot = (name: ImageField, label: string, hint: string, required?: boolean) => {
    const url = values[name];
    return field(
      name,
      label,
      <div
        id={`${formId}-${name}`}
        className="border-strong space-y-2 rounded-lg border border-dashed p-3"
      >
        {url ? (
          <img
            src={url}
            alt={`${label} preview`}
            className={
              name === 'desktopImageUrl'
                ? 'bg-linen aspect-[16/6] w-full rounded-md object-cover'
                : 'bg-linen mx-auto aspect-[4/5] w-32 rounded-md object-cover'
            }
          />
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPicking(name)}
            aria-describedby={errors[name] ? `${formId}-${name}-error` : undefined}
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {url ? 'Change image' : 'Choose image'}
          </Button>
          {url && !required ? (
            <Button variant="outline" size="sm" onClick={() => set(name, '')}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </Button>
          ) : null}
        </div>
      </div>,
      hint,
      required,
    );
  };

  return (
    <>
      <Modal
        title={banner ? `Edit “${banner.title}”` : 'Add Banner'}
        description="Shown on the storefront home page."
        onClose={onClose}
        // Also locked while the picker is open, so its Esc doesn't close this form too.
        locked={mutation.isPending || picking !== null}
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button variant="save" type="submit" form={formId} disabled={mutation.isPending}>
              {mutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {banner ? 'Save Changes' : 'Add Banner'}
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={submit} noValidate className="space-y-4">
          {serverError ? (
            <p
              role="alert"
              className="bg-status-danger-bg text-status-danger-ink rounded-md px-3 py-2 text-sm"
            >
              {serverError}
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              {field(
                'title',
                'Title',
                <Input
                  {...inputProps('title')}
                  value={values.title}
                  onChange={(e) => set('title', e.target.value)}
                  placeholder="The Real Signature Starts Here"
                />,
                undefined,
                true,
              )}
            </div>
            <div className="sm:col-span-2">
              {field(
                'subtitle',
                'Subtitle',
                <Input
                  {...inputProps('subtitle')}
                  value={values.subtitle}
                  onChange={(e) => set('subtitle', e.target.value)}
                  placeholder="Optional"
                />,
              )}
            </div>
            {field(
              'buttonText',
              'Button text',
              <Input
                {...inputProps('buttonText')}
                value={values.buttonText}
                onChange={(e) => set('buttonText', e.target.value)}
                placeholder="Shop Now"
              />,
            )}
            {field(
              'linkUrl',
              'Link',
              <Input
                {...inputProps('linkUrl')}
                value={values.linkUrl}
                onChange={(e) => set('linkUrl', e.target.value)}
                placeholder="/shop"
                autoComplete="off"
              />,
              'A site path like /shop, or an https:// link',
            )}
            <div className="sm:col-span-2">
              {imageSlot(
                'desktopImageUrl',
                'Desktop image',
                'Wide image for tablets and desktops',
                true,
              )}
            </div>
            <div className="sm:col-span-2">
              {imageSlot(
                'mobileImageUrl',
                'Mobile image',
                'Tall image for phones. Empty = the desktop image is used',
              )}
            </div>
            {field(
              'displayLocation',
              'Location',
              <Select
                {...inputProps('displayLocation')}
                value={values.displayLocation}
                onChange={(e) =>
                  set('displayLocation', e.target.value === 'promotion' ? 'promotion' : 'hero')
                }
              >
                {BANNER_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </Select>,
            )}
            <div className="hidden sm:block" />
            {field(
              'validFrom',
              'Starts',
              <Input
                {...inputProps('validFrom')}
                type="date"
                value={values.validFrom}
                max={values.validUntil || undefined}
                onChange={(e) => set('validFrom', e.target.value)}
              />,
              'Empty = starts now',
            )}
            {field(
              'validUntil',
              'Ends',
              <Input
                {...inputProps('validUntil')}
                type="date"
                value={values.validUntil}
                min={values.validFrom || undefined}
                onChange={(e) => set('validUntil', e.target.value)}
              />,
              'Last day it shows (Bangladesh time). Empty = no end',
            )}
          </div>

          <Switch
            checked={values.isActive}
            onCheckedChange={(next) => set('isActive', next)}
            label="Active"
            description="Inactive banners are hidden on the storefront."
            className="border-ledger rounded-md border p-3"
          />
        </form>
      </Modal>

      {/* Portaled above the form dialog; both are z-50 otherwise and the dialog would cover it. */}
      {createPortal(
        <div className="relative z-60">
          <MediaPickerModal
            isOpen={picking !== null}
            mode="single"
            folder="banners"
            preferredRole="general"
            alreadySelectedUrls={picking && values[picking] ? [values[picking]] : []}
            onClose={() => setPicking(null)}
            onConfirm={(assets) => {
              const chosen = assets[0];
              if (chosen && picking) set(picking, chosen.fullUrl || chosen.cardUrl);
              setPicking(null);
            }}
          />
        </div>,
        document.body,
      )}
    </>
  );
}
