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
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GripVertical, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { MenuSettings } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  BRANDS_MENU_ITEM_ID,
  MAX_MENU_ITEMS,
  adminMenuKeys,
  menuRowsToInput,
  menuToRows,
  saveMenuSettings,
  type MenuFormErrors,
  type MenuRow,
} from '@/lib/admin-menu-client';
import { cn } from '@/lib/utils';

interface RowProps {
  row: MenuRow;
  index: number;
  formId: string;
  errors: MenuFormErrors;
  onChange: (patch: Partial<MenuRow>) => void;
  onRemove: () => void;
}

function MenuItemRow({ row, index, formId, errors, onChange, onRemove }: RowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.key });
  const name = row.label.trim() || `item ${index + 1}`;
  const isBrands = row.id === BRANDS_MENU_ITEM_ID;

  const field = (key: 'label' | 'href') => {
    const errorKey = `items.${index}.${key}`;
    return {
      error: errors[errorKey] ? (
        <p id={`${formId}-${errorKey}-error`} className="text-status-danger-ink text-xs">
          {errors[errorKey]}
        </p>
      ) : null,
      props: {
        'aria-invalid': errors[errorKey] ? true : undefined,
        'aria-describedby': errors[errorKey] ? `${formId}-${errorKey}-error` : undefined,
      },
    };
  };
  const label = field('label');
  const href = field('href');

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'bg-paper grid grid-cols-[auto_1fr_auto] items-start gap-2 py-3 sm:grid-cols-[auto_1fr_1.4fr_auto_auto]',
        isDragging && 'bg-linen relative z-10 shadow-sm',
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="text-walnut hover:text-espresso focus-visible:ring-focus-ring inline-flex h-9 w-9 cursor-grab touch-none items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none active:cursor-grabbing"
        aria-label={`Reorder ${name}, position ${index + 1}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      <div className="space-y-1">
        <Input
          aria-label={`Menu item ${index + 1} label`}
          placeholder="Label"
          value={row.label}
          onChange={(e) => onChange({ label: e.target.value })}
          {...label.props}
        />
        {label.error ??
          (isBrands ? <p className="text-muted text-xs">Opens the brands menu</p> : null)}
      </div>
      <div className="col-start-2 space-y-1 sm:col-start-auto">
        <Input
          aria-label={`Menu item ${index + 1} link`}
          placeholder="/shop or https://…"
          value={row.href}
          onChange={(e) => onChange({ href: e.target.value })}
          {...href.props}
        />
        {href.error}
      </div>
      <Switch
        className="col-start-2 h-9 items-center sm:col-start-auto"
        checked={row.visible}
        onCheckedChange={(visible) => onChange({ visible })}
        ariaLabel={`Show ${name} in the menu`}
      />
      <Button
        variant="outline"
        size="sm"
        className="col-start-3 row-start-1 sm:col-start-auto sm:row-start-auto"
        aria-label={`Remove ${name}`}
        disabled={isBrands}
        title={isBrands ? 'Hide it instead; it opens the brands menu' : undefined}
        onClick={onRemove}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </li>
  );
}

export interface MenuManagerProps {
  initial: MenuSettings | null;
}

/** Storefront top navigation: rename, relink, hide and drag to reorder, up to 10 items. */
export function MenuManager({ initial }: MenuManagerProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [rows, setRows] = React.useState<MenuRow[]>(() => menuToRows(initial));
  const [errors, setErrors] = React.useState<MenuFormErrors>({});
  const nextKey = React.useRef(0);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const mutation = useMutation({
    mutationFn: saveMenuSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(adminMenuKeys.menu, saved);
      setRows(menuToRows(saved));
      toast.success('Menu saved. The storefront updates within a few minutes.');
    },
    onError: (error) =>
      toast.error(error instanceof Error && error.message ? error.message : 'Couldn’t save.'),
  });

  // Row positions shift on reorder/add/remove, so per-row errors are dropped with any list change.
  const setList = (next: MenuRow[]): void => {
    setRows(next);
    setErrors({});
  };

  const handleDragEnd = ({ active, over }: DragEndEvent): void => {
    if (!over || active.id === over.id) return;
    const from = rows.findIndex((r) => r.key === active.id);
    const to = rows.findIndex((r) => r.key === over.id);
    if (from >= 0 && to >= 0) setList(arrayMove(rows, from, to));
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = menuRowsToInput(rows);
    if (!result.ok) {
      setErrors(result.errors);
      toast.error('Fix the highlighted fields.');
      return;
    }
    mutation.mutate(result.input);
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Top navigation</CardTitle>
        </CardHeader>
        <CardBody>
          <p className="text-muted text-xs">
            Drag to reorder. Hidden items stay saved but don’t show on the storefront.
          </p>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={rows.map((r) => r.key)} strategy={verticalListSortingStrategy}>
              <ul className="divide-ledger divide-y">
                {rows.map((row, index) => (
                  <MenuItemRow
                    key={row.key}
                    row={row}
                    index={index}
                    formId={formId}
                    errors={errors}
                    onChange={(patch) => {
                      setRows(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
                      setErrors((prev) => ({
                        ...prev,
                        ...Object.fromEntries(
                          Object.keys(patch).map((k) => [`items.${index}.${k}`, undefined]),
                        ),
                      }));
                    }}
                    onRemove={() => setList(rows.filter((_, i) => i !== index))}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          {errors.items ? <p className="text-status-danger-ink text-xs">{errors.items}</p> : null}
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={rows.length >= MAX_MENU_ITEMS}
            onClick={() =>
              setList([
                ...rows,
                { key: `new-${nextKey.current++}`, id: null, label: '', href: '', visible: true },
              ])
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add item
          </Button>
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
  );
}
