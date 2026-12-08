'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminCustomerDetail, AdminCustomerListItem } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import {
  adminCustomerKeys,
  listAdminCustomers,
  mergeAdminCustomers,
} from '@/lib/admin-customers-client';
import { cn } from '@/lib/utils';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Find a duplicate of this customer (same person, other number) and fold it in: its orders,
 * numbers, addresses and storefront account move here, then the duplicate is deleted.
 */
export function CustomerMergeDialog({
  customer,
  onClose,
}: {
  customer: AdminCustomerDetail;
  onClose: () => void;
}): React.JSX.Element {
  const id = React.useId();
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [picked, setPicked] = React.useState<AdminCustomerListItem | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const results = useQuery({
    queryKey: adminCustomerKeys.list({ q: query, limit: 7 }),
    queryFn: () => listAdminCustomers({ q: query, limit: 7 }),
    enabled: query.length >= 2,
  });
  const items = (results.data?.items ?? []).filter((c) => c.id !== customer.id).slice(0, 6);

  const mutation = useMutation({
    mutationFn: (source: AdminCustomerListItem) => mergeAdminCustomers(customer.id, source.id),
    onSuccess: async (_data, source) => {
      toast.success(`${source.name} merged into ${customer.name}.`);
      await queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all });
      onClose();
    },
    onError: (e) =>
      toast.error(e instanceof Error && e.message ? e.message : 'Couldn’t merge the customers.'),
  });

  return (
    <Modal
      title={`Merge a duplicate into ${customer.name}`}
      description="Use this when one person was saved twice, e.g. under an old and a new number."
      onClose={onClose}
      locked={mutation.isPending}
      className="sm:max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="save"
            disabled={!picked || mutation.isPending}
            onClick={() => picked && mutation.mutate(picked)}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            Merge
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-search`}>Find the duplicate</Label>
          <div className="relative">
            <Search
              className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              id={`${id}-search`}
              type="search"
              autoComplete="off"
              placeholder="Phone digits or name"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPicked(null);
              }}
              className="pl-9"
            />
          </div>
        </div>

        {query.length >= 2 ? (
          <div role="radiogroup" aria-label="Matching customers" className="space-y-1.5">
            {results.isFetching && !results.data ? (
              <p className="text-walnut text-sm">Searching…</p>
            ) : items.length === 0 ? (
              <p className="text-walnut text-sm">No other customer matches.</p>
            ) : (
              items.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={picked?.id === c.id}
                  onClick={() => setPicked(c)}
                  className={cn(
                    'focus-visible:ring-focus-ring flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm focus-visible:ring-2 focus-visible:outline-none',
                    picked?.id === c.id
                      ? 'border-btn-purple bg-linen'
                      : 'border-strong bg-paper hover:bg-linen/60',
                  )}
                >
                  <span className="min-w-0">
                    <span className="text-espresso block truncate font-medium">{c.name}</span>
                    <span className="text-walnut block text-xs tabular-nums">
                      {c.phone}
                      {c.district ? ` · ${c.district}` : ''}
                    </span>
                  </span>
                  <span className="text-walnut shrink-0 text-xs tabular-nums">
                    {plural(c.orders.total, 'order')}
                  </span>
                </button>
              ))
            )}
          </div>
        ) : null}

        {picked ? (
          <p
            role="status"
            className="bg-status-warning-bg text-status-warning-ink rounded-md p-3 text-sm"
          >
            {picked.name}’s {plural(picked.orders.total, 'order')}, numbers and addresses move to{' '}
            {customer.name}, and {picked.name} is deleted. {customer.name}’s name and email stay.
            {picked.isBlocked || customer.isBlocked
              ? ' One of them is blocked, so every number will be blocked.'
              : ''}{' '}
            This can’t be undone.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
