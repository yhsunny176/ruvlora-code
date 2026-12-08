'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Globe,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldBan,
  type LucideIcon,
} from 'lucide-react';
import type { AdminBlockedEntity, BlockedEntityType } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import {
  BlocklistAddDialog,
  BlocklistRemoveDialog,
} from '@/components/customers/blocklist-dialogs';
import { BlocklistTable } from '@/components/customers/blocklist-table';
import {
  BLOCKLIST_TABS,
  adminBlocklistKeys,
  blocklistHref,
  countBlocklist,
  listBlocklist,
  parseBlocklistUrl,
  type BlocklistParams,
} from '@/lib/admin-blocklist-client';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const COUNT_CARDS: ReadonlyArray<{
  type: BlockedEntityType;
  label: string;
  icon: LucideIcon;
}> = [
  { type: 'phone', label: 'Blocked Phones', icon: Phone },
  { type: 'ip', label: 'Blocked IPs', icon: Globe },
];

function CountCard({
  type,
  label,
  icon: Icon,
}: {
  type: BlockedEntityType;
  label: string;
  icon: LucideIcon;
}): React.JSX.Element {
  const query = useQuery({
    queryKey: adminBlocklistKeys.count(type),
    queryFn: () => countBlocklist(type),
  });
  return (
    <div className="bg-paper border-strong rounded-lg border p-1.5">
      <span className="text-status-danger-ink flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium">
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {label}
      </span>
      <span className="bg-linen flex min-h-16 items-end rounded-md px-3 pt-5 pb-2.5">
        {query.data !== undefined ? (
          <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
            {query.data}
          </span>
        ) : query.isError ? (
          <span className="text-muted text-sm">—</span>
        ) : (
          <span className="bg-ledger block h-7 w-12 animate-pulse rounded-sm" />
        )}
      </span>
    </div>
  );
}

function BlocklistListing(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlKey = searchParams?.toString() ?? '';
  const filters = React.useMemo(() => parseBlocklistUrl(new URLSearchParams(urlKey)), [urlKey]);
  const [search, setSearch] = React.useState(filters.q ?? '');
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState<AdminBlockedEntity | null>(null);

  /** Any change except paging goes back to page 1 (callers pass `page: undefined`). */
  const navigate = React.useCallback(
    (next: BlocklistParams) => router.replace(blocklistHref(next), { scroll: false }),
    [router],
  );

  // Debounced search box -> URL.
  React.useEffect(() => {
    const q = search.trim();
    if (q === (filters.q ?? '')) return;
    const timer = setTimeout(
      () => navigate({ ...filters, q: q || undefined, page: undefined }),
      300,
    );
    return () => clearTimeout(timer);
  }, [search, filters, navigate]);

  React.useEffect(() => {
    setSearch(filters.q ?? '');
  }, [filters.q]);

  const listParams: BlocklistParams = { ...filters, limit: PAGE_SIZE };
  const listQuery = useQuery({
    queryKey: adminBlocklistKeys.list(listParams),
    queryFn: () => listBlocklist(listParams),
    placeholderData: keepPreviousData,
  });

  const data = listQuery.data;
  const items = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const isIp = filters.type === 'ip';
  const what = isIp ? 'IP addresses' : 'phone numbers';

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Fraud Blocklist</h1>
          <p className="text-walnut mt-1 text-sm">
            Checkout rejects Cash on Delivery orders from these phone numbers and IPs.
          </p>
        </div>
        <Button variant="save" size="lg" className="h-11" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add to Blocklist
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {COUNT_CARDS.map((card) => (
          <CountCard key={card.type} {...card} />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Blocklist type"
          className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
        >
          {BLOCKLIST_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filters.type === t.id}
              onClick={() => {
                setSearch('');
                navigate({ type: t.id });
              }}
              className={cn(
                'focus-visible:ring-focus-ring h-8 shrink-0 cursor-pointer rounded-sm px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                filters.type === t.id
                  ? 'bg-paper text-espresso font-medium shadow-sm'
                  : 'text-walnut hover:text-espresso',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:ml-auto sm:w-72 lg:w-80">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={`Search blocked ${what}`}
            placeholder={isIp ? 'Search IP, e.g. “103.4”' : 'Search number, e.g. “5678”'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-strong bg-paper text-espresso placeholder:text-muted focus-visible:ring-focus-ring h-10 w-full rounded-md border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {listQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading the blocklist"
          >
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : listQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load the blocklist</p>
              <p className="text-walnut text-xs">
                {errorMessage(listQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <ShieldBan className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">
                {filters.q ? `No matching ${what}` : `No blocked ${what}`}
              </h2>
              <p className="text-walnut text-sm">
                {filters.q
                  ? 'Try another search.'
                  : 'Block a number or IP that places fake orders or refuses parcels.'}
              </p>
            </div>
            {filters.q ? (
              <Button variant="outline" size="sm" onClick={() => navigate({ type: filters.type })}>
                Clear search
              </Button>
            ) : (
              <Button variant="save" size="md" onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add to Blocklist
              </Button>
            )}
          </div>
        ) : (
          <>
            <BlocklistTable items={items} onRemove={setRemoving} />
            {data && totalPages > 1 ? (
              <div className="border-ledger flex items-center justify-between gap-3 border-t px-4 py-3 text-sm">
                <span className="text-walnut tabular-nums">
                  {(data.page - 1) * data.limit + 1}–{Math.min(data.page * data.limit, data.total)}{' '}
                  of {data.total}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page <= 1 || listQuery.isFetching}
                    onClick={() => navigate({ ...filters, page: data.page - 1 })}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <span className="text-walnut tabular-nums">
                    Page {data.page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page >= totalPages || listQuery.isFetching}
                    onClick={() => navigate({ ...filters, page: data.page + 1 })}
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
      {adding ? (
        <BlocklistAddDialog initialType={filters.type} onClose={() => setAdding(false)} />
      ) : null}
      {removing ? (
        <BlocklistRemoveDialog entry={removing} onClose={() => setRemoving(null)} />
      ) : null}
    </div>
  );
}

export default function BlocklistPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading the blocklist…</div>}>
      <BlocklistListing />
    </React.Suspense>
  );
}
