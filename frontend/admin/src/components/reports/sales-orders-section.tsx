'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  ReceiptText,
  RefreshCw,
  Search,
} from 'lucide-react';
import { OrderSourceEnum, salesPeriodLabel, type SalesPeriod } from '@ruvlora/shared';
import { SalesOrdersCards } from '@/components/reports/sales-orders-cards';
import { SalesOrdersTable } from '@/components/reports/sales-orders-table';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { listAdminDeliveryZones } from '@/lib/admin-orders-client';
import {
  SALES_VIEWS,
  getSalesOrders,
  salesOrdersKeys,
  salesTableParams,
  salesViewCount,
  type SalesTableState,
} from '@/lib/admin-reports-client';
import { ORDER_SOURCE_LABELS } from '@/lib/order-list-format';
import { cn } from '@/lib/utils';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function emptyTitle(period: SalesPeriod): string {
  const label = salesPeriodLabel(period);
  return period.kind === 'day' ? `No orders on ${label}` : `No orders in ${label}`;
}

function FilterPanel({
  id,
  table,
  onChange,
}: {
  id: string;
  table: SalesTableState;
  onChange: (next: SalesTableState) => void;
}): React.JSX.Element {
  const zonesQuery = useQuery({
    queryKey: ['admin', 'delivery-zones'],
    queryFn: listAdminDeliveryZones,
    staleTime: 5 * 60_000,
  });
  return (
    <div
      id={id}
      className="border-strong bg-paper grid gap-3 rounded-lg border p-4 sm:grid-cols-[repeat(2,minmax(0,13rem))_auto] sm:items-end"
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-zone`}>Delivery zone</Label>
        <Select
          id={`${id}-zone`}
          value={table.zoneId ?? ''}
          onChange={(e) => onChange({ ...table, zoneId: e.target.value || undefined, page: 1 })}
        >
          <option value="">All zones</option>
          {(zonesQuery.data ?? []).map((zone) => (
            <option key={zone.id} value={zone.id}>
              {zone.isActive ? zone.name : `${zone.name} (inactive)`}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-source`}>Source</Label>
        <Select
          id={`${id}-source`}
          value={table.source ?? ''}
          onChange={(e) => {
            const source = OrderSourceEnum.safeParse(e.target.value);
            onChange({ ...table, source: source.success ? source.data : undefined, page: 1 });
          }}
        >
          <option value="">All sources</option>
          {OrderSourceEnum.options.map((source) => (
            <option key={source} value={source}>
              {ORDER_SOURCE_LABELS[source]}
            </option>
          ))}
        </Select>
      </div>
      <Button
        variant="ghost"
        size="md"
        disabled={!table.zoneId && !table.source}
        onClick={() => onChange({ ...table, zoneId: undefined, source: undefined, page: 1 })}
        className="justify-self-start"
      >
        Clear filters
      </Button>
    </div>
  );
}

export interface SalesOrdersSectionProps {
  period: SalesPeriod;
  table: SalesTableState;
  onTableChange: (next: SalesTableState) => void;
}

