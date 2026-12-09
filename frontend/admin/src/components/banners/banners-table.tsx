'use client';

import * as React from 'react';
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
import { GripVertical, Pencil, Trash2 } from 'lucide-react';
import type { AdminBanner, BannerStatus } from '@ruvlora/shared';
import { Switch } from '@/components/ui/switch';
import { BANNER_STATUS_LABELS, formatBannerSchedule } from '@/lib/admin-banners-client';
import { cn } from '@/lib/utils';

const STATUS_TONES: Record<BannerStatus, { chip: string; dot: string }> = {
  live: { chip: 'bg-status-success-bg text-status-success-ink', dot: 'bg-status-success-ink' },
  scheduled: { chip: 'bg-status-info-bg text-status-info-ink', dot: 'bg-btn-blue' },
  expired: { chip: 'bg-status-danger-bg text-status-danger-ink', dot: 'bg-btn-red' },
  inactive: { chip: 'bg-btn-gray text-walnut', dot: 'bg-muted' },
};

export function BannerStatusBadge({ status }: { status: BannerStatus }): React.JSX.Element {
  const tone = STATUS_TONES[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        tone.chip,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} aria-hidden="true" />
      {BANNER_STATUS_LABELS[status]}
    </span>
  );
}

const iconButtonClass =
  'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

export interface BannersTableProps {
  /** One location's banners, in display order. */
  items: readonly AdminBanner[];
  onEdit: (banner: AdminBanner) => void;
  onDelete: (banner: AdminBanner) => void;
  onToggleActive: (banner: AdminBanner, isActive: boolean) => void;
  onReorder: (ordered: AdminBanner[]) => void;
  /** Banners whose active switch is saving. */
  pendingIds: ReadonlySet<string>;
  /** True while a reorder is saving; drag handles are disabled. */
  reordering: boolean;
}

interface RowProps {
  banner: AdminBanner;
  position: number;
  props: BannersTableProps;
}

function BannerRow({ banner, position, props }: RowProps): React.JSX.Element {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: banner.id, disabled: props.reordering });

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
          aria-label={`Reorder ${banner.title}, position ${position}`}
          disabled={props.reordering}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-3">
          <img
            src={banner.desktopImageUrl}
            alt=""
            className="bg-linen h-12 w-24 shrink-0 rounded-md object-cover"
          />
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => props.onEdit(banner)}
              className="text-espresso focus-visible:ring-focus-ring block max-w-xs cursor-pointer truncate rounded-sm text-left font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
            >
              {banner.title}
            </button>
            {banner.subtitle ? (
              <p className="text-walnut max-w-xs truncate text-xs">{banner.subtitle}</p>
            ) : null}
          </div>
        </div>
      </td>
      <td className="text-walnut max-w-[200px] truncate px-3 py-3 text-xs">
        {banner.linkUrl ? (
          <span title={banner.linkUrl}>
            {banner.buttonText ? `${banner.buttonText} → ` : ''}
            <span className="font-mono">{banner.linkUrl}</span>
          </span>
        ) : (
          <span className="text-muted">No link</span>
        )}
      </td>
      <td className="text-walnut px-3 py-3 whitespace-nowrap tabular-nums">
        {formatBannerSchedule(banner)}
      </td>
      <td className="px-3 py-3">
        <BannerStatusBadge status={banner.status} />
      </td>
      <td className="px-3 py-3">
        <Switch
          checked={banner.isActive}
          disabled={props.pendingIds.has(banner.id)}
          onCheckedChange={(next) => props.onToggleActive(banner, next)}
          ariaLabel={`${banner.isActive ? 'Deactivate' : 'Activate'} ${banner.title}`}
        />
      </td>
      <td className="py-3 pr-4 pl-3">
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            className={iconButtonClass}
            onClick={() => props.onEdit(banner)}
            aria-label={`Edit ${banner.title}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={iconButtonClass}
            onClick={() => props.onDelete(banner)}
            aria-label={`Delete ${banner.title}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
}

/** Banner list for one location; rows reorder by dragging the handle (mouse, touch or keyboard). */
export function BannersTable(props: BannersTableProps): React.JSX.Element {
  const { items, onReorder } = props;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent): void => {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((b) => b.id === active.id);
    const to = items.findIndex((b) => b.id === over.id);
    if (from < 0 || to < 0) return;
    onReorder(arrayMove([...items], from, to));
  };

  return (
    <div className="relative overflow-x-auto">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <table className="w-full min-w-[880px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-ledger text-espresso border-b text-sm font-semibold">
              <th scope="col" className="w-12 py-3.5 pr-1 pl-3">
                <span className="sr-only">Order</span>
              </th>
              <th scope="col" className="px-3 py-3.5">
                Banner
              </th>
              <th scope="col" className="px-3 py-3.5">
                Link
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
          <SortableContext items={items.map((b) => b.id)} strategy={verticalListSortingStrategy}>
            <tbody className="divide-ledger divide-y">
              {items.map((banner, index) => (
                <BannerRow key={banner.id} banner={banner} position={index + 1} props={props} />
              ))}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
    </div>
  );
}
