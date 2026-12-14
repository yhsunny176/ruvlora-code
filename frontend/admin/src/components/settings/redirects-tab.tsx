'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminRedirect } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { useCan } from '@/lib/use-admin-session';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  adminSettingsKeys,
  createRedirect,
  deleteRedirect,
  fetchRedirects,
  redirectFormToInput,
  redirectToForm,
  updateRedirect,
  type RedirectFormField,
  type RedirectFormValues,
} from '@/lib/admin-settings-client';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const iconButtonClass =
  'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none';

type DialogState =
  { kind: 'form'; redirect?: AdminRedirect } | { kind: 'delete'; redirect: AdminRedirect };

function RedirectFormDialog({
  redirect,
  onClose,
}: {
  redirect?: AdminRedirect | undefined;
  onClose: () => void;
}): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<RedirectFormValues>(() => redirectToForm(redirect));
  const [errors, setErrors] = React.useState<Partial<Record<RedirectFormField, string>>>({});
  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof createRedirect>[0]) =>
      redirect ? updateRedirect(redirect.id, input) : createRedirect(input),
    onSuccess: async (saved) => {
      toast.success(`Redirect ${saved.sourcePath} saved.`);
      await queryClient.invalidateQueries({ queryKey: adminSettingsKeys.redirects });
      onClose();
    },
  });

  const set = (field: RedirectFormField, value: string): void => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = redirectFormToInput(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    mutation.mutate({ ...result.input, isActive: redirect?.isActive ?? true });
  };

  const field = (name: RedirectFormField, label: string, hint: string): React.JSX.Element => (
    <div className="space-y-1.5">
      <Label htmlFor={`${formId}-${name}`} required>
        {label}
      </Label>
      <Input
        id={`${formId}-${name}`}
        value={values[name]}
        onChange={(e) => set(name, e.target.value)}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={`${formId}-${name}-${errors[name] ? 'error' : 'hint'}`}
        autoComplete="off"
        spellCheck={false}
      />
      {errors[name] ? (
        <p id={`${formId}-${name}-error`} className="text-status-danger-ink text-xs">
          {errors[name]}
        </p>
      ) : (
        <p id={`${formId}-${name}-hint`} className="text-muted text-xs">
          {hint}
        </p>
      )}
    </div>
  );

  return (
    <Modal
      title={redirect ? 'Edit redirect' : 'Add redirect'}
      description="Shoppers who open the old path are sent to the new one."
      onClose={onClose}
      locked={mutation.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="save" type="submit" form={formId} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {redirect ? 'Save Changes' : 'Add Redirect'}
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
            {errorMessage(mutation.error, 'Couldn’t save the redirect.')}
          </p>
        ) : null}
        {field('sourcePath', 'From (old path)', 'Starts with /, e.g. /perfumes/old-oud')}
        {field('targetPath', 'To', 'A path like /shop or a full https:// address')}
        <div className="space-y-1.5">
          <Label htmlFor={`${formId}-statusCode`}>Type</Label>
          <Select
            id={`${formId}-statusCode`}
            value={values.statusCode}
            onChange={(e) => set('statusCode', e.target.value)}
          >
            <option value="301">301 — Permanent (moves search ranking)</option>
            <option value="302">302 — Temporary</option>
          </Select>
        </div>
      </form>
    </Modal>
  );
}

