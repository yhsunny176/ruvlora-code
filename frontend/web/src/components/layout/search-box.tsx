'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { CatalogListItem } from '@/lib/catalog-mappers';
import {
  SUGGESTION_DEBOUNCE_MS,
  createSuggestionSearch,
  normalizeSuggestionTerm,
  splitHighlight,
} from '@/lib/search-suggestions';

/** One cache for every search box on the page (desktop + mobile). */
const searchSuggestions = createSuggestionSearch();

export interface SuggestionState {
  readonly status: 'loading' | 'ready' | 'error';
  readonly term: string;
  readonly items: readonly CatalogListItem[];
  readonly total: number;
}

/** Arrow keys move through the options and wrap; -1 means no option is active. */
export function nextActiveIndex(current: number, key: string, count: number): number {
  if (count === 0) return -1;
  if (key === 'ArrowDown') return current >= count - 1 ? 0 : current + 1;
  if (key === 'ArrowUp') return current <= 0 ? count - 1 : current - 1;
  return current;
}

const productHref = (item: CatalogListItem) => `/product/${item.slug}`;
const shopHref = (term: string) => `/shop?q=${encodeURIComponent(term)}`;
const optionId = (listboxId: string, index: number) => `${listboxId}-option-${index}`;

function SearchIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="10.5" cy="10.5" r="7" />
      <path d="M15.8 15.8L21 21" />
    </svg>
  );
}

function Highlighted({ text, term }: { text: string; term: string }): React.JSX.Element {
  return (
    <>
      {splitHighlight(text, term).map((part, index) =>
        part.match ? (
          <mark key={index} className="text-brand bg-transparent font-semibold">
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={index}>{part.text}</React.Fragment>
        ),
      )}
    </>
  );
}

export interface SuggestionPanelProps {
  readonly listboxId: string;
  readonly state: SuggestionState;
  readonly activeIndex: number;
  readonly onPick: () => void;
  readonly onActiveChange?: (index: number) => void;
  readonly className?: string | undefined;
}

