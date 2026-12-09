'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminCmsPageSummary } from '@ruvlora/shared';
import { PageEditor } from '@/components/content/page-editor';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import {
  adminPageKeys,
  createAdminPage,
  deleteAdminPage,
  listAdminPages,
  policySeedInputs,
  updateAdminPage,
} from '@/lib/admin-pages-client';
import { formatListDate } from '@/lib/product-list-format';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const iconButtonClass =
  'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none';

type DialogState =
  { kind: 'form'; pageId?: string } | { kind: 'delete'; page: AdminCmsPageSummary };

/** Policy and other CMS pages: list, publish switch, add/edit editor, delete. */
export function PagesTab(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = React.useState<DialogState | null>(null);
  const query = useQuery({ queryKey: adminPageKeys.all, queryFn: listAdminPages });
  const seeded = React.useRef(false);
  const [seeding, setSeeding] = React.useState(false);

  // First open: create the footer's policy pages as empty drafts so every footer link has a page.
  React.useEffect(() => {
    if (!query.data || seeded.current) return;
    seeded.current = true;
    const inputs = policySeedInputs(query.data);
    if (inputs.length === 0) return;
    setSeeding(true);
    // allSettled: another admin seeding at the same time gets 409s, which are harmless.
    void Promise.allSettled(inputs.map(createAdminPage))
      .then(() => queryClient.invalidateQueries({ queryKey: adminPageKeys.all }))
      .finally(() => setSeeding(false));
  }, [query.data, queryClient]);

  const toggle = useMutation({
    mutationFn: ({ id, isPublished }: { id: string; isPublished: boolean }) =>
      updateAdminPage(id, { isPublished }),
    onSuccess: async (saved) => {
      toast.success(`${saved.title} ${saved.isPublished ? 'published' : 'moved to drafts'}.`);
      await queryClient.invalidateQueries({ queryKey: adminPageKeys.all });
    },
    onError: (error) => toast.error(errorMessage(error, 'Couldn’t update the page.')),
  });

  const remove = useMutation({
    mutationFn: (page: AdminCmsPageSummary) => deleteAdminPage(page.id),
    onSuccess: async (_data, page) => {
      toast.success(`${page.title} deleted.`);
      setDialog(null);
      await queryClient.invalidateQueries({ queryKey: adminPageKeys.all });
    },
    onError: (error) => toast.error(errorMessage(error, 'Couldn’t delete the page.')),
  });

  if (query.isPending) {
    return (
      <p className="text-walnut flex items-center gap-2 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading pages…
      </p>
    );
  }

  if (query.isError) {
    return (
      <div className="bg-status-danger-bg text-status-danger-ink flex flex-wrap items-center gap-3 rounded-md px-3 py-2 text-sm">
        <AlertCircle className="h-4 w-4" aria-hidden="true" />
        Couldn’t load the pages.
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
          <CardTitle>Policy pages</CardTitle>
          <Button variant="save" onClick={() => setDialog({ kind: 'form' })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Page
          </Button>
        </CardHeader>
        <CardBody className="p-0">
          {seeding ? (
            <p className="text-walnut flex items-center justify-center gap-2 px-4 py-8 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating the policy page drafts…
            </p>
          ) : query.data.length === 0 ? (
            <p className="text-walnut px-4 py-8 text-center text-sm">
              No pages yet. Add one for each footer policy link.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-ledger text-espresso border-b text-sm font-semibold">
                    <th scope="col" className="px-4 py-3.5">
                      Page
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Address
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Updated
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Published
                    </th>
                    <th scope="col" className="py-3.5 pr-4 pl-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-ledger divide-y">
                  {query.data.map((page) => (
                    <tr key={page.id} className="hover:bg-linen/60 transition-colors duration-150">
                      <td className="text-espresso px-4 py-3 font-medium">{page.title}</td>
                      <td className="text-walnut px-3 py-3 break-all">/{page.slug}</td>
                      <td className="text-walnut px-3 py-3 tabular-nums">
                        {formatListDate(page.updatedAt)}
                      </td>
                      <td className="px-3 py-3">
                        <Switch
                          checked={page.isPublished}
                          disabled={toggle.isPending && toggle.variables?.id === page.id}
                          onCheckedChange={(next) =>
                            toggle.mutate({ id: page.id, isPublished: next })
                          }
                          ariaLabel={`${page.isPublished ? 'Unpublish' : 'Publish'} ${page.title}`}
                        />
                      </td>
                      <td className="py-3 pr-4 pl-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            className={iconButtonClass}
                            onClick={() => setDialog({ kind: 'form', pageId: page.id })}
                            aria-label={`Edit ${page.title}`}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className={iconButtonClass}
                            onClick={() => setDialog({ kind: 'delete', page })}
                            aria-label={`Delete ${page.title}`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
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
        <PageEditor pageId={dialog.pageId} onClose={() => setDialog(null)} />
      ) : null}

      {dialog?.kind === 'delete' ? (
        <Modal
          title={`Delete ${dialog.page.title}?`}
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
                onClick={() => remove.mutate(dialog.page)}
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
            /{dialog.page.slug} will show “page not found”. To hide it for now, unpublish it
            instead.
          </p>
        </Modal>
      ) : null}
    </>
  );
}