/** 301/302 redirects: list with hits, add/edit, active switch and delete. */
export function RedirectsTab(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = React.useState<DialogState | null>(null);
  const query = useQuery({ queryKey: adminSettingsKeys.redirects, queryFn: fetchRedirects });
  const canEdit = useCan('redirects.edit');

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateRedirect(id, { isActive }),
    onSuccess: async (saved) => {
      toast.success(`${saved.sourcePath} ${saved.isActive ? 'activated' : 'deactivated'}.`);
      await queryClient.invalidateQueries({ queryKey: adminSettingsKeys.redirects });
    },
    onError: (error) => toast.error(errorMessage(error, 'Couldn’t update the redirect.')),
  });

  const remove = useMutation({
    mutationFn: (redirect: AdminRedirect) => deleteRedirect(redirect.id),
    onSuccess: async (_data, redirect) => {
      toast.success(`Redirect ${redirect.sourcePath} deleted.`);
      setDialog(null);
      await queryClient.invalidateQueries({ queryKey: adminSettingsKeys.redirects });
    },
    onError: (error) => toast.error(errorMessage(error, 'Couldn’t delete the redirect.')),
  });

  if (query.isPending) {
    return (
      <p className="text-walnut flex items-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading redirects…
      </p>
    );
  }

  if (query.isError) {
    return (
      <div className="bg-status-danger-bg text-status-danger-ink flex flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm">
        <AlertCircle className="h-4 w-4" aria-hidden="true" />
        Couldn’t load the redirects.
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Redirects</CardTitle>
          {canEdit ? (
            <Button variant="save" onClick={() => setDialog({ kind: 'form' })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Redirect
            </Button>
          ) : null}
        </CardHeader>
        <CardBody className="p-0">
          {query.data.length === 0 ? (
            <p className="text-walnut px-4 py-8 text-center text-sm">
              No redirects yet. Add one when you rename or remove a page.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-ledger text-espresso border-b text-sm font-semibold">
                    <th scope="col" className="px-4 py-3.5">
                      From
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      To
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Type
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-right">
                      Hits
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Active
                    </th>
                    <th scope="col" className="py-3.5 pr-4 pl-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-ledger divide-y">
                  {query.data.map((redirect) => (
                    <tr
                      key={redirect.id}
                      className="hover:bg-linen/60 transition-colors duration-150"
                    >
                      <td className="text-espresso px-4 py-3 font-medium break-all">
                        {redirect.sourcePath}
                      </td>
                      <td className="text-walnut px-3 py-3 break-all">{redirect.targetPath}</td>
                      <td className="text-walnut px-3 py-3 tabular-nums">{redirect.statusCode}</td>
                      <td className="text-espresso px-3 py-3 text-right tabular-nums">
                        {redirect.hitCount.toLocaleString('en-US')}
                      </td>
                      <td className="px-3 py-3">
                        <Switch
                          checked={redirect.isActive}
                          disabled={
                            !canEdit || (toggle.isPending && toggle.variables?.id === redirect.id)
                          }
                          onCheckedChange={(next) =>
                            toggle.mutate({ id: redirect.id, isActive: next })
                          }
                          ariaLabel={`${redirect.isActive ? 'Deactivate' : 'Activate'} redirect ${redirect.sourcePath}`}
                        />
                      </td>
                      <td className="py-3 pr-4 pl-3">
                        {canEdit ? (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              className={iconButtonClass}
                              onClick={() => setDialog({ kind: 'form', redirect })}
                              aria-label={`Edit redirect ${redirect.sourcePath}`}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className={iconButtonClass}
                              onClick={() => setDialog({ kind: 'delete', redirect })}
                              aria-label={`Delete redirect ${redirect.sourcePath}`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      {dialog?.kind === 'form' ? (
        <RedirectFormDialog redirect={dialog.redirect} onClose={() => setDialog(null)} />
      ) : null}

      {dialog?.kind === 'delete' ? (
        <Modal
          title={`Delete redirect ${dialog.redirect.sourcePath}?`}
          onClose={() => setDialog(null)}
          locked={remove.isPending}
          className="sm:max-w-md"
          footer={
            <>
              <Button variant="outline" onClick={() => setDialog(null)} disabled={remove.isPending}>
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={remove.isPending}
                onClick={() => remove.mutate(dialog.redirect)}
              >
                {remove.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Delete
              </Button>
            </>
          }
        >
          <p className="text-walnut text-sm">
            Visitors to {dialog.redirect.sourcePath} will see a “page not found” instead of being
            sent to {dialog.redirect.targetPath}.
          </p>
        </Modal>
      ) : null}
    </>
  );
}
