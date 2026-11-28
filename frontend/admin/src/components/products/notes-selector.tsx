'use client';

import * as React from 'react';
import { Plus, Search, X } from 'lucide-react';
import { NoteCategoryEnum, type NoteCategory, type NoteTier } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import {
  createFragranceNote,
  slugifyText,
  type AdminFragranceNoteRecord,
} from '@/lib/admin-products-client';
import { ApiError } from '@/lib/query-client';

export interface SelectedNoteItem {
  noteId: string;
  noteType: NoteTier;
}

export interface NotesSelectorProps {
  availableNotes: AdminFragranceNoteRecord[];
  selectedNotes: SelectedNoteItem[];
  onChange: (nextNotes: SelectedNoteItem[]) => void;
  onNoteCreated: (created: AdminFragranceNoteRecord) => void;
  disabled?: boolean | undefined;
}

const TIER_META: ReadonlyArray<{ tier: NoteTier; label: string; subtitle: string }> = [
  { tier: 'top', label: 'Top Notes', subtitle: 'First impression (0–15 min)' },
  { tier: 'heart', label: 'Heart Notes', subtitle: 'Core character (15m–4h)' },
  { tier: 'base', label: 'Base Notes', subtitle: 'Dry-down & longevity (4h+)' },
];

export function NotesSelector({
  availableNotes,
  selectedNotes,
  onChange,
  onNoteCreated,
  disabled = false,
}: NotesSelectorProps): React.JSX.Element {
  const [activeTier, setActiveTier] = React.useState<NoteTier>('top');
  const [search, setSearch] = React.useState('');
  const [showCreateForm, setShowCreateForm] = React.useState(false);
  const [newNoteName, setNewNoteName] = React.useState('');
  const [newNoteCategory, setNewNoteCategory] = React.useState<NoteCategory>('Woody');
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

  const noteLookup = React.useMemo(() => {
    const map = new Map<string, AdminFragranceNoteRecord>();
    for (const note of availableNotes) {
      map.set(note.id, note);
    }
    return map;
  }, [availableNotes]);

  const filteredNotes = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const assignedInTier = new Set(
      selectedNotes.filter((n) => n.noteType === activeTier).map((n) => n.noteId),
    );

    return availableNotes
      .filter((note) => !assignedInTier.has(note.id))
      .filter((note) =>
        q ? note.name.toLowerCase().includes(q) || note.category.toLowerCase().includes(q) : true,
      )
      .slice(0, 18);
  }, [availableNotes, selectedNotes, activeTier, search]);

  const addNoteToTier = (noteId: string, tier: NoteTier): void => {
    if (disabled) return;
    if (selectedNotes.some((item) => item.noteId === noteId && item.noteType === tier)) {
      return;
    }
    onChange([...selectedNotes, { noteId, noteType: tier }]);
  };

  const removeNoteFromTier = (noteId: string, tier: NoteTier): void => {
    if (disabled) return;
    onChange(selectedNotes.filter((item) => !(item.noteId === noteId && item.noteType === tier)));
  };

  const handleCreateNote = async (): Promise<void> => {
    setCreateError(null);
    const trimmed = newNoteName.trim();
    if (trimmed.length < 2) {
      setCreateError('Note name must be at least 2 characters.');
      return;
    }
    const slug = slugifyText(trimmed);
    if (slug.length < 2) {
      setCreateError('Enter letters or numbers for a valid note slug.');
      return;
    }

    setIsCreating(true);
    try {
      const created = await createFragranceNote({
        name: trimmed,
        slug,
        category: newNoteCategory,
      });
      onNoteCreated(created);
      onChange([...selectedNotes, { noteId: created.id, noteType: activeTier }]);
      setNewNoteName('');
      setShowCreateForm(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setCreateError(err.message);
      } else {
        setCreateError('Failed to create note.');
      }
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="border-strong bg-paper space-y-4 rounded-md border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-espresso text-sm font-semibold">Olfactory Notes Pyramid</h3>
          <p className="text-muted text-xs">
            Assign Top, Heart, and Base accords shown on the storefront product page.
          </p>
        </div>

        {!disabled ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Note</span>
          </Button>
        ) : null}
      </div>

      {/* Inline Create Fragrance Note */}
      {showCreateForm && !disabled ? (
        <div className="border-ledger bg-linen space-y-2.5 rounded-md border p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_160px_auto]">
            <Input
              aria-label="New fragrance note name"
              placeholder="e.g. Madagascar Bourbon Vanilla"
              value={newNoteName}
              onChange={(e) => setNewNoteName(e.target.value)}
            />
            <Select
              aria-label="New fragrance note category"
              value={newNoteCategory}
              onChange={(e) => setNewNoteCategory(e.target.value as NoteCategory)}
            >
              {NoteCategoryEnum.options.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={isCreating}
              onClick={() => void handleCreateNote()}
            >
              {isCreating ? 'Adding...' : 'Add & Assign'}
            </Button>
          </div>
          {createError ? (
            <p className="text-status-danger-ink text-xs font-medium">{createError}</p>
          ) : null}
        </div>
      ) : null}

      {/* Tier Selector & Search Picker */}
      {!disabled ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-linen inline-flex rounded-md p-0.5">
              {TIER_META.map((meta) => (
                <button
                  key={meta.tier}
                  type="button"
                  onClick={() => setActiveTier(meta.tier)}
                  className={cn(
                    'cursor-pointer rounded-sm px-2.5 py-1 text-xs font-medium transition-colors duration-150',
                    activeTier === meta.tier
                      ? 'bg-elevated text-espresso shadow-sheet'
                      : 'text-walnut hover:text-espresso',
                  )}
                >
                  + {meta.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-48 flex-1">
              <Search className="text-muted pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5" />
              <Input
                type="search"
                aria-label="Search fragrance notes"
                placeholder={`Search notes to add to ${activeTier}...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          {filteredNotes.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {filteredNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => addNoteToTier(note.id, activeTier)}
                  className="border-ledger bg-canvas text-walnut hover:border-amber hover:bg-amber-wash hover:text-espresso inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-1 text-xs transition-colors duration-150"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>{note.name}</span>
                  <span className="text-muted text-[10px]">({note.category})</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-muted text-xs">
              {availableNotes.length === 0
                ? 'No fragrance notes in catalog yet. Click "New Note" above to add your first note.'
                : 'No matching unassigned notes for this tier.'}
            </p>
          )}
        </div>
      ) : null}

      {/* 3-Tier Pyramid Summary */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {TIER_META.map((meta) => {
          const tierNotes = selectedNotes.filter((n) => n.noteType === meta.tier);
          return (
            <div
              key={meta.tier}
              className="border-ledger bg-canvas flex flex-col gap-2 rounded-md border p-3"
            >
              <div>
                <div className="text-espresso text-xs font-semibold">{meta.label}</div>
                <div className="text-muted text-[11px]">{meta.subtitle}</div>
              </div>

              {tierNotes.length === 0 ? (
                <p className="text-muted text-xs italic">None assigned</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {tierNotes.map((item) => {
                    const note = noteLookup.get(item.noteId);
                    return (
                      <span
                        key={`${item.noteType}-${item.noteId}`}
                        className="border-amber-deep/30 bg-amber-wash text-espresso inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium"
                      >
                        <span>{note?.name ?? item.noteId.slice(0, 8)}</span>
                        {!disabled ? (
                          <button
                            type="button"
                            aria-label={`Remove ${note?.name ?? 'note'} from ${meta.label}`}
                            onClick={() => removeNoteFromTier(item.noteId, item.noteType)}
                            className="text-walnut hover:text-espresso cursor-pointer"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        ) : null}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
