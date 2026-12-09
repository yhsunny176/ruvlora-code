'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertCircle,
  Copy,
  GripVertical,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { BannerStatusBadge } from '@/components/banners/banners-table';
import { PopupEditor } from '@/components/content/popup-editor';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import {
  MAX_POPUPS,
  adminPopupKeys,
  duplicatePopup,
  fetchPopups,
  formatPopupRules,
  formatPopupSchedule,
  popupStatus,
  savePopups,
  type Popup,
} from '@/lib/admin-popups-client';
import { cn } from '@/lib/utils';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const iconButtonClass =
  'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

type DialogState = { kind: 'form'; popup?: Popup } | { kind: 'delete'; popup: Popup };

interface RowActions {
  busy: boolean;
  canDuplicate: boolean;
  onEdit: (popup: Popup) => void;
  onDuplicate: (popup: Popup) => void;
  onDelete: (popup: Popup) => void;
  onToggleActive: (popup: Popup, isActive: boolean) => void;
}

function PopupRow({
  popup,
  position,
  actions,
}: {
  popup: Popup;
  position: number;
  actions: RowActions;
}): React.JSX.Element {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: popup.id, disabled: actions.busy });

  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'hover:bg-linen/60 transition-colors duration-150',
        isDragging && 'bg-linen relative z-10 shadow-sm',
      )}
    >
      <td className="py-3 pr-1 pl-3">
        <button
          ref={setActivatorNodeRef}
          type="button"
          className={cn(iconButtonClass, 'cursor-grab touch-none active:cursor-grabbing')}
          aria-label={`Reorder ${popup.name}, priority ${position}`}
          disabled={actions.busy}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-3">
          <img
            src={popup.desktopImageUrl}
            alt=""
            className="bg-linen h-12 w-18 shrink-0 rounded-md object-cover"
          />
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => actions.onEdit(popup)}
              className="text-espresso focus-visible:ring-focus-ring block max-w-xs cursor-pointer truncate rounded-sm text-left font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
            >
              {popup.name}
            </button>
            {popup.headline ? (
              <p className="text-walnut max-w-xs truncate text-xs">{popup.headline}</p>
            ) : null}
          </div>
        </div>
      </td>
      <td className="text-walnut max-w-[260px] px-3 py-3 text-xs">
        {formatPopupRules(popup)}
        {popup.couponCode ? (
          <span className="text-espresso mt-0.5 block font-mono">{popup.couponCode}</span>
        ) : null}
      </td>
      <td className="text-walnut px-3 py-3 whitespace-nowrap tabular-nums">
        {formatPopupSchedule(popup)}
      </td>
      <td className="px-3 py-3">
        <BannerStatusBadge status={popupStatus(popup)} />
      </td>
      <td className="px-3 py-3">
        <Switch
          checked={popup.isActive}
          disabled={actions.busy}
          onCheckedChange={(next) => actions.onToggleActive(popup, next)}
          ariaLabel={`${popup.isActive ? 'Deactivate' : 'Activate'} ${popup.name}`}
        />
      </td>
      <td className="py-3 pr-4 pl-3">
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            className={iconButtonClass}
            onClick={() => actions.onEdit(popup)}
            aria-label={`Edit ${popup.name}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={iconButtonClass}
            disabled={actions.busy || !actions.canDuplicate}
            onClick={() => actions.onDuplicate(popup)}
            aria-label={`Duplicate ${popup.name}`}
            title={actions.canDuplicate ? undefined : `At most ${MAX_POPUPS} popups`}
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={iconButtonClass}
            disabled={actions.busy}
            onClick={() => actions.onDelete(popup)}
            aria-label={`Delete ${popup.name}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function PopupAdsPage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = React.useState<DialogState | null>(null);
  const popupsQuery = useQuery({ queryKey: adminPopupKeys.all, queryFn: fetchPopups });
  const items = popupsQuery.data ?? [];
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Every list change saves the whole setting; optimistic, rolled back to the server's on failure.
  const listMutation = useMutation({
    mutationFn: ({ next }: { next: Popup[]; success: string }) => savePopups(next),
    onMutate: ({ next }) => queryClient.setQueryData(adminPopupKeys.all, next),
    onSuccess: (_saved, { success }) => {
      toast.success(success);
      setDialog(null);
    },
    onError: async (error) => {
      toast.error(errorMessage(error, 'Couldn’t save the popups.'));
      await queryClient.invalidateQueries({ queryKey: adminPopupKeys.all });
    },
  });
  const busy = listMutation.isPending;
  const canAdd = items.length < MAX_POPUPS;

  const actions: RowActions = {
    busy,
    canDuplicate: canAdd,
    onEdit: (popup) => setDialog({ kind: 'form', popup }),
    onDuplicate: (popup) =>
      listMutation.mutate({
        next: duplicatePopup(items, popup.id, crypto.randomUUID()),
        success: `“${popup.name}” duplicated (switched off).`,
      }),
    onDelete: (popup) => setDialog({ kind: 'delete', popup }),
    onToggleActive: (popup, isActive) =>
      listMutation.mutate({
        next: items.map((p) => (p.id === popup.id ? { ...p, isActive } : p)),
        success: `“${popup.name}” ${isActive ? 'activated' : 'deactivated'}.`,
      }),
  };

  const handleDragEnd = ({ active, over }: DragEndEvent): void => {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((p) => p.id === active.id);
    const to = items.findIndex((p) => p.id === over.id);
    if (from < 0 || to < 0) return;
    listMutation.mutate({ next: arrayMove([...items], from, to), success: 'Popup order saved.' });
  };

  const addButton = (size: 'lg' | 'md') => (
    <Button
      variant="save"
      size={size}
      className={size === 'lg' ? 'h-11' : undefined}
      disabled={!canAdd}
      title={canAdd ? undefined : `At most ${MAX_POPUPS} popups`}
      onClick={() => setDialog({ kind: 'form' })}
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      Add Popup
    </Button>
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Popup Ads</h1>
          <p className="text-walnut mt-1 text-sm">Content / Popup Ads</p>
        </div>
        {addButton('lg')}
      </div>

      {items.length > 1 ? (
        <p className="text-walnut text-xs">
          Shoppers see at most one popup per visit: the highest one in this list that fits the page.
          Drag <span className="sr-only">the handle</span>to change priority.
        </p>
      ) : null}

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {popupsQuery.isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-busy="true" aria-label="Loading popups">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-linen h-16 animate-pulse rounded-md" />
            ))}
          </div>
        ) : popupsQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load popups</p>
              <p className="text-walnut text-xs">
                {errorMessage(popupsQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void popupsQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Megaphone className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">No popups yet</h2>
              <p className="text-walnut text-sm">
                Add a popup to announce a sale or a coupon without getting in shoppers’ way.
              </p>
            </div>
            {addButton('md')}
          </div>
        ) : (
          <div className="relative overflow-x-auto">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <table className="w-full min-w-[920px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-ledger text-espresso border-b text-sm font-semibold">
                    <th scope="col" className="w-12 py-3.5 pr-1 pl-3">
                      <span className="sr-only">Priority</span>
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Popup
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Rules
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Schedule
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3.5">
                      Active
                    </th>
                    <th scope="col" className="py-3.5 pr-4 pl-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <SortableContext
                  items={items.map((p) => p.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <tbody className="divide-ledger divide-y">
                    {items.map((popup, index) => (
                      <PopupRow
                        key={popup.id}
                        popup={popup}
                        position={index + 1}
                        actions={actions}
                      />
                    ))}
                  </tbody>
                </SortableContext>
              </table>
            </DndContext>
          </div>
        )}
      </div>

      {dialog?.kind === 'form' ? (
        <PopupEditor items={items} popup={dialog.popup} onClose={() => setDialog(null)} />
      ) : null}

      {dialog?.kind === 'delete' ? (
        <Modal
          title={`Delete “${dialog.popup.name}”?`}
          onClose={() => setDialog(null)}
          locked={busy}
          className="sm:max-w-md"
          footer={
            <>
              <Button variant="outline" onClick={() => setDialog(null)} disabled={busy}>
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={() =>
                  listMutation.mutate({
                    next: items.filter((p) => p.id !== dialog.popup.id),
                    success: `Popup “${dialog.popup.name}” deleted.`,
                  })
                }
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Delete
              </Button>
            </>
          }
        >
          <p className="text-walnut text-sm">
            The popup is removed for good. The images stay in the media gallery. To hide it for a
            while, switch it off instead.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
