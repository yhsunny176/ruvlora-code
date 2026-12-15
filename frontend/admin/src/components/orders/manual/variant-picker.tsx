'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Package, Search } from 'lucide-react';
import type { AdminVariantSearchItem } from '@ruvlora/shared';
import { manualOrderKeys, searchOrderVariants } from '@/lib/admin-orders-client';
import { cn, formatBdt } from '@/lib/utils';

export interface VariantPickerProps {
  /** Variant ids already in the order (shown as added, not selectable). */
  addedIds: ReadonlySet<string>;
  onAdd: (variant: AdminVariantSearchItem) => void;
  invalid?: boolean | undefined;
  describedBy?: string | undefined;
  /** Units per variant already taken by other lines; "in stock" shows what is left. */
  reserved?: ReadonlyMap<string, number> | undefined;
  autoFocus?: boolean | undefined;
  /** Esc with the list closed (e.g. close the gift picker). */
  onEscape?: (() => void) | undefined;
  label?: string | undefined;
  placeholder?: string | undefined;
  listLabel?: string | undefined;
}

/** Type-to-search product picker for manual orders (combobox + listbox). */
export function VariantPicker({
  addedIds,
  onAdd,
  invalid,
  describedBy,
  reserved,
  autoFocus,
  onEscape,
  label = 'Search products by name, brand or SKU',
  placeholder = 'Search product, brand or SKU (2+ letters)',
  listLabel = 'Matching products',
}: VariantPickerProps): React.JSX.Element {
  const listId = React.useId();
  const [text, setText] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);

  React.useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const results = useQuery({
    queryKey: manualOrderKeys.variants(query),
    queryFn: () => searchOrderVariants(query),
    enabled: query.length >= 2,
    staleTime: 15_000,
  });
  const items = query.length >= 2 ? (results.data ?? []) : [];
  const stockLeft = (item: AdminVariantSearchItem): number =>
    item.stock - (reserved?.get(item.variantId) ?? 0);
  const selectable = (item: AdminVariantSearchItem): boolean =>
    stockLeft(item) > 0 && !addedIds.has(item.variantId);

  React.useEffect(() => setActive(0), [query]);
  const showList = open && query.length >= 2;

  const add = (item: AdminVariantSearchItem): void => {
    if (!selectable(item)) return;
    onAdd(item);
    setText('');
    setQuery('');
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(items.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      const item = items[active];
      if (open && item) {
        event.preventDefault();
        add(item);
      }
    } else if (event.key === 'Escape') {
      if (showList) setOpen(false);
      else onEscape?.();
    }
  };

  return (
    <div className="relative">
      <Search
        className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <input
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && items[active] ? `${listId}-${active}` : undefined}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        placeholder={placeholder}
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        className={cn(
          'border-strong bg-paper text-espresso placeholder:text-muted focus-visible:ring-focus-ring h-11 w-full rounded-md border pr-9 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none',
          invalid && 'border-status-danger-ink',
        )}
      />
      {results.isFetching ? (
        <Loader2
          className="text-muted absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin"
          aria-label="Searching"
        />
      ) : null}

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={listLabel}
          className="border-strong bg-paper absolute z-30 mt-1 max-h-80 w-full overflow-y-auto rounded-md border p-1 shadow-lg"
        >
          {results.isError ? (
            <li className="text-status-danger-ink px-3 py-2 text-sm">
              Search failed. Check the connection and try again.
            </li>
          ) : items.length === 0 && !results.isFetching ? (
            <li className="text-walnut px-3 py-2 text-sm">No products match “{query}”.</li>
          ) : (
            items.map((item, i) => {
              const added = addedIds.has(item.variantId);
              const left = stockLeft(item);
              const soldOut = left <= 0;
              return (
                <li
                  key={item.variantId}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  aria-disabled={!selectable(item) || undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => add(item)}
                  className={cn(
                    'flex items-center gap-3 rounded-sm px-2 py-2',
                    selectable(item) ? 'cursor-pointer' : 'cursor-not-allowed opacity-55',
                    i === active && 'bg-linen',
                  )}
                >
                  <span className="bg-linen border-ledger flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border">
                    {item.image ? (
                      <img src={item.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Package className="text-muted h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-espresso block truncate text-sm font-medium">
                      {item.productName}
                    </span>
                    <span className="text-walnut block truncate text-xs">
                      {item.variantLabel} · {item.sku}
                      {item.brandName ? ` · ${item.brandName}` : ''}
                      {item.productPublished ? '' : ' · Unpublished'}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs tabular-nums">
                    <span className="text-espresso block text-sm font-medium">
                      {formatBdt(item.unitPrice)}
                    </span>
                    <span
                      className={cn(
                        soldOut ? 'text-status-danger-ink' : 'text-walnut',
                        added && 'text-status-info-ink',
                      )}
                    >
                      {added ? 'Added' : soldOut ? 'Out of stock' : `${left} in stock`}
                    </span>
                  </span>
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
