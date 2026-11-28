'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Check, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { NoteCategoryEnum } from '@ruvlora/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  createFragranceNote,
  deleteFragranceNote,
  listAdminFragranceNotes,
  slugifyText,
  updateFragranceNote,
  type AdminFragranceNoteRecord,
} from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';
import { useAdminSession } from '@/lib/use-admin-session';

export interface NoteGroup {
  category: string;
  notes: AdminFragranceNoteRecord[];
}

export function groupNotesByCategory(notes: AdminFragranceNoteRecord[]): NoteGroup[] {
  const map = new Map<string, AdminFragranceNoteRecord[]>();
  for (const note of notes) {
    const list = map.get(note.category) ?? [];
    list.push(note);
    map.set(note.category, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, list]) => ({
      category,
      notes: [...list].sort((a, b) => a.name.localeCompare(b.name)),
    }));
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError || err instanceof Error ? err.message : fallback;
}

interface NoteGroupProps {
  category: string;
  notes: AdminFragranceNoteRecord[];
  isReadOnly: boolean;
  onChanged: () => void;
}

export function NoteCategoryGroup({
  category,
  notes,
  isReadOnly,
  onChanged,
}: NoteGroupProps): React.JSX.Element {
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draftName, setDraftName] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: (note: AdminFragranceNoteRecord) =>
      updateFragranceNote(note.id, { name: draftName.trim(), slug: slugifyText(draftName) }),
    onSuccess: () => {
      setEditingId(null);
      setError(null);
      onChanged();
    },
    onError: (err) => setError(errorMessage(err, 'Unable to update note.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteFragranceNote(id),
    onSuccess: () => {
      setError(null);
      onChanged();
    },
    onError: (err) => setError(errorMessage(err, 'Unable to delete note.')),
  });

  return (
    <section className="border-strong bg-paper shadow-sheet rounded-lg border">
      <header className="border-ledger bg-linen flex items-center justify-between border-b px-4 py-2.5">
        <h2 className="text-espresso text-sm font-semibold">{category}</h2>
        <Badge variant="neutral">{notes.length}</Badge>
      </header>
      {error ? (
        <p role="alert" className="text-status-danger-ink px-4 pt-3 text-xs font-medium">
          {error}
        </p>
      ) : null}
      <ul className="divide-ledger divide-y">
        {notes.map((note) => {
          const usage = note.usageCount ?? 0;
          const isEditing = editingId === note.id;
          return (
            <li key={note.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              {isEditing ? (
                <Input
                  aria-label={`Rename ${note.name}`}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="h-8 max-w-xs"
                />
              ) : (
                <div>
                  <span className="text-espresso text-sm font-medium">{note.name}</span>
                  <span className="text-muted ml-2 font-mono text-xs">/{note.slug}</span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <span className="text-walnut text-xs">
                  {usage} {usage === 1 ? 'product' : 'products'}
                </span>
                {!isReadOnly ? (
                  isEditing ? (
                    <div className="inline-flex gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        aria-label={`Save ${note.name}`}
                        disabled={saveMutation.isPending || draftName.trim().length < 2}
                        onClick={() => saveMutation.mutate(note)}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label="Cancel edit"
                        onClick={() => setEditingId(null)}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : (
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        aria-label={`Edit ${note.name}`}
                        onClick={() => {
                          setError(null);
                          setDraftName(note.name);
                          setEditingId(note.id);
                        }}
                        className="border-ledger bg-paper text-walnut hover:text-espresso inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${note.name}`}
                        title={usage > 0 ? 'In use by products - cannot delete' : 'Delete note'}
                        disabled={usage > 0 || deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(note.id)}
                        className="border-ledger bg-paper text-walnut hover:text-btn-red inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function NotesManager(): React.JSX.Element {
  const queryClient = useQueryClient();
  const { isReadOnly } = useAdminSession();
  const [search, setSearch] = React.useState('');
  const [newName, setNewName] = React.useState('');
  const [newCategory, setNewCategory] = React.useState<string>('Citrus');
  const [createError, setCreateError] = React.useState<string | null>(null);

  const notesQuery = useQuery({
    queryKey: ['admin', 'notes', 'full'],
    queryFn: listAdminFragranceNotes,
  });

  const refresh = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'notes'] });
  }, [queryClient]);

  const createMutation = useMutation({
    mutationFn: () =>
      createFragranceNote({
        name: newName.trim(),
        slug: slugifyText(newName),
        category: newCategory as (typeof NoteCategoryEnum.options)[number],
      }),
    onSuccess: () => {
      setNewName('');
      setCreateError(null);
      refresh();
    },
    onError: (err) => setCreateError(errorMessage(err, 'Unable to create note.')),
  });

  const groups = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = notesQuery.data ?? [];
    return groupNotesByCategory(
      q
        ? all.filter(
            (n) => n.name.toLowerCase().includes(q) || n.category.toLowerCase().includes(q),
          )
        : all,
    );
  }, [notesQuery.data, search]);

  return (
    <div className="mx-auto w-full max-w-[1360px] flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-7">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Fragrance Notes</h1>
          <Badge variant="neutral">{notesQuery.data?.length ?? 0} total</Badge>
        </div>
        <p className="text-walnut mt-1 text-sm">
          Manage the note library used in product pyramids. Notes linked to products cannot be
          deleted.
        </p>
      </div>

      <div className="border-strong bg-paper shadow-sheet flex flex-wrap items-end justify-between gap-3 rounded-lg border p-4">
        {!isReadOnly ? (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newName.trim().length >= 2) createMutation.mutate();
            }}
          >
            <Input
              aria-label="New note name"
              placeholder="New note (e.g. Bergamot)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-56"
            />
            <Select
              aria-label="New note category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-40"
            >
              {NoteCategoryEnum.options.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={createMutation.isPending || newName.trim().length < 2}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Note</span>
            </Button>
            {createError ? (
              <p role="alert" className="text-status-danger-ink w-full text-xs font-medium">
                {createError}
              </p>
            ) : null}
          </form>
        ) : (
          <span className="text-walnut text-xs">View-only access</span>
        )}
        <div className="relative w-full sm:w-72">
          <Search className="text-muted pointer-events-none absolute top-2.5 left-2.5 h-4 w-4" />
          <Input
            type="search"
            aria-label="Search notes"
            placeholder="Search notes or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {notesQuery.isLoading ? (
        <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading notes">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-linen h-24 animate-pulse rounded-md" />
          ))}
        </div>
      ) : notesQuery.isError ? (
        <div className="flex flex-col items-center gap-3 p-10 text-center">
          <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
          <p className="text-espresso text-sm font-semibold">Unable to load notes</p>
          <Button variant="outline" size="sm" onClick={() => void notesQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </div>
      ) : groups.length === 0 ? (
        <p className="text-walnut p-10 text-center text-sm">No fragrance notes found.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map((g) => (
            <NoteCategoryGroup
              key={g.category}
              category={g.category}
              notes={g.notes}
              isReadOnly={isReadOnly}
              onChanged={refresh}
            />
          ))}
        </div>
      )}
    </div>
  );
}
