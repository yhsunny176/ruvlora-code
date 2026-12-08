'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Search } from 'lucide-react';
import type { AdminCustomerSuggestion } from '@ruvlora/shared';
import { Input } from '@/components/ui/input';
import { CustomerSuggestionRow } from '@/components/orders/manual/customer-search-field';
import { manualOrderKeys, searchOrderCustomers } from '@/lib/admin-orders-client';
import { customerPickerQuery } from '@/lib/manual-order';
import { cn } from '@/lib/utils';

export interface ExistingCustomerPickerProps {
  id: string;
  onPick: (customer: AdminCustomerSuggestion) => void;
}

/**
 * "Find existing customer": a type-to-search dropdown over saved customers (with or without
 * orders). Opens with the most recent customers; picking one fills the customer fields.
 */
export function ExistingCustomerPicker({
  id,
  onPick,
}: ExistingCustomerPickerProps): React.JSX.Element {
  const listId = React.useId();
  const [value, setValue] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const [query, setQuery] = React.useState<string | null>(null);

  const text = customerPickerQuery(value);
  React.useEffect(() => {
    const timer = setTimeout(() => setQuery(text), text ? 250 : 0);
    return () => clearTimeout(timer);
  }, [text]);

  const results = useQuery({
    queryKey: manualOrderKeys.customers(query ?? ''),
    queryFn: () => searchOrderCustomers(query ?? ''),
    enabled: open && query !== null,
    staleTime: 30_000,
  });
  const items = query !== null && text !== null ? (results.data ?? []) : [];
  React.useEffect(() => setActive(0), [query]);

  const pick = (customer: AdminCustomerSuggestion): void => {
    onPick(customer);
    setValue('');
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
      event.preventDefault(); // never submit the order form from here
      const customer = items[active];
      if (open && customer) pick(customer);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  let status: string | null = null;
  if (text === null) status = 'Keep typing: 4+ digits of the phone or 2+ letters of the name.';
  else if (results.isError) status = 'Customer search failed. Fill in the details below instead.';
  else if (results.isSuccess && items.length === 0)
    status = text
      ? 'No saved customer matches. Fill in the details below.'
      : 'No saved customers yet.';

  return (
    <div className="relative">
      <Search
        className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && items[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="Search by name or phone, or pick from recent customers"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        className="pr-9 pl-9"
      />
      {open && results.isFetching ? (
        <Loader2
          className="text-muted absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin"
          aria-label="Searching customers"
        />
      ) : null}

      {open && (items.length > 0 || status) ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={text ? 'Matching customers' : 'Recent customers'}
          className="border-strong bg-paper absolute z-30 mt-1 max-h-80 w-full overflow-y-auto rounded-md border p-1 shadow-lg"
        >
          {!text && items.length > 0 ? (
            <li role="presentation" className="text-walnut px-2 pt-1 pb-1.5 text-xs font-medium">
              Recent customers
            </li>
          ) : null}
          {items.map((customer, i) => (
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
          ))}
          {status && items.length === 0 ? (
            <li
              role="presentation"
              className={cn(
                'px-3 py-2 text-sm',
                results.isError ? 'text-status-danger-ink' : 'text-walnut',
              )}
            >
              {status}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