/** Dropdown body: product options, or a loading / no-match / error message. */
export function SuggestionPanel({
  listboxId,
  state,
  activeIndex,
  onPick,
  onActiveChange,
  className,
}: SuggestionPanelProps): React.JSX.Element {
  const { status, term, items, total } = state;
  const message =
    status === 'error'
      ? 'Search is unavailable right now. Press Enter to search the shop.'
      : status === 'ready' && items.length === 0
        ? `No perfumes match “${term}”.`
        : null;

  return (
    <div
      data-lenis-prevent="true"
      aria-busy={status === 'loading'}
      className={cn(
        'border-hairline bg-surface-elevated absolute top-[calc(100%+8px)] z-50 overflow-hidden rounded-[6px] border text-left shadow-[0_14px_34px_-18px_rgba(38,21,14,0.22)]',
        className,
      )}
    >
      {items.length > 0 ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Matching perfumes"
          className={cn(
            'max-h-[min(420px,60dvh)] overflow-y-auto p-1.5',
            status === 'loading' && 'opacity-60',
          )}
        >
          {items.map((item, index) => (
            <li key={item.id} role="presentation">
              <Link
                id={optionId(listboxId, index)}
                role="option"
                aria-selected={index === activeIndex}
                tabIndex={-1}
                href={productHref(item)}
                onClick={onPick}
                onMouseEnter={() => onActiveChange?.(index)}
                className={cn(
                  'flex min-h-[64px] items-center gap-3 rounded-[4px] px-2 py-2 transition-colors duration-150',
                  index === activeIndex && 'bg-surface-subtle',
                )}
              >
                <img
                  src={item.imageSrc}
                  alt=""
                  width={44}
                  height={52}
                  loading="lazy"
                  className="bg-surface-subtle h-[52px] w-[44px] shrink-0 rounded-[2px] object-contain"
                />
                <span className="min-w-0 flex-1">
                  <span className="text-secondary block truncate text-[12px] leading-[1.4]">
                    {item.brand}
                  </span>
                  <span className="text-primary block truncate text-[14px] leading-[1.4]">
                    <Highlighted text={item.name} term={term} />
                  </span>
                </span>
                <span className="shrink-0 text-right text-[13px] leading-[1.4] tabular-nums">
                  <span className="text-primary block font-medium">
                    ৳ {item.priceBdt.toLocaleString('en-US')}
                  </span>
                  {item.inStock ? (
                    item.compareAtPriceBdt ? (
                      <s className="text-muted block text-[12px]">
                        ৳ {item.compareAtPriceBdt.toLocaleString('en-US')}
                      </s>
                    ) : null
                  ) : (
                    <span className="text-muted block text-[12px]">Sold out</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : status === 'loading' ? (
        <div className="space-y-1 p-1.5" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-3 px-2 py-2">
              <div className="bg-surface-subtle h-[52px] w-[44px] rounded-[2px] motion-safe:animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="bg-surface-subtle h-2.5 w-1/3 rounded-[2px] motion-safe:animate-pulse" />
                <div className="bg-surface-subtle h-3 w-2/3 rounded-[2px] motion-safe:animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {message ? (
        <p className="text-secondary px-4 py-4 text-[14px] leading-[1.5]">{message}</p>
      ) : null}

      {status !== 'error' ? (
        <Link
          href={items.length > 0 ? shopHref(term) : '/shop'}
          onClick={onPick}
          className="border-hairline text-primary hover:bg-surface-subtle flex items-center justify-between border-t px-4 py-3 text-[13px] font-medium transition-colors duration-150"
        >
          <span>{items.length > 0 ? `See all ${total} results` : 'Browse all perfumes'}</span>
          <span aria-hidden="true">&rarr;</span>
        </Link>
      ) : null}
    </div>
  );
}

export interface SearchBoxProps {
  /** Unique per box; prefixes the listbox and option ids. */
  readonly id: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  readonly placeholder: string;
  /** Accessible name of the search landmark. */
  readonly formLabel: string;
  readonly className?: string;
  readonly panelClassName?: string;
}

/** Header search field with live product suggestions (WAI-ARIA combobox). */
export function SearchBox({
  id,
  value,
  onValueChange,
  onSubmit,
  placeholder,
  formLabel,
  className,
  panelClassName,
}: SearchBoxProps): React.JSX.Element {
  const rootRef = React.useRef<HTMLFormElement>(null);
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [state, setState] = React.useState<SuggestionState | null>(null);
  const listboxId = `${id}-listbox`;
  const term = normalizeSuggestionTerm(value);

  React.useEffect(() => {
    // Only the open box fetches; the hidden desktop/mobile twin shares the same text.
    if (!term || !open) return;
    const controller = new AbortController();
    // Keep the previous results on screen (dimmed) while the new term loads.
    setState((previous) => ({
      status: 'loading',
      term,
      items: previous?.items ?? [],
      total: previous?.total ?? 0,
    }));
    setActiveIndex(-1);
    const timer = window.setTimeout(async () => {
      const result = await searchSuggestions(term, controller.signal);
      if (controller.signal.aborted) return;
      setState(
        result.ok
          ? { status: 'ready', term, items: result.data.items, total: result.data.total }
          : { status: 'error', term, items: [], total: 0 },
      );
    }, SUGGESTION_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term, open]);

  React.useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, [open]);

  const visible = open && term !== null && state !== null;
  const items = visible ? state.items : [];

  const close = () => {
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (visible) event.preventDefault();
      close();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!visible) {
        setOpen(true);
        return;
      }
      event.preventDefault();
      setActiveIndex((current) => nextActiveIndex(current, event.key, items.length));
      return;
    }
    if (event.key === 'Enter' && activeIndex >= 0 && activeIndex < items.length) {
      event.preventDefault();
      // The option is a next/link, so clicking it does the client-side navigation (and closes).
      document.getElementById(optionId(listboxId, activeIndex))?.click();
    }
  };

  return (
    <form
      ref={rootRef}
      role="search"
      aria-label={formLabel}
      onSubmit={(event) => {
        close();
        onSubmit(event);
      }}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) close();
      }}
      className={cn('relative flex h-[42px] items-center', className)}
    >
      <SearchIcon className="text-muted pointer-events-none absolute left-[18px] h-5 w-5" />
      <input
        type="search"
        name="q"
        role="combobox"
        aria-expanded={visible}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          visible && activeIndex >= 0 ? optionId(listboxId, activeIndex) : undefined
        }
        autoComplete="off"
        value={value}
        onChange={(event) => {
          onValueChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label="Search fragrances"
        className="border-input-border bg-surface text-primary placeholder:text-placeholder focus:border-focus focus:bg-surface-elevated h-full w-full rounded-[4px] border pr-3.5 pl-[46px] text-[15px] font-normal transition-colors duration-150 focus:outline-none"
      />
      {visible ? (
        <SuggestionPanel
          listboxId={listboxId}
          state={state}
          activeIndex={activeIndex}
          onPick={close}
          onActiveChange={setActiveIndex}
          className={panelClassName}
        />
      ) : null}
      <span className="sr-only" aria-live="polite">
        {visible && state.status === 'ready'
          ? state.items.length > 0
            ? `${state.items.length} of ${state.total} perfumes shown. Use the arrow keys to choose.`
            : 'No perfumes found.'
          : ''}
      </span>
    </form>
  );
}
