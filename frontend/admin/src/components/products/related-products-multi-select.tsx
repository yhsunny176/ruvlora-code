'use client';

import * as React from 'react';
import { ChevronDown, Search } from 'lucide-react';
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

export function getMultiSelectTriggerLabel(
  options: readonly ProductOption[],
  selectedIds: readonly string[],
): string {
  if (selectedIds.length === 0) return 'Select Products';
  if (selectedIds.length === 1) {
    return options.find((option) => option.id === selectedIds[0])?.name ?? '1 product selected';
  }
  return `${selectedIds.length} products selected`;
}

export interface RelatedProductsMultiSelectProps {
  id?: string | undefined;
  options: readonly ProductOption[];
  selectedIds: readonly string[];
  onChange: (nextIds: string[]) => void;
  disabled?: boolean | undefined;
}

/** Dropdown with a search box and a checkbox per product, so several can be picked at once. */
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
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const panelId = React.useId();

  const visibleOptions = filterProductOptions(options, query);
  const triggerLabel = getMultiSelectTriggerLabel(options, selectedIds);

  React.useEffect(() => {
    if (!isOpen) return;
    searchRef.current?.focus();
    const handlePointerDown = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  const close = (): void => {
    setIsOpen(false);
    setQuery('');
    triggerRef.current?.focus();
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
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        className={cn(
          'border-strong bg-paper focus-visible:border-btn-blue focus-visible:ring-focus-ring disabled:bg-linen flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors duration-150 focus-visible:ring-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
          selectedIds.length > 0 ? 'text-espresso' : 'text-muted',
        )}
      >
        <span className="truncate">{triggerLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'text-walnut h-4 w-4 shrink-0 transition-transform duration-150',
            isOpen && 'rotate-180',
          )}
        />
      </button>

      {isOpen ? (
        <div
          id={panelId}
          className="border-ledger bg-paper shadow-popover absolute inset-x-0 top-full z-30 mt-1 rounded-md border"
        >
          <div className="border-ledger relative border-b p-2">
            <Search
              aria-hidden="true"
              className="text-muted pointer-events-none absolute top-1/2 left-4.5 h-3.5 w-3.5 -translate-y-1/2"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products or brands"
              aria-label="Search products"
              className="border-strong focus-visible:border-btn-blue text-espresso h-8 w-full rounded-sm border bg-transparent pr-2 pl-7 text-sm focus-visible:outline-none"
            />
          </div>

          <fieldset className="max-h-64 overflow-y-auto py-1">
            <legend className="sr-only">Products</legend>
            {visibleOptions.length === 0 ? (
              <p className="text-muted px-3 py-4 text-center text-xs">
                {options.length === 0 ? 'No other products available' : 'No products match'}
              </p>
            ) : (
              visibleOptions.map((option) => (
                <label
                  key={option.id}
                  className="hover:bg-linen/60 text-espresso flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm"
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
            <span className="text-muted">{selectedIds.length} selected</span>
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
