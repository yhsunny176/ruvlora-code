'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export const MAX_PRODUCT_TAGS = 10;
const MAX_TAG_LENGTH = 50;

export interface MergeTagsResult {
  tags: string[];
  skippedForLimit: number;
}

/** Splits comma-separated text into clean, de-duplicated tags capped at `limit`. */
export function mergeCommaSeparatedTags(
  existing: string[],
  raw: string,
  limit: number = MAX_PRODUCT_TAGS,
): MergeTagsResult {
  const next = [...existing];
  const seen = new Set(next.map((t) => t.toLowerCase()));
  let skippedForLimit = 0;

  for (const piece of raw.split(/[,\n;]+/)) {
    const cleaned = piece.trim().slice(0, MAX_TAG_LENGTH);
    if (!cleaned || seen.has(cleaned.toLowerCase())) continue;
    if (next.length >= limit) {
      skippedForLimit += 1;
      continue;
    }
    seen.add(cleaned.toLowerCase());
    next.push(cleaned);
  }

  return { tags: next, skippedForLimit };
}

export interface TagChipInputProps {
  id?: string | undefined;
  tags: string[];
  onChange: (nextTags: string[]) => void;
  disabled?: boolean | undefined;
  hasError?: boolean | undefined;
  maxTags?: number | undefined;
  /** Singular noun used in helper text, e.g. 'tag' or 'note'. */
  itemLabel?: string | undefined;
  placeholder?: string | undefined;
}

export function TagChipInput({
  id,
  tags,
  onChange,
  disabled = false,
  hasError = false,
  maxTags = MAX_PRODUCT_TAGS,
  itemLabel = 'tag',
  placeholder,
}: TagChipInputProps): React.JSX.Element {
  const [draft, setDraft] = React.useState('');
  const [limitNotice, setLimitNotice] = React.useState<string | null>(null);

  const isFull = tags.length >= maxTags;

  const addFromText = (raw: string): void => {
    if (disabled) return;
    const result = mergeCommaSeparatedTags(tags, raw, maxTags);
    if (result.tags.length !== tags.length) {
      onChange(result.tags);
    }
    setDraft('');
    setLimitNotice(
      result.skippedForLimit > 0
        ? `Limit reached (${maxTags}). ${result.skippedForLimit} extra ${itemLabel}${result.skippedForLimit > 1 ? 's were' : ' was'} ignored.`
        : null,
    );
  };

  const removeTag = (target: string): void => {
    if (disabled) return;
    setLimitNotice(null);
    onChange(tags.filter((t) => t !== target));
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const value = event.target.value;
    if (/[,\n;]/.test(value)) {
      addFromText(value);
      return;
    }
    setDraft(value);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addFromText(draft);
    } else if (event.key === 'Backspace' && !draft && tags.length > 0) {
      setLimitNotice(null);
      onChange(tags.slice(0, -1));
    }
  };

  return (
    <div className="space-y-1.5">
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
                aria-label={`Remove ${itemLabel} ${tag}`}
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
            disabled={isFull}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              if (draft.trim()) addFromText(draft);
            }}
            placeholder={
              isFull
                ? 'Limit reached'
                : tags.length === 0
                  ? (placeholder ?? 'Paste or type: Winter, Oud, Evening')
                  : `Add ${itemLabel}...`
            }
            className="h-7 min-w-36 flex-1 border-0 bg-transparent px-1 py-0 text-sm shadow-none focus-visible:ring-0"
          />
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={limitNotice ? 'text-status-warning-ink' : 'text-walnut'}>
          {limitNotice ?? `Separate ${itemLabel}s with commas — paste many at once.`}
        </span>
        <span className="text-muted font-mono">
          {tags.length}/{maxTags}
        </span>
      </div>
    </div>
  );
}
