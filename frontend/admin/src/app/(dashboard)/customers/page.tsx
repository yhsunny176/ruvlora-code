'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertCircle,
  Ban,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Undo2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  todayInDhaka,
  type AdminCustomerListItem,
  type AdminCustomerSort,
  type AdminCustomerStats,
} from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { CustomerFormDialog } from '@/components/customers/customer-form-dialog';
import { CustomersTable } from '@/components/customers/customers-table';
import { BulkActionBar } from '@/components/products/list/bulk-action-bar';
import {
  CUSTOMER_SORTS,
  CUSTOMER_TABS,
  JOINED_PERIODS,
  adminCustomerKeys,
  customerListHref,
  deleteAdminCustomer,
  getAdminCustomerStats,
  listAdminCustomers,
  listAllAdminCustomers,
  parseCustomerListUrl,
  toCustomerExportRows,
  type AdminCustomerListParams,
  type JoinedPeriod,
} from '@/lib/admin-customers-client';
import { EXPORT_FORMAT_LABELS, exportRows, type ProductExportFormat } from '@/lib/product-export';
import { useCan } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;
const YEARS_BACK = 10;

const fieldClass =
  'border-strong bg-paper text-espresso focus-visible:ring-focus-ring h-10 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none';

/** Today's day, month or year in Bangladesh: the starting value when a period is picked. */
function currentJoinedValue(period: JoinedPeriod): string {
  const today = todayInDhaka();
  return period === 'day' ? today : period === 'month' ? today.slice(0, 7) : today.slice(0, 4);
}

async function exportCustomers(
  items: AdminCustomerListItem[],
  format: ProductExportFormat,
): Promise<void> {
  await exportRows(toCustomerExportRows(items), format, {
    filename: `ruvlora-customers-${todayInDhaka()}`,
    title: 'Ruvlora customers',
    sheet: 'Customers',
  });
}

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const STAT_CARDS: ReadonlyArray<{
  label: string;
  icon: LucideIcon;
  tone: string;
  value: (s: AdminCustomerStats) => number;
}> = [
  { label: 'Total Customers', icon: Users, tone: 'text-status-info-ink', value: (s) => s.total },
  {
    label: 'Repeat Buyers',
    icon: Repeat,
    tone: 'text-status-success-ink',
    value: (s) => s.repeat,
  },
  {
    label: 'Returns / Cancels',
    icon: Undo2,
    tone: 'text-status-warning-ink',
    value: (s) => s.risky,
  },
  { label: 'Blocked', icon: Ban, tone: 'text-status-danger-ink', value: (s) => s.blocked },
];

