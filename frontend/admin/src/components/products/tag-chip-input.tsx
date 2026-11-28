'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface TagChipInputProps {
  id?: string | undefined;
  tags: string[];
  onChange: (nextTags: string[]) => void;
  disabled?: boolean | undefined;
  hasError?: boolean | undefined;
}

export function TagChipInput({
  id,
  tags,
  onChange,
  disabled = false,
  hasError = false,
}: TagChipInputProps): React.JSX.Element {
  const [draft, setDraft] = React.useState('');

  const addTag = (raw: string): void => {
    if (disabled) return;
    const cleaned = raw.trim();
    if (!cleaned || cleaned.length > 50) return;
    if (tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...tags, cleaned]);
    setDraft('');
  };

  const removeTag = (target: string): void => {
    if (disabled) return;
    onChange(tags.filter((t) => t !== target));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addTag(draft);
    } else if (event.key === 'Backspace' && !draft && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  };

  return (
    <div
      className={cn(
        'bg-paper flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border px-2.5 py-1.5 transition-colors duration-150',
        hasError ? 'border-btn-red' : 'border-strong focus-within:border-btn-blue',
        disabled ? 'bg-linen opacity-70' : '',
      )}
    >
      {tags.map((tag) => (
        <span
          key={tag}
          className="bg-linen text-espresso inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium"
        >
          <span>{tag}</span>
          {!disabled ? (
            <button
              type="button"
              aria-label={`Remove tag ${tag}`}
              onClick={() => removeTag(tag)}
              className="text-walnut hover:text-espresso cursor-pointer"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
        </span>
      ))}
      {!disabled ? (
        <Input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addTag(draft);
          }}
          placeholder={tags.length === 0 ? 'Winter, Oud, Evening (press Enter)' : 'Add tag...'}
          className="h-7 min-w-36 flex-1 border-0 bg-transparent px-1 py-0 text-sm shadow-none focus-visible:ring-0"
        />
      ) : null}
    </div>
  );
}
