'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, GalleryHorizontal, Loader2, Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminBanner, BannerLocation } from '@ruvlora/shared';
import { BannerFormDialog } from '@/components/banners/banner-form-dialog';
import { BannersTable } from '@/components/banners/banners-table';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  BANNER_LOCATIONS,
  adminBannerKeys,
  applyBannerOrder,
  bannersForLocation,
  deleteAdminBanner,
  listAdminBanners,
  reorderAdminBanners,
  setAdminBannerActive,
} from '@/lib/admin-banners-client';
import { cn } from '@/lib/utils';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

type DialogState = { kind: 'form'; banner?: AdminBanner } | { kind: 'delete'; banner: AdminBanner };

export default function BannersPage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [location, setLocation] = React.useState<BannerLocation>('hero');
  const [dialog, setDialog] = React.useState<DialogState | null>(null);
  const [pendingIds, setPendingIds] = React.useState<ReadonlySet<string>>(new Set());

  const bannersQuery = useQuery({ queryKey: adminBannerKeys.all, queryFn: listAdminBanners });
  const all = bannersQuery.data;
  const items = React.useMemo(() => bannersForLocation(all ?? [], location), [all, location]);

  const setPending = (id: string, on: boolean): void =>
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const toggleMutation = useMutation({
    mutationFn: ({ banner, isActive }: { banner: AdminBanner; isActive: boolean }) =>
      setAdminBannerActive(banner.id, isActive),
    onMutate: ({ banner }) => setPending(banner.id, true),
    onSuccess: (saved) => {
      queryClient.setQueryData<AdminBanner[]>(adminBannerKeys.all, (prev) =>
        prev?.map((b) => (b.id === saved.id ? saved : b)),
      );
      toast.success(`“${saved.title}” ${saved.isActive ? 'activated' : 'deactivated'}.`);
    },
    onError: (error) => toast.error(errorMessage(error, 'Couldn’t change the banner.')),
    onSettled: (_data, _error, { banner }) => setPending(banner.id, false),
  });

  // Optimistic: the new order shows at once and rolls back to the server's if saving fails.
  const reorderMutation = useMutation({
    mutationFn: ({ at, ordered }: { at: BannerLocation; ordered: AdminBanner[] }) =>
      reorderAdminBanners(
        at,
        ordered.map((b) => b.id),
      ),
    onMutate: ({ at, ordered }) => {
      queryClient.setQueryData<AdminBanner[]>(adminBannerKeys.all, (prev) =>
        prev ? applyBannerOrder(prev, at, ordered) : prev,
      );
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(adminBannerKeys.all, saved);
      toast.success('Banner order saved.');
    },
    onError: async (error) => {
      toast.error(errorMessage(error, 'Couldn’t save the new order.'));
      await queryClient.invalidateQueries({ queryKey: adminBannerKeys.all });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (banner: AdminBanner) => deleteAdminBanner(banner.id),
    onSuccess: async (_data, banner) => {
      toast.success(`Banner “${banner.title}” deleted.`);
      setDialog(null);
      await queryClient.invalidateQueries({ queryKey: adminBannerKeys.all });
    },
    onError: (error) => toast.error(errorMessage(error, 'Couldn’t delete the banner.')),
  });

  const countFor = (at: BannerLocation): number | null =>
    all ? all.filter((b) => b.displayLocation === at).length : null;

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Banners</h1>
          <p className="text-walnut mt-1 text-sm">Content / Banners</p>
        </div>
        <Button
          variant="save"
          size="lg"
          className="h-11"
          onClick={() => setDialog({ kind: 'form' })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Banner
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Banner location"
          className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
        >
          {BANNER_LOCATIONS.map((l) => {
            const count = countFor(l.id);
            return (
              <button
                key={l.id}
                type="button"
                role="tab"
                aria-selected={location === l.id}
                onClick={() => setLocation(l.id)}
                className={cn(
                  'focus-visible:ring-focus-ring h-8 shrink-0 cursor-pointer rounded-sm px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                  location === l.id
                    ? 'bg-paper text-espresso font-medium shadow-sm'
                    : 'text-walnut hover:text-espresso',
                )}
              >
                {l.label}
                {count !== null ? (
                  <span className="text-muted ml-1.5 tabular-nums">{count}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        {items.length > 1 ? (
          <p className="text-walnut text-xs">
            Drag <span className="sr-only">the handle</span>to reorder; the top banner shows first.
          </p>
        ) : null}
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {bannersQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading banners"
          >
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-linen h-16 animate-pulse rounded-md" />
            ))}
          </div>
        ) : bannersQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load banners</p>
              <p className="text-walnut text-xs">
                {errorMessage(bannersQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void bannersQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <GalleryHorizontal className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">No banners here yet</h2>
              <p className="text-walnut text-sm">
                Add a banner with a desktop and a mobile image to show it on the home page.
              </p>
            </div>
            <Button variant="save" size="md" onClick={() => setDialog({ kind: 'form' })}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Banner
            </Button>
          </div>
        ) : (
          <BannersTable
            items={items}
            pendingIds={pendingIds}
            reordering={reorderMutation.isPending}
            onEdit={(banner) => setDialog({ kind: 'form', banner })}
            onDelete={(banner) => setDialog({ kind: 'delete', banner })}
            onToggleActive={(banner, isActive) => toggleMutation.mutate({ banner, isActive })}
            onReorder={(ordered) => reorderMutation.mutate({ at: location, ordered })}
          />
        )}
      </div>

      {dialog?.kind === 'form' ? (
        <BannerFormDialog
          banner={dialog.banner}
          location={location}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {dialog?.kind === 'delete' ? (
        <Modal
          title={`Delete “${dialog.banner.title}”?`}
          onClose={() => setDialog(null)}
          locked={deleteMutation.isPending}
          className="sm:max-w-md"
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => setDialog(null)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(dialog.banner)}
              >
                {deleteMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Delete
              </Button>
            </>
          }
        >
          <p className="text-walnut text-sm">
            The banner is removed from the storefront for good. The images stay in the media
            gallery. To hide it for a while, switch it off instead.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
