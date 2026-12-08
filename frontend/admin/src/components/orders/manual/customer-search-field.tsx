'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { History, Loader2 } from 'lucide-react';
import type { AdminCustomerSuggestion } from '@ruvlora/shared';
import { Input, type InputProps } from '@/components/ui/input';
import { manualOrderKeys, searchOrderCustomers } from '@/lib/admin-orders-client';
import { customerSearchText } from '@/lib/manual-order';
import { cn } from '@/lib/utils';

const lastOrderDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** One saved customer in a suggestion list: name, phone · area, order count and last order. */
export function CustomerSuggestionRow({
  customer,
}: {
  customer: AdminCustomerSuggestion;
}): React.JSX.Element {
  const area = [customer.city, customer.district].filter(Boolean).join(', ');
  return (
    <>
      <History className="text-muted h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="text-espresso block truncate text-sm font-medium">{customer.name}</span>
        <span className="text-walnut block truncate text-xs tabular-nums">
          {customer.phone}
          {area ? ` · ${area}` : ''}
        </span>
      </span>
      <span className="text-walnut shrink-0 text-right text-xs tabular-nums">
        {customer.lastOrderAt ? (
          <>
            <span className="text-espresso block">
              {customer.orderCount} {customer.orderCount === 1 ? 'order' : 'orders'}
            </span>
            {lastOrderDate.format(new Date(customer.lastOrderAt))}
          </>
        ) : (
          'No orders yet'
        )}
      </span>
    </>
  );
}

export interface CustomerSearchFieldProps extends Omit<
  InputProps,
  'value' | 'onChange' | 'role' | 'onKeyDown'
> {
  /** Which part of a past customer the typed text matches. */
  field: 'phone' | 'name';
  value: string;
  onValueChange: (value: string) => void;
  onPick: (customer: AdminCustomerSuggestion) => void;
  /** Off when editing an existing order: a plain input. */
  searchEnabled: boolean;
}

/** Phone or name input that suggests past customers as you type (combobox + listbox). */
export function CustomerSearchField({
  field,
  value,
  onValueChange,
  onPick,
  searchEnabled,
  className,
  ...inputProps
}: CustomerSearchFieldProps): React.JSX.Element {
  const listId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const [query, setQuery] = React.useState<string | null>(null);

  const text = searchEnabled ? customerSearchText(field, value) : null;
  React.useEffect(() => {
    const timer = setTimeout(() => setQuery(text), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const results = useQuery({
    queryKey: manualOrderKeys.customers(query ?? ''),
    queryFn: () => searchOrderCustomers(query ?? ''),
    enabled: Boolean(query),
    staleTime: 30_000,
  });
  const items = query && text ? (results.data ?? []) : [];
  React.useEffect(() => setActive(0), [query]);

  // Hidden when nothing matches: a new customer's name should not trigger a "no match" box.
  const showList = open && Boolean(text) && (items.length > 0 || results.isError);

  const pick = (customer: AdminCustomerSuggestion): void => {
    onPick(customer);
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
      const customer = items[active];
      if (showList && customer) {
        event.preventDefault();
        pick(customer);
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
        role={searchEnabled ? 'combobox' : undefined}
        aria-expanded={searchEnabled ? showList : undefined}
        aria-controls={searchEnabled ? listId : undefined}
        aria-autocomplete={searchEnabled ? 'list' : undefined}
        aria-activedescendant={showList && items[active] ? `${listId}-${active}` : undefined}
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value);
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={searchEnabled ? onKeyDown : undefined}
        className={cn('pr-9', className)}
      />
      {searchEnabled && open && text && results.isFetching ? (
        <Loader2
          className="text-muted absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin"
          aria-label="Searching past customers"
        />
      ) : null}

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Past customers"
          className="border-strong bg-paper absolute z-30 mt-1 max-h-80 w-full min-w-72 overflow-y-auto rounded-md border p-1 shadow-lg"
        >
          {results.isError ? (
            <li className="text-status-danger-ink px-3 py-2 text-sm">
              Customer search failed. Type the full number instead.
            </li>
          ) : (
            items.map((customer, i) => (
              <li
                key={customer.phone}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(customer)}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-2 py-2',
                  i === active && 'bg-linen',
                )}
              >
                <CustomerSuggestionRow customer={customer} />
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
