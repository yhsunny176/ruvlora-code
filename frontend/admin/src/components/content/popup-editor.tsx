'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image as ImageIcon, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { MediaPickerModal } from '@/components/media/media-picker-modal';
import { PopupPreview, type PopupPreviewDevice } from '@/components/content/popup-preview';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  POPUP_ASPECT_RATIOS,
  POPUP_PAGES,
  adminPopupKeys,
  emptyPopupForm,
  popupFormToPopup,
  popupServerErrors,
  popupToForm,
  savePopups,
  togglePopupPage,
  upsertPopup,
  type Popup,
  type PopupFormErrors,
  type PopupFormField,
  type PopupFormValues,
} from '@/lib/admin-popups-client';
import { cn } from '@/lib/utils';

export interface PopupEditorProps {
  /** Every saved popup, in priority order. */
  items: readonly Popup[];
  /** Popup being edited; omit to create one. */
  popup?: Popup | undefined;
  onClose: () => void;
}

const errorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Couldn’t save the popup.';

export function PopupEditor({ items, popup, onClose }: PopupEditorProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [id] = React.useState(() => popup?.id ?? crypto.randomUUID());
  const [values, setValues] = React.useState<PopupFormValues>(() =>
    popup ? popupToForm(popup) : emptyPopupForm(),
  );
  const [errors, setErrors] = React.useState<PopupFormErrors>({});
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [picking, setPicking] = React.useState(false);
  const [device, setDevice] = React.useState<PopupPreviewDevice>('desktop');

  const mutation = useMutation({
    mutationFn: (next: Popup[]) => savePopups(next),
    onSuccess: (saved, next) => {
      queryClient.setQueryData(adminPopupKeys.all, saved);
      const name = next.find((p) => p.id === id)?.name ?? '';
      toast.success(popup ? `Popup “${name}” updated.` : `Popup “${name}” added.`);
      onClose();
    },
    onError: (error, next) => {
      const fieldErrors = popupServerErrors(
        error,
        next.findIndex((p) => p.id === id),
      );
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) setServerError(errorMessage(error));
    },
  });

  const set = <K extends PopupFormField>(field: K, value: PopupFormValues[K]): void => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setServerError(null);
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = popupFormToPopup(values, id);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate(upsertPopup(items, result.popup));
  };

  const errorId = (name: PopupFormField): string => `${formId}-${name}-error`;
  const inputProps = (name: PopupFormField) => ({
    id: `${formId}-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? errorId(name) : undefined,
  });

  const field = (
    name: PopupFormField,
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
        <p id={errorId(name)} className="text-status-danger-ink text-xs">
          {errors[name]}
        </p>
      ) : hint ? (
        <p className="text-muted text-xs">{hint}</p>
      ) : null}
    </div>
  );

  const imageSlot = (): React.JSX.Element => {
    const name = 'imageUrl';
    const url = values.imageUrl;
    const ratio =
      POPUP_ASPECT_RATIOS.find((r) => r.id === values.aspectRatio) ?? POPUP_ASPECT_RATIOS[0]!;
    return field(
      name,
      'Popup image',
      <div
        id={`${formId}-${name}`}
        className="border-strong flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-3"
      >
        {url ? (
          <img
            src={url}
            alt="Popup image preview"
            className="bg-linen h-16 w-auto shrink-0 rounded-md object-cover"
            style={{ aspectRatio: values.aspectRatio.replace(':', ' / ') }}
          />
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPicking(true)}
            aria-describedby={errors[name] ? errorId(name) : undefined}
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {url ? 'Change image' : 'Choose image'}
          </Button>
        </div>
      </div>,
      `Best at ${ratio.size} px. Put the whole message in the image.`,
      true,
    );
  };

  const pagesErrorId = errors.pages ? errorId('pages') : undefined;

  return (
    <>
      <Modal
        title={popup ? `Edit “${popup.name}”` : 'Add Popup'}
        description="Shown once per visit at most, never on cart or checkout."
        onClose={onClose}
        // Also locked while the picker is open, so its Esc doesn't close this form too.
        locked={mutation.isPending || picking}
        className="sm:max-w-5xl"
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button variant="save" type="submit" form={formId} disabled={mutation.isPending}>
              {mutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {popup ? 'Save Changes' : 'Add Popup'}
            </Button>
          </>
        }
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <form id={formId} onSubmit={submit} noValidate className="min-w-0 space-y-4">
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
                  'name',
                  'Internal name',
                  <Input
                    {...inputProps('name')}
                    value={values.name}
                    onChange={(e) => set('name', e.target.value)}
                    placeholder="Eid sale popup"
                  />,
                  'Only staff see this.',
                  true,
                )}
              </div>
              <div className="sm:col-span-2">
                {field(
                  'aspectRatio',
                  'Image ratio',
                  <Select
                    {...inputProps('aspectRatio')}
                    value={values.aspectRatio}
                    onChange={(e) =>
                      set('aspectRatio', e.target.value as PopupFormValues['aspectRatio'])
                    }
                  >
                    {POPUP_ASPECT_RATIOS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </Select>,
                  'The popup takes this shape on every screen.',
                )}
              </div>
              <div className="sm:col-span-2">{imageSlot()}</div>
              {field(
                'ctaLabel',
                'Button text',
                <Input
                  {...inputProps('ctaLabel')}
                  value={values.ctaLabel}
                  onChange={(e) => set('ctaLabel', e.target.value)}
                  placeholder="Shop Now"
                />,
                'Empty = “Shop Now”.',
              )}
              {field(
                'ctaLink',
                'Button link',
                <Input
                  {...inputProps('ctaLink')}
                  value={values.ctaLink}
                  onChange={(e) => set('ctaLink', e.target.value)}
                  placeholder="/shop?sale=true"
                  autoComplete="off"
                />,
                'Where the button goes: /shop or an https:// link. Empty = no button.',
              )}
            </div>

            <fieldset className="space-y-2" aria-describedby={pagesErrorId}>
              <legend className="text-espresso text-sm font-medium">Show on</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {POPUP_PAGES.map((p) => (
                  <label key={p.id} className="text-espresso flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="accent-btn-blue h-4 w-4"
                      checked={values.pages.includes(p.id)}
                      onChange={() => set('pages', togglePopupPage(values.pages, p.id))}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
              {errors.pages ? (
                <p id={pagesErrorId} className="text-status-danger-ink text-xs">
                  {errors.pages}
                </p>
              ) : (
                <p className="text-muted text-xs">
                  Never shown on cart, checkout, order confirmation, login or account pages.
                </p>
              )}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              {field(
                'triggerType',
                'When it opens',
                <Select
                  {...inputProps('triggerType')}
                  value={values.triggerType}
                  onChange={(e) =>
                    set('triggerType', e.target.value as PopupFormValues['triggerType'])
                  }
                >
                  <option value="delay">After a few seconds</option>
                  <option value="scroll">After scrolling half the page</option>
                  <option value="exit_intent">When leaving (desktop only)</option>
                </Select>,
                values.triggerType === 'exit_intent'
                  ? 'Phones have no exit signal; they use an 8 second delay.'
                  : 'Waiting a little lets shoppers see the page first.',
              )}
              {values.triggerType === 'delay'
                ? field(
                    'triggerSeconds',
                    'Seconds',
                    <Input
                      {...inputProps('triggerSeconds')}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={120}
                      value={values.triggerSeconds}
                      onChange={(e) => set('triggerSeconds', e.target.value)}
                    />,
                    '1–120. 8 is a good default.',
                  )
                : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {field(
                'frequencyType',
                'How often',
                <Select
                  {...inputProps('frequencyType')}
                  value={values.frequencyType}
                  onChange={(e) =>
                    set('frequencyType', e.target.value === 'session' ? 'session' : 'days')
                  }
                >
                  <option value="days">Once every few days</option>
                  <option value="session">Once per visit</option>
                </Select>,
                'Counts from when the shopper closes it or taps the button.',
              )}
              {values.frequencyType === 'days'
                ? field(
                    'frequencyDays',
                    'Days',
                    <Input
                      {...inputProps('frequencyDays')}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={365}
                      value={values.frequencyDays}
                      onChange={(e) => set('frequencyDays', e.target.value)}
                    />,
                    '1–365. 7 keeps it from feeling pushy.',
                  )
                : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {field(
                'startsAt',
                'Starts',
                <Input
                  {...inputProps('startsAt')}
                  type="date"
                  value={values.startsAt}
                  max={values.endsAt || undefined}
                  onChange={(e) => set('startsAt', e.target.value)}
                />,
                'Empty = starts now.',
              )}
              {field(
                'endsAt',
                'Ends',
                <Input
                  {...inputProps('endsAt')}
                  type="date"
                  value={values.endsAt}
                  min={values.startsAt || undefined}
                  onChange={(e) => set('endsAt', e.target.value)}
                />,
                'Last day it shows (Bangladesh time). Empty = no end.',
              )}
            </div>

            <Switch
              checked={values.isActive}
              onCheckedChange={(next) => set('isActive', next)}
              label="Active"
              description="Inactive popups are never shown."
              className="border-ledger rounded-md border p-3"
            />
          </form>

          <aside className="min-w-0 space-y-3 lg:sticky lg:top-0 lg:self-start">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-espresso text-sm font-semibold">Preview</h3>
              <div
                role="tablist"
                aria-label="Preview device"
                className="bg-linen inline-flex rounded-md p-1"
              >
                {(['desktop', 'mobile'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="tab"
                    aria-selected={device === d}
                    onClick={() => setDevice(d)}
                    className={cn(
                      'focus-visible:ring-focus-ring h-7 cursor-pointer rounded-sm px-3 text-xs capitalize transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                      device === d
                        ? 'bg-paper text-espresso font-medium shadow-sm'
                        : 'text-walnut hover:text-espresso',
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <PopupPreview values={values} device={device} />
          </aside>
        </div>
      </Modal>

      {/* Portaled above the form dialog; both are z-50 otherwise and the dialog would cover it. */}
      {createPortal(
        <div className="relative z-60">
          <MediaPickerModal
            isOpen={picking}
            mode="single"
            folder="banners"
            preferredRole="general"
            alreadySelectedUrls={values.imageUrl ? [values.imageUrl] : []}
            onClose={() => setPicking(false)}
            onConfirm={(assets) => {
              const chosen = assets[0];
              if (chosen) set('imageUrl', chosen.fullUrl || chosen.cardUrl);
              setPicking(false);
            }}
          />
        </div>,
        document.body,
      )}
    </>
  );
}
