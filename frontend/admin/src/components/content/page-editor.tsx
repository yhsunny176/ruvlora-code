'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminCmsPage } from '@ruvlora/shared';
import { TiptapEditor } from '@/components/editor/tiptap-editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  META_DESCRIPTION_TARGET,
  META_TITLE_TARGET,
  adminPageKeys,
  createAdminPage,
  emptyPageForm,
  getAdminPage,
  pageFormToInput,
  pageToForm,
  updateAdminPage,
  type PageFormField,
  type PageFormValues,
} from '@/lib/admin-pages-client';
import { cn } from '@/lib/utils';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function Counter({ value, target }: { value: string; target: number }): React.JSX.Element {
  return (
    <span
      className={cn(
        'font-mono text-xs',
        value.length > target ? 'text-status-warning-ink' : 'text-muted',
      )}
    >
      {value.length}/{target}
    </span>
  );
}

function PageForm({
  page,
  onClose,
}: {
  page?: AdminCmsPage | undefined;
  onClose: () => void;
}): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<PageFormValues>(() =>
    page ? pageToForm(page) : emptyPageForm(),
  );
  const [errors, setErrors] = React.useState<Partial<Record<PageFormField, string>>>({});
  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof createAdminPage>[0]) =>
      page ? updateAdminPage(page.id, input) : createAdminPage(input),
    onSuccess: async (saved) => {
      toast.success(`${saved.title} saved${saved.isPublished ? ' and published' : ' as a draft'}.`);
      await queryClient.invalidateQueries({ queryKey: adminPageKeys.all });
      onClose();
    },
  });

  const set = <K extends PageFormField>(field: K, value: PageFormValues[K]): void => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = pageFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate(result.input);
  };

  const describedBy = (name: PageFormField, hasHint: boolean): string | undefined =>
    errors[name] ? `${formId}-${name}-error` : hasHint ? `${formId}-${name}-hint` : undefined;

  const error = (name: PageFormField): React.JSX.Element | null =>
    errors[name] ? (
      <p id={`${formId}-${name}-error`} className="text-status-danger-ink text-xs">
        {errors[name]}
      </p>
    ) : null;

  return (
    <Modal
      title={page ? `Edit ${page.title}` : 'Add page'}
      description="Shown on the storefront at the page address once published."
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-3xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="save" type="submit" form={formId} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {page ? 'Save Changes' : 'Add Page'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-4">
        {mutation.isError ? (
          <p
            role="alert"
            className="bg-status-danger-bg text-status-danger-ink rounded-md px-3 py-2 text-sm"
          >
            {errorMessage(mutation.error, 'Couldn’t save the page.')}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-title`} required>
              Title
            </Label>
            <Input
              id={`${formId}-title`}
              value={values.title}
              onChange={(e) => set('title', e.target.value)}
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={describedBy('title', false)}
            />
            {error('title')}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-slug`} required>
              Address
            </Label>
            <Input
              id={`${formId}-slug`}
              value={values.slug}
              onChange={(e) => set('slug', e.target.value)}
              aria-invalid={errors.slug ? true : undefined}
              aria-describedby={describedBy('slug', true)}
              autoComplete="off"
              spellCheck={false}
            />
            {error('slug') ?? (
              <p id={`${formId}-slug-hint`} className="text-muted text-xs">
                ruvlora.com/{values.slug || 'your-page'} — footer links use this, so add a redirect
                if you change it.
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${formId}-content`}>Content</Label>
          <TiptapEditor
            id={`${formId}-content`}
            value={values.contentJson}
            onChange={(json) => set('contentJson', json)}
            ariaLabel="Page content"
            placeholder="Write the page. Use Heading 2 for each section."
            hasError={Boolean(errors.contentJson)}
          />
          {error('contentJson')}
        </div>

        <fieldset className="border-ledger space-y-4 rounded-md border p-4">
          <legend className="text-espresso px-1 text-sm font-semibold">Search engines</legend>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`${formId}-metaTitle`}>Meta title</Label>
              <Counter value={values.metaTitle} target={META_TITLE_TARGET} />
            </div>
            <Input
              id={`${formId}-metaTitle`}
              value={values.metaTitle}
              onChange={(e) => set('metaTitle', e.target.value)}
              placeholder={values.title || 'Uses the page title when empty'}
              aria-invalid={errors.metaTitle ? true : undefined}
              aria-describedby={describedBy('metaTitle', false)}
            />
            {error('metaTitle')}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`${formId}-metaDescription`}>Meta description</Label>
              <Counter value={values.metaDescription} target={META_DESCRIPTION_TARGET} />
            </div>
            <Textarea
              id={`${formId}-metaDescription`}
              rows={3}
              value={values.metaDescription}
              onChange={(e) => set('metaDescription', e.target.value)}
              placeholder="Search result snippet"
              aria-invalid={errors.metaDescription ? true : undefined}
              aria-describedby={describedBy('metaDescription', false)}
            />
            {error('metaDescription')}
          </div>
        </fieldset>

        <div className="flex items-center gap-3">
          <Switch
            checked={values.isPublished}
            onCheckedChange={(next) => set('isPublished', next)}
            ariaLabel="Published"
          />
          <span className="text-espresso text-sm">
            {values.isPublished ? 'Published — visible on the storefront' : 'Draft — hidden'}
          </span>
        </div>
      </form>
    </Modal>
  );
}

/** Add/edit dialog for one CMS page; loads the full page (content + SEO) when editing. */
export function PageEditor({
  pageId,
  onClose,
}: {
  pageId?: string | undefined;
  onClose: () => void;
}): React.JSX.Element {
  const query = useQuery({
    queryKey: adminPageKeys.detail(pageId ?? ''),
    queryFn: () => getAdminPage(pageId ?? ''),
    enabled: Boolean(pageId),
    // The form copies the page once on mount, so never start it from a stale cached copy.
    gcTime: 0,
  });

  if (!pageId) return <PageForm onClose={onClose} />;
  if (query.data) return <PageForm page={query.data} onClose={onClose} />;

  return (
    <Modal title="Edit page" onClose={onClose} className="sm:max-w-md">
      {query.isError ? (
        <p className="text-status-danger-ink flex items-center gap-2 text-sm">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {errorMessage(query.error, 'Couldn’t load the page.')}
        </p>
      ) : (
        <p className="text-walnut flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading page…
        </p>
      )}
    </Modal>
  );
}
