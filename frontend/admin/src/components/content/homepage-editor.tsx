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
import { GripVertical, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { HomepageSettings } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  HOMEPAGE_SECTIONS,
  adminHomepageKeys,
  homepageRowsToInput,
  homepageToRows,
  saveHomepageSettings,
  type HomepageFormErrors,
  type HomepageRow,
} from '@/lib/admin-homepage-client';
import { cn } from '@/lib/utils';

interface RowProps {
  row: HomepageRow;
  index: number;
  formId: string;
  error: string | undefined;
  onChange: (patch: Partial<HomepageRow>) => void;
}

function SectionRow({ row, index, formId, error, onChange }: RowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.id });
  const meta = HOMEPAGE_SECTIONS[row.id];
  const errorId = `${formId}-${row.id}-title-error`;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'bg-paper grid grid-cols-[auto_1fr_auto] items-start gap-2 py-3 sm:grid-cols-[auto_1fr_1.4fr_auto]',
        isDragging && 'bg-linen relative z-10 shadow-sm',
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="text-walnut hover:text-espresso focus-visible:ring-focus-ring inline-flex h-9 w-9 cursor-grab touch-none items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none active:cursor-grabbing"
        aria-label={`Reorder ${meta.label}, position ${index + 1}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      <div className="min-h-9 pt-2">
        <p className={cn('text-espresso text-sm font-medium', !row.visible && 'text-muted')}>
          {meta.label}
        </p>
        {meta.hint ? <p className="text-muted text-xs">{meta.hint}</p> : null}
      </div>
      <Switch
        className="col-start-3 row-start-1 h-9 items-center sm:col-start-4"
        checked={row.visible}
        onCheckedChange={(visible) => onChange({ visible })}
        ariaLabel={`Show ${meta.label} on the homepage`}
      />
      {meta.defaultTitle ? (
        <div className="col-start-2 space-y-1 sm:col-start-3 sm:row-start-1">
          <Input
            aria-label={`${meta.label} title`}
            placeholder={meta.defaultTitle}
            value={row.title}
            onChange={(e) => onChange({ title: e.target.value })}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          {error ? (
            <p id={errorId} className="text-status-danger-ink text-xs">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export interface HomepageEditorProps {
  initial: HomepageSettings | null;
}

/** Home sections after the hero: show/hide, drag to reorder, rename the product section titles. */
export function HomepageEditor({ initial }: HomepageEditorProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [rows, setRows] = React.useState<HomepageRow[]>(() => homepageToRows(initial));
  const [errors, setErrors] = React.useState<HomepageFormErrors>({});
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const mutation = useMutation({
    mutationFn: saveHomepageSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(adminHomepageKeys.homepage, saved);
      setRows(homepageToRows(saved));
      toast.success('Homepage saved. The storefront updates within a few minutes.');
    },
    onError: (error) =>
      toast.error(error instanceof Error && error.message ? error.message : 'Couldn’t save.'),
  });

  const handleDragEnd = ({ active, over }: DragEndEvent): void => {
    if (!over || active.id === over.id) return;
    const from = rows.findIndex((r) => r.id === active.id);
    const to = rows.findIndex((r) => r.id === over.id);
    if (from < 0 || to < 0) return;
    setRows(arrayMove(rows, from, to));
    setErrors({}); // errors are keyed by position
  };

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    const result = homepageRowsToInput(rows);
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
          <CardTitle>Homepage sections</CardTitle>
        </CardHeader>
        <CardBody>
          <p className="text-muted text-xs">
            The hero banner always comes first. Drag to reorder the rest; hidden sections stay saved
            but don’t show. Leave a title blank to keep the built-in one.
          </p>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
              <ul className="divide-ledger divide-y">
                {rows.map((row, index) => (
                  <SectionRow
                    key={row.id}
                    row={row}
                    index={index}
                    formId={formId}
                    error={errors[`sections.${index}.title`]}
                    onChange={(patch) => {
                      setRows(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
                      setErrors((prev) => ({ ...prev, [`sections.${index}.title`]: undefined }));
                    }}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          {errors.sections ? (
            <p className="text-status-danger-ink text-xs">{errors.sections}</p>
          ) : null}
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
