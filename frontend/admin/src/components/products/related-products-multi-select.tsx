'use client';

import * as React from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ProductOption {
  id: string;
  name: string;
  brandName: string | null;
}

export function toggleSelectedId(selected: readonly string[], id: string): string[] {
  return selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
}

export function filterProductOptions(
  options: readonly ProductOption[],
  query: string,
): ProductOption[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...options];
  return options.filter(
    (option) =>
      option.name.toLowerCase().includes(needle) ||
      (option.brandName ?? '').toLowerCase().includes(needle),
  );
}

export interface RelatedProductsMultiSelectProps {
  id?: string | undefined;
  options: readonly ProductOption[];
  selectedIds: readonly string[];
  onChange: (nextIds: string[]) => void;
  disabled?: boolean | undefined;
}

/**
 * Type-to-search dropdown: typing in the box filters the list, and each product has a
 * checkbox so several can be picked at once.
 */
export function RelatedProductsMultiSelect({
  id,
  options,
  selectedIds,
  onChange,
  disabled = false,
}: RelatedProductsMultiSelectProps): React.JSX.Element {
  const [isOpen, setIsOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const rootRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLFieldSetElement>(null);
  const panelId = React.useId();

  const visibleOptions = filterProductOptions(options, query);

  React.useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  const close = (): void => {
    setIsOpen(false);
    setQuery('');
    inputRef.current?.focus();
  };

  const focusFirstOption = (): void => {
    listRef.current?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus();
  };

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) {
          event.preventDefault();
          close();
        }
      }}
    >
      <div
        className={cn(
          'border-strong bg-paper focus-within:border-btn-blue focus-within:ring-focus-ring flex h-10 w-full items-center gap-2 rounded-md border px-3 text-sm transition-colors duration-150 focus-within:ring-1',
          disabled && 'bg-linen cursor-not-allowed opacity-60',
        )}
      >
        <Search aria-hidden="true" className="text-muted h-4 w-4 shrink-0" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          disabled={disabled}
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          value={query}
          placeholder="Type to search products or brands"
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
          onClick={() => setIsOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setIsOpen(true);
              requestAnimationFrame(focusFirstOption);
            }
          }}
          className="text-espresso placeholder:text-muted h-full min-w-0 flex-1 bg-transparent focus-visible:outline-none!"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="text-walnut hover:text-espresso inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        ) : null}
        {selectedIds.length > 0 ? (
          <span className="bg-linen text-espresso shrink-0 rounded-sm px-2 py-0.5 text-xs font-medium">
            {selectedIds.length} selected
          </span>
        ) : null}
        <button
          type="button"
          tabIndex={-1}
          aria-label={isOpen ? 'Close product list' : 'Open product list'}
          disabled={disabled}
          onClick={() => {
            if (isOpen) {
              close();
              return;
            }
            setIsOpen(true);
            inputRef.current?.focus();
          }}
          className="text-walnut inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center disabled:cursor-not-allowed"
        >
          <ChevronDown
            aria-hidden="true"
            className={cn('h-4 w-4 transition-transform duration-150', isOpen && 'rotate-180')}
          />
        </button>
      </div>

      {isOpen ? (
        <div
          id={panelId}
          className="border-ledger bg-paper shadow-popover absolute inset-x-0 top-full z-30 mt-1 rounded-md border"
        >
          <fieldset ref={listRef} className="max-h-64 overflow-y-auto py-1">
            <legend className="sr-only">Products</legend>
            {visibleOptions.length === 0 ? (
              <p className="text-muted px-3 py-4 text-center text-xs">
                {options.length === 0
                  ? 'No other products available'
                  : `No products match “${query.trim()}”`}
              </p>
            ) : (
              visibleOptions.map((option) => (
                <label
                  key={option.id}
                  className="hover:bg-linen/60 focus-within:bg-linen/60 text-espresso flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(option.id)}
                    onChange={() => onChange(toggleSelectedId(selectedIds, option.id))}
                    className="border-strong accent-btn-blue h-4 w-4 shrink-0 rounded-xs border"
                  />
                  <span className="min-w-0 flex-1 truncate">{option.name}</span>
                  {option.brandName ? (
                    <span className="text-muted shrink-0 text-xs">{option.brandName}</span>
                  ) : null}
                </label>
              ))
            )}
          </fieldset>

          <div className="border-ledger flex items-center justify-between border-t px-3 py-2 text-xs">
            <span className="text-muted">
              {query.trim()
                ? `${visibleOptions.length} of ${options.length} products`
                : `${selectedIds.length} selected`}
            </span>
            <div className="flex items-center gap-3">
              {selectedIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-walnut hover:text-espresso cursor-pointer"
                >
                  Clear
                </button>
              ) : null}
              <button
                type="button"
                onClick={close}
                className="text-btn-blue hover:text-btn-blue-hover cursor-pointer font-medium"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