function CustomerStatsCards({
  stats,
}: {
  stats: AdminCustomerStats | undefined;
}): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {STAT_CARDS.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.label} className="bg-paper border-strong rounded-lg border p-1.5">
            <span
              className={cn(
                'flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium',
                card.tone,
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {card.label}
            </span>
            <span className="bg-linen flex min-h-16 items-end rounded-md px-3 pt-5 pb-2.5">
              {stats ? (
                <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                  {card.value(stats)}
                </span>
              ) : (
                <span className="bg-ledger block h-7 w-12 animate-pulse rounded-sm" />
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function CustomersListing(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlKey = searchParams?.toString() ?? '';
  const filters = React.useMemo(() => parseCustomerListUrl(new URLSearchParams(urlKey)), [urlKey]);
  const segment = filters.segment ?? 'all';
  const [search, setSearch] = React.useState(filters.q ?? '');
  const canEdit = useCan('customers.edit');
  const queryClient = useQueryClient();
  const [adding, setAdding] = React.useState(false);
  const [selected, setSelected] = React.useState<Map<string, AdminCustomerListItem>>(new Map());
  const [busy, setBusy] = React.useState(false);
  const [exporting, setExporting] = React.useState<ProductExportFormat | null>(null);
  const currentYear = Number(todayInDhaka().slice(0, 4));

  // A new search, tab or date range starts with nothing selected.
  const filterKey = JSON.stringify({ ...filters, page: undefined });
  React.useEffect(() => setSelected(new Map()), [filterKey]);

  /** Any change except paging goes back to page 1 (callers pass `page: undefined`). */
  const navigate = React.useCallback(
    (next: AdminCustomerListParams) => router.replace(customerListHref(next), { scroll: false }),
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

  const listParams: AdminCustomerListParams = { ...filters, limit: PAGE_SIZE };
  const customersQuery = useQuery({
    queryKey: adminCustomerKeys.list(listParams),
    queryFn: () => listAdminCustomers(listParams),
    placeholderData: keepPreviousData,
  });
  const statsQuery = useQuery({
    queryKey: adminCustomerKeys.stats,
    queryFn: getAdminCustomerStats,
  });

  const data = customersQuery.data;
  const items = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const hasNarrowing = Boolean(filters.q) || segment !== 'all' || Boolean(filters.period);

  const togglePage = (selectAll: boolean): void => {
    setSelected((prev) => {
      const next = new Map(prev);
      for (const c of items) {
        if (selectAll) next.set(c.id, c);
        else next.delete(c.id);
      }
      return next;
    });
  };

  const toggleOne = (id: string): void => {
    setSelected((prev) => {
      const next = new Map(prev);
      const c = items.find((item) => item.id === id);
      if (next.has(id)) next.delete(id);
      else if (c) next.set(id, c);
      return next;
    });
  };

  const runExport = async (
    format: ProductExportFormat,
    load: () => Promise<AdminCustomerListItem[]>,
  ): Promise<void> => {
    setExporting(format);
    try {
      const rows = await load();
      if (rows.length === 0) {
        toast.info('Nothing to export for the current filters.');
        return;
      }
      await exportCustomers(rows, format);
      toast.success(
        `Exported ${rows.length} ${rows.length === 1 ? 'customer' : 'customers'} as ${EXPORT_FORMAT_LABELS[format]}.`,
      );
    } catch (error) {
      toast.error(errorMessage(error, 'Export failed. Please try again.'));
    } finally {
      setExporting(null);
    }
  };

  const handleBulkDelete = async (): Promise<void> => {
    const count = selected.size;
    const confirmed = window.confirm(
      `Delete ${count} ${count === 1 ? 'customer' : 'customers'}? This cannot be undone. Customers with orders can't be deleted; block them instead.`,
    );
    if (!confirmed) return;

    setBusy(true);
    const ids = [...selected.keys()];
    const results = await Promise.allSettled(ids.map((id) => deleteAdminCustomer(id)));
    const failed = ids.filter((_, i) => results[i]?.status === 'rejected');
    const deleted = ids.length - failed.length;
    if (deleted > 0) {
      toast.success(`Deleted ${deleted} ${deleted === 1 ? 'customer' : 'customers'}.`);
    }
    if (failed.length > 0) {
      const firstError = results.find((r) => r.status === 'rejected');
      toast.error(`${failed.length} could not be deleted.`, {
        description:
          firstError?.status === 'rejected' ? errorMessage(firstError.reason, '') : undefined,
        duration: 10_000,
      });
    }
    setSelected((prev) => new Map([...prev].filter(([id]) => failed.includes(id))));
    await queryClient.invalidateQueries({ queryKey: adminCustomerKeys.all });
    setBusy(false);
  };

  const setPeriod = (value: string): void => {
    const period = JOINED_PERIODS.find((p) => p.id === value)?.id;
    navigate({
      ...filters,
      period,
      on: period ? currentJoinedValue(period) : undefined,
      page: undefined,
    });
  };

  const setJoinedOn = (on: string): void => {
    if (on) navigate({ ...filters, on, page: undefined });
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Customers</h1>
          <p className="text-walnut mt-1 text-sm">Customers / All Customers</p>
        </div>
        {canEdit ? (
          <Button variant="save" size="lg" className="h-11" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Customer
          </Button>
        ) : null}
      </div>

      <CustomerStatsCards stats={statsQuery.data} />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72 lg:w-80">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search customers by phone or name"
            placeholder="Search phone or name, e.g. “5678”"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-strong bg-paper text-espresso placeholder:text-muted focus-visible:ring-focus-ring h-10 w-full rounded-md border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>
        <div
          role="tablist"
          aria-label="Customer group"
          className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
        >
          {CUSTOMER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={segment === t.id}
              onClick={() => navigate({ ...filters, segment: t.id, page: undefined })}
              className={cn(
                'focus-visible:ring-focus-ring h-8 shrink-0 cursor-pointer rounded-sm px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                segment === t.id
                  ? 'bg-paper text-espresso font-medium shadow-sm'
                  : 'text-walnut hover:text-espresso',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-walnut flex items-center gap-2 text-sm">
            Joined
            <Select
              aria-label="Filter by joined date"
              value={filters.period ?? ''}
              onChange={(e) => setPeriod(e.target.value)}
              className="h-10 w-32"
            >
              <option value="">Any time</option>
              {JOINED_PERIODS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </label>
          {filters.period === 'day' ? (
            <input
              type="date"
              aria-label="Joined on day"
              value={filters.on ?? ''}
              max={todayInDhaka()}
              onChange={(e) => setJoinedOn(e.target.value)}
              className={fieldClass}
            />
          ) : filters.period === 'month' ? (
            <input
              type="month"
              aria-label="Joined in month"
              value={filters.on ?? ''}
              max={todayInDhaka().slice(0, 7)}
              onChange={(e) => setJoinedOn(e.target.value)}
              className={fieldClass}
            />
          ) : filters.period === 'year' ? (
            <Select
              aria-label="Joined in year"
              value={filters.on ?? ''}
              onChange={(e) => setJoinedOn(e.target.value)}
              className="h-10 w-28"
            >
              {Array.from({ length: YEARS_BACK }, (_, i) => String(currentYear - i)).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          ) : null}
        </div>
        <label className="text-walnut flex items-center gap-2 text-sm sm:ml-auto">
          Sort
          <Select
            aria-label="Sort customers"
            value={filters.sort ?? 'recent'}
            onChange={(e) =>
              navigate({ ...filters, sort: e.target.value as AdminCustomerSort, page: undefined })
            }
            className="h-10 w-40"
          >
            {CUSTOMER_SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex gap-2">
          {(['csv', 'pdf', 'xlsx'] as const).map((format) => (
            <Button
              key={format}
              variant="outline"
              size="lg"
              disabled={exporting !== null}
              onClick={() => void runExport(format, () => listAllAdminCustomers(filters))}
              aria-label={`Export ${hasNarrowing ? 'filtered' : 'all'} customers as ${EXPORT_FORMAT_LABELS[format]}`}
            >
              {exporting === format ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {EXPORT_FORMAT_LABELS[format]}
            </Button>
          ))}
        </div>
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {customersQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading customers"
          >
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : customersQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load customers</p>
              <p className="text-walnut text-xs">
                {errorMessage(customersQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void customersQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Users className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">
                {hasNarrowing ? 'No matching customers' : 'No customers yet'}
              </h2>
              <p className="text-walnut text-sm">
                {hasNarrowing
                  ? 'Try another phone number, name, tab or joined date.'
                  : 'Everyone who places an order appears here, or add one yourself.'}
              </p>
            </div>
            {hasNarrowing ? (
              <Button variant="outline" size="sm" onClick={() => navigate({})}>
                Clear filters
              </Button>
            ) : canEdit ? (
              <Button variant="save" size="md" onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Customer
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <CustomersTable
              items={items}
              selection={{
                selectedIds: new Set(selected.keys()),
                onToggle: toggleOne,
                onTogglePage: togglePage,
              }}
            />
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
                    disabled={data.page <= 1 || customersQuery.isFetching}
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
                    disabled={data.page >= totalPages || customersQuery.isFetching}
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
      {adding ? <CustomerFormDialog onClose={() => setAdding(false)} /> : null}
      {selected.size > 0 ? (
        <BulkActionBar
          noun="customers"
          count={selected.size}
          busy={busy || exporting !== null}
          canManage={canEdit}
          onExport={(format) => void runExport(format, async () => [...selected.values()])}
          onDelete={() => void handleBulkDelete()}
          onClear={() => setSelected(new Map())}
        />
      ) : null}
    </div>
  );
}

export default function CustomersPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading customers…</div>}>
      <CustomersListing />
    </React.Suspense>
  );
}
