'use client';

import * as React from 'react';
import { MAX_NOTES_PER_TIER, type NoteTier } from '@ruvlora/shared';
import { Label } from '@/components/ui/label';
import { TagChipInput } from '@/components/products/tag-chip-input';

export interface SelectedNoteItem {
  name: string;
  noteType: NoteTier;
}

const TIERS: ReadonlyArray<{ tier: NoteTier; label: string; placeholder: string }> = [
  { tier: 'top', label: 'Top Notes', placeholder: 'Bergamot, Pink Pepper, Lemon' },
  { tier: 'heart', label: 'Heart Notes', placeholder: 'Rose, Jasmine, Saffron' },
  { tier: 'base', label: 'Base Notes', placeholder: 'Oud, Amber, Musk' },
];

export function notesForTier(notes: SelectedNoteItem[], tier: NoteTier): string[] {
  return notes.filter((n) => n.noteType === tier).map((n) => n.name);
}

export function replaceTierNotes(
  notes: SelectedNoteItem[],
  tier: NoteTier,
  names: string[],
): SelectedNoteItem[] {
  return [
    ...notes.filter((n) => n.noteType !== tier),
    ...names.map((name) => ({ name, noteType: tier })),
  ];
}

export interface NoteTierInputsProps {
  notes: SelectedNoteItem[];
  onChange: (next: SelectedNoteItem[]) => void;
  disabled?: boolean | undefined;
}

export function NoteTierInputs({
  notes,
  onChange,
  disabled = false,
}: NoteTierInputsProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      {TIERS.map(({ tier, label, placeholder }) => (
        <div key={tier} className="space-y-1">
          <Label htmlFor={`notes-${tier}`}>{label}</Label>
          <TagChipInput
            id={`notes-${tier}`}
            tags={notesForTier(notes, tier)}
            maxTags={MAX_NOTES_PER_TIER}
            itemLabel="note"
            placeholder={placeholder}
            disabled={disabled}
            onChange={(names) => onChange(replaceTierNotes(notes, tier, names))}
          />
        </div>
      ))}
    </div>
  );
}
