'use client';

import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Input, type InputProps } from '@/components/ui/input';
import { filterAreas } from '@/lib/area-filter';
import { cn } from '@/lib/utils';

export interface AreaComboboxFieldProps extends Omit<
  InputProps,
  'value' | 'onChange' | 'role' | 'onKeyDown' | 'list'
> {
  value: string;
  onValueChange: (value: string) => void;
  /** Thanas/upazilas of the chosen district. Typing an area not in the list is allowed. */
  areas: readonly string[];
}

/**
 * Area / thana input with the panel's own dropdown (combobox + listbox) instead of the
 * browser's native datalist popup. Filters as you type; free text is still accepted.
 */
export function AreaComboboxField({
  value,
  onValueChange,
  areas,
  disabled,
  className,
  ...inputProps
}: AreaComboboxFieldProps): React.JSX.Element {
  const listId = React.useId();
  const listRef = React.useRef<HTMLUListElement>(null);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);

  const items = React.useMemo(() => filterAreas(areas, value), [areas, value]);
  const showList = open && !disabled && items.length > 0;
  const current = value.trim().toLowerCase();

  // Start on the picked area (or the first match) each time the list changes.
  React.useEffect(() => {
    const picked = items.findIndex((area) => area.toLowerCase() === current);
    setActive(picked >= 0 ? picked : 0);
  }, [items, current]);

  React.useEffect(() => {
    if (!showList) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active, showList]);

  const pick = (area: string): void => {
    onValueChange(area);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(i + 1, items.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      const area = items[active];
      if (showList && area) {
        event.preventDefault();
        pick(area);
      }
    } else if (event.key === 'Escape' && showList) {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <Input
        {...inputProps}
        disabled={disabled}
        role="combobox"
        autoComplete="off"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && items[active] ? `${listId}-${active}` : undefined}
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        className={cn('pr-9', className)}
      />
      <ChevronDown
        aria-hidden="true"
        className={cn(
          'text-muted pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 transition-transform duration-150 motion-reduce:transition-none',
          showList && 'rotate-180',
        )}
      />

      {showList ? (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          aria-label="Areas"
          className="border-strong bg-paper absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-md border p-1 shadow-lg"
        >
          {items.map((area, i) => {
            const selected = area.toLowerCase() === current;
            return (
              <li
                key={area}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={selected}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(area)}
                className={cn(
                  'text-espresso flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-sm px-3 py-2 text-sm',
                  i === active && 'bg-linen',
                )}
              >
                <span className="truncate">{area}</span>
                {selected ? (
                  <Check className="text-espresso h-4 w-4 shrink-0" aria-hidden="true" />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