/** The report's main element: status tabs, search, filters, the orders table and paging. */
export function SalesOrdersSection({
  period,
  table,
  onTableChange,
}: SalesOrdersSectionProps): React.JSX.Element {
  const panelId = React.useId();
  const [filtersOpen, setFiltersOpen] = React.useState(Boolean(table.zoneId || table.source));
  const [search, setSearch] = React.useState(table.q ?? '');

  // Debounced search box -> URL.
  React.useEffect(() => {
    const q = search.trim();
    if (q === (table.q ?? '')) return;
    const timer = setTimeout(() => onTableChange({ ...table, q: q || undefined, page: 1 }), 300);
    return () => clearTimeout(timer);
  }, [search, table, onTableChange]);

  // Keep the box in sync when the URL changes (back/forward).
  React.useEffect(() => {
    setSearch(table.q ?? '');
  }, [table.q]);

  const params = salesTableParams(period, table);
  const query = useQuery({
    queryKey: salesOrdersKeys.list(params),
    queryFn: () => getSalesOrders(params),
    placeholderData: (previous) => previous,
  });
  const report = query.data;
  const meta = report?.meta;
  const filterCount = [table.zoneId, table.source].filter(Boolean).length;
  const narrowed = Boolean(table.q || filterCount || table.view !== 'sales');
  const go = (page: number): void => onTableChange({ ...table, page });

  return (
    <section aria-labelledby={`${panelId}-title`} className="space-y-3">
      <h2 id={`${panelId}-title`} className="sr-only">
        Orders
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72 lg:w-80">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search by order ID, customer name or phone"
            placeholder="Search order ID, name or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-strong bg-paper text-espresso placeholder:text-muted focus-visible:ring-focus-ring h-11 w-full rounded-md border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none md:h-10"
          />
        </div>
        <Button
          variant="outline"
          size="lg"
          className="h-11 md:h-10"
          aria-expanded={filtersOpen}
          aria-controls={`${panelId}-filters`}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <ListFilter className="h-4 w-4" aria-hidden="true" />
          Filter
          {filterCount > 0 ? (
            <span className="bg-espresso rounded-sm px-1.5 text-xs text-white tabular-nums">
              {filterCount}
            </span>
          ) : null}
        </Button>
        <div
          role="tablist"
          aria-label="Order status"
          className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
        >
          {SALES_VIEWS.map(({ view, label }) => {
            const selected = table.view === view;
            return (
              <button
                key={view}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onTableChange({ ...table, view, page: 1 })}
                className={cn(
                  'focus-visible:ring-focus-ring h-11 shrink-0 cursor-pointer rounded-sm px-3 text-sm whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none md:h-8',
                  selected
                    ? 'bg-paper text-espresso font-medium shadow-sm'
                    : 'text-walnut hover:text-espresso',
                )}
              >
                {label}
                {report ? (
                  <span className="text-muted ml-1.5 text-xs tabular-nums">
                    {salesViewCount(view, report.statusCounts)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {filtersOpen ? (
        <FilterPanel id={`${panelId}-filters`} table={table} onChange={onTableChange} />
      ) : null}

      <div
        className={cn(
          'border-strong bg-paper overflow-hidden rounded-lg border transition-opacity',
          query.isFetching && query.isPlaceholderData && 'opacity-60',
        )}
      >
        {query.isError && !report ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load orders</p>
              <p className="text-walnut text-xs">
                {errorMessage(query.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : !report ? (
          <div className="space-y-3 p-6" role="status" aria-busy="true" aria-label="Loading orders">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : report.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <ReceiptText className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="text-espresso text-base font-semibold">
                {narrowed ? 'No matching orders' : emptyTitle(period)}
              </h3>
              <p className="text-walnut text-sm">
                {narrowed
                  ? 'Nothing in this period matches. Try another tab or clear the search and filters.'
                  : 'Orders placed in this period will show here.'}
              </p>
            </div>
            {narrowed ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('');
                  onTableChange({ view: 'sales', page: 1 });
                }}
              >
                Clear search and filters
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <SalesOrdersTable report={report} />
            </div>
            <div className="md:hidden">
              <SalesOrdersCards report={report} />
            </div>
            {meta && meta.totalPages > 1 ? (
              <div className="border-ledger text-walnut flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm">
                <span className="tabular-nums">
                  {(meta.page - 1) * meta.limit + 1}–{Math.min(meta.page * meta.limit, meta.total)}{' '}
                  of {meta.total}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-11 w-11 md:h-8 md:w-auto"
                    disabled={meta.page <= 1 || query.isFetching}
                    onClick={() => go(meta.page - 1)}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <span className="tabular-nums">
                    Page {meta.page} of {meta.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-11 w-11 md:h-8 md:w-auto"
                    disabled={meta.page >= meta.totalPages || query.isFetching}
                    onClick={() => go(meta.page + 1)}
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
    </section>
  );
}
