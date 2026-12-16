'use client';

import * as React from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface CheckoutSelectProps {
  id: string;
  label: string;
  value: string;
  options: readonly string[];
  placeholder: string;
  searchPlaceholder?: string | undefined;
  disabled?: boolean | undefined;
  error?: string | undefined;
  onChange: (value: string) => void;
  triggerRef?: React.RefObject<HTMLButtonElement | null> | undefined;
}

/**
 * Custom searchable dropdown styled in Ruvlora's porcelain, espresso, and hairline tokens
 * so district and thana/upazila selection never falls back to browser-native popups.
 */
export function CheckoutSelect({
  id,
  label,
  value,
  options,
  placeholder,
  searchPlaceholder = 'Search...',
  disabled = false,
  error,
  onChange,
  triggerRef,
}: CheckoutSelectProps): React.JSX.Element {
  const [isOpen, setIsOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [highlightedIndex, setHighlightedIndex] = React.useState(0);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const listboxRef = React.useRef<HTMLUListElement | null>(null);

  const filteredOptions = React.useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return options;
    }
    return options.filter((opt) => opt.toLowerCase().includes(trimmed));
  }, [options, query]);

  React.useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const selectedIdx = options.indexOf(value);
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);

    const frame = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen, options, value]);

  React.useEffect(() => {
    setHighlightedIndex(0);
  }, [query]);

  React.useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef?.current?.focus({ preventScroll: true });
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, triggerRef]);

  React.useEffect(() => {
    if (!isOpen || !listboxRef.current) {
      return;
    }
    const activeEl = listboxRef.current.children[highlightedIndex] as HTMLElement | undefined;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIndex, isOpen]);

  const selectOption = (option: string): void => {
    onChange(option);
    setIsOpen(false);
    triggerRef?.current?.focus({ preventScroll: true });
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
    if (!isOpen || filteredOptions.length === 0) {
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredOptions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target) {
        selectOption(target);
      }
    }
  };

  const listboxId = `${id}-listbox`;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-invalid={Boolean(error)}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setIsOpen(true);
          }
        }}
        className={`bg-surface-elevated ease-editorial flex h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] border px-3.5 text-left font-sans text-[14px] transition-colors duration-150 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          error
            ? 'border-badge-discount focus-visible:border-badge-discount'
            : isOpen
              ? 'border-focus'
              : 'border-input-border hover:border-brand focus-visible:border-focus'
        }`}
      >
        <span className={`truncate ${value ? 'text-brand' : 'text-placeholder'}`}>
          {value || placeholder}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`text-secondary h-4 w-4 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen ? (
        <div
          data-checkout-dropdown={id}
          onKeyDown={handleMenuKeyDown}
          className="bg-surface-elevated border-hairline absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-[6px] border shadow-[0_12px_32px_rgba(38,21,14,0.12)]"
        >
          <div className="border-hairline bg-surface-subtle flex items-center gap-2 border-b px-3 py-2">
            <Search aria-hidden="true" className="text-secondary h-3.5 w-3.5 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              placeholder={searchPlaceholder}
              aria-label={`Filter ${label}`}
              role="combobox"
              aria-expanded="true"
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                filteredOptions[highlightedIndex] ? `${listboxId}-${highlightedIndex}` : undefined
              }
              onChange={(e) => setQuery(e.target.value)}
              className="text-brand placeholder:text-placeholder w-full bg-transparent font-sans text-[13px] focus:outline-none"
            />
          </div>

          <ul
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label={label}
            data-lenis-prevent=""
            // Shorter on short screens so the list stays on-screen inside the address dialog.
            className="max-h-[min(240px,30dvh)] overflow-y-auto py-1"
          >
            {filteredOptions.length === 0 ? (
              <li className="text-secondary px-3.5 py-2.5 font-sans text-[13px]">
                No matching locations found
              </li>
            ) : (
              filteredOptions.map((option, index) => {
                const isSelected = option === value;
                const isHighlighted = index === highlightedIndex;
                return (
                  <li
                    key={option}
                    id={`${listboxId}-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectOption(option)}
                    className={`flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2 font-sans text-[13.5px] transition-colors duration-100 ${
                      isSelected
                        ? 'bg-surface-warm text-brand font-medium'
                        : isHighlighted
                          ? 'bg-surface-subtle text-brand'
                          : 'text-primary hover:bg-surface-subtle'
                    }`}
                  >
                    <span className="truncate">{option}</span>
                    {isSelected ? (
                      <Check aria-hidden="true" className="text-accent-gold h-3.5 w-3.5 shrink-0" />
                    ) : null}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
