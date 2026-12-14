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
import type { HeroBadgesSettings } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  HERO_BADGE_ICONS,
  MAX_HERO_BADGES,
  adminHeroBadgesKeys,
  heroBadgeRowsToInput,
  heroBadgesToRows,
  saveHeroBadgesSettings,
  type HeroBadgeFormErrors,
  type HeroBadgeRow,
} from '@/lib/admin-hero-badges-client';
import { cn } from '@/lib/utils';

interface RowProps {
  row: HeroBadgeRow;
  index: number;
  formId: string;
  errors: HeroBadgeFormErrors;
  canRemove: boolean;
  onChange: (patch: Partial<HeroBadgeRow>) => void;
  onRemove: () => void;
}

function BadgeRow({ row, index, formId, errors, canRemove, onChange, onRemove }: RowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.key });
  const name = row.title.trim() || `badge ${index + 1}`;

  const field = (key: 'title' | 'text') => {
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
  const title = field('title');
  const text = field('text');

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'bg-paper grid grid-cols-[auto_1fr_auto] items-start gap-2 py-3 sm:grid-cols-[auto_11rem_1fr_1.4fr_auto]',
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
      <Select
        aria-label={`Badge ${index + 1} icon`}
        value={row.icon}
        onChange={(e) => {
          const icon = HERO_BADGE_ICONS.find((i) => i.id === e.target.value)?.id;
          if (icon) onChange({ icon });
        }}
      >
        {HERO_BADGE_ICONS.map((i) => (
          <option key={i.id} value={i.id}>
            {i.label}
          </option>
        ))}
      </Select>
      <div className="col-start-2 space-y-1 sm:col-start-auto">
        <Input
          aria-label={`Badge ${index + 1} title`}
          placeholder="Title"
          maxLength={40}
          value={row.title}
          onChange={(e) => onChange({ title: e.target.value })}
          {...title.props}
        />
        {title.error}
      </div>
      <div className="col-start-2 space-y-1 sm:col-start-auto">
        <Textarea
          aria-label={`Badge ${index + 1} text`}
          placeholder="Short line under the title"
          rows={2}
          maxLength={120}
          value={row.text}
          onChange={(e) => onChange({ text: e.target.value })}
          {...text.props}
        />
        {text.error}
      </div>
      <Button
        variant="outline"
        size="sm"
        className="col-start-3 row-start-1 sm:col-start-auto sm:row-start-auto"
        aria-label={`Remove ${name}`}
        disabled={!canRemove}
        title={canRemove ? undefined : 'At least one badge is required'}
        onClick={onRemove}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </li>
  );
}

export interface HeroBadgesFormProps {
  initial: HeroBadgesSettings | null;
}

/** Homepage "Our Services" badges: icon, title, text, drag to reorder, 1-4 badges. */
export function HeroBadgesForm({ initial }: HeroBadgesFormProps): React.JSX.Element {
  const formId = React.useId();
  const queryClient = useQueryClient();
  const [rows, setRows] = React.useState<HeroBadgeRow[]>(() => heroBadgesToRows(initial));
  const [errors, setErrors] = React.useState<HeroBadgeFormErrors>({});
  const nextKey = React.useRef(0);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const mutation = useMutation({
    mutationFn: saveHeroBadgesSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(adminHeroBadgesKeys.badges, saved);
      setRows(heroBadgesToRows(saved));
      toast.success('Badges saved. The storefront updates within a few minutes.');
    },
    onError: (error) =>
      toast.error(error instanceof Error && error.message ? error.message : 'Couldn’t save.'),
  });

  // Row positions shift on reorder/add/remove, so per-row errors are dropped with any list change.
  const setList = (next: HeroBadgeRow[]): void => {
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
    const result = heroBadgeRowsToInput(rows);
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
          <CardTitle>Our Services badges</CardTitle>
        </CardHeader>
        <CardBody>
          <p className="text-muted text-xs">
            Shown on the homepage below the text section. Drag to reorder; 1 to 4 badges.
          </p>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={rows.map((r) => r.key)} strategy={verticalListSortingStrategy}>
              <ul className="divide-ledger divide-y">
                {rows.map((row, index) => (
                  <BadgeRow
                    key={row.key}
                    row={row}
                    index={index}
                    formId={formId}
                    errors={errors}
                    canRemove={rows.length > 1}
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
            disabled={rows.length >= MAX_HERO_BADGES}
            onClick={() =>
              setList([
                ...rows,
                { key: `new-${nextKey.current++}`, icon: 'source', title: '', text: '' },
              ])
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add badge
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
