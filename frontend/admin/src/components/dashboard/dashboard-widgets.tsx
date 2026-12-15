'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Banknote,
  ChevronDown,
  ClipboardCheck,
  Hourglass,
  PackageCheck,
  PackageOpen,
  PackageX,
  ReceiptText,
  Truck,
  Undo2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  DASHBOARD_RANGE_LABELS,
  DashboardRangeEnum,
  type DashboardRange,
  type DashboardSummary,
  type OrderStatus,
} from '@ruvlora/shared';
import { dashboardKeys, formatPendingAge, getDashboardSummary } from '@/lib/dashboard';
import { formatBdt, cn } from '@/lib/utils';
import { useCan } from '@/lib/use-admin-session';

/** Summary for one range; cards and panels that pick the same range share the request. */
export function useDashboardSummary(range: DashboardRange) {
  return useQuery({
    queryKey: dashboardKeys.summary(range),
    queryFn: () => getDashboardSummary(range),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

/** Shorter labels so the dropdown fits beside the card title. */
const CARD_RANGE_LABELS: Record<DashboardRange, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': '7 days',
  '10d': '10 days',
  '30d': '30 days',
  '90d': '90 days',
};

// ---------------------------------------------------------------------------
// Range dropdown ("Today ▾" on the cards, "Last 10 Days ▾" on the panels)
// ---------------------------------------------------------------------------

export function RangeSelect({
  value,
  onChange,
  label,
  variant,
}: {
  value: DashboardRange;
  onChange: (next: DashboardRange) => void;
  /** Accessible name, e.g. "Orders period". */
  label: string;
  variant: 'card' | 'panel';
}): React.JSX.Element {
  return (
    <span className="relative inline-flex shrink-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          const parsed = DashboardRangeEnum.safeParse(e.target.value);
          if (parsed.success) onChange(parsed.data);
        }}
        className={cn(
          'text-dash-slate focus-visible:ring-focus-ring h-6 cursor-pointer appearance-none rounded bg-white pr-5 pl-1.5 text-[13px] leading-6 focus-visible:ring-2 focus-visible:outline-none',
          variant === 'panel' && 'border-dash-slate border',
        )}
      >
        {DashboardRangeEnum.options.map((range) => (
          <option key={range} value={range}>
            {variant === 'card' ? CARD_RANGE_LABELS[range] : DASHBOARD_RANGE_LABELS[range]}
          </option>
        ))}
      </select>
      <ChevronDown
        className="text-dash-slate pointer-events-none absolute top-1/2 right-1 h-3.5 w-3.5 -translate-y-1/2"
        aria-hidden="true"
      />
    </span>
  );
}

// ---------------------------------------------------------------------------
// KPI cards (six coloured tiles)
// ---------------------------------------------------------------------------

interface KpiConfig {
  key: string;
  title: string;
  bg: string;
  icon: LucideIcon;
  href: string;
  value: (summary: DashboardSummary) => string | null;
  /** Extra line under the number. */
  hint?: (summary: DashboardSummary) => string | null;
}

const KPIS: KpiConfig[] = [
  {
    key: 'orders',
    title: 'Orders',
    bg: 'bg-kpi-orange',
    icon: ReceiptText,
    href: '/orders',
    value: (s) => String(s.orders),
  },
  {
    key: 'revenue',
    title: 'Revenue',
    bg: 'bg-kpi-purple',
    icon: Banknote,
    href: '/sales/reports',
    value: (s) => (s.revenue === undefined ? null : `Tk. ${formatBdt(s.revenue).slice(1)}`),
    hint: () => 'Delivered orders',
  },
  {
    key: 'customers',
    title: 'Customers',
    bg: 'bg-kpi-blue',
    icon: Users,
    href: '/orders',
    value: (s) => String(s.customers),
  },
  {
    key: 'delivered',
    title: 'Delivered',
    bg: 'bg-kpi-mint',
    icon: ReceiptText,
    href: '/orders?status=delivered',
    value: (s) => String(s.statusCounts.delivered),
  },
  {
    key: 'pending',
    title: 'Pending Orders',
    bg: 'bg-kpi-magenta',
    icon: Banknote,
    href: '/orders?status=pending',
    value: (s) => String(s.statusCounts.pending),
  },
  {
    key: 'cancelled',
    title: 'Cancelled',
    bg: 'bg-kpi-red',
    icon: Users,
    href: '/orders?status=cancelled,returned',
    value: (s) => String(s.statusCounts.cancelled),
    hint: (s) =>
      s.cancelRate === null ? null : `${Math.round(s.cancelRate * 1000) / 10}% of orders`,
  },
];

function KpiCard({ config }: { config: KpiConfig }): React.JSX.Element {
  const [range, setRange] = React.useState<DashboardRange>('today');
  const query = useDashboardSummary(range);
  const Icon = config.icon;
  const value = query.data ? config.value(query.data) : undefined;
  const hint = query.data && config.hint ? config.hint(query.data) : null;

  return (
    <section
      aria-label={config.title}
      className={cn('flex h-32 flex-col justify-between rounded-lg p-4 text-white', config.bg)}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          href={config.href}
          className="min-w-0 truncate rounded-sm text-base leading-6 font-semibold underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
        >
          {config.title}
        </Link>
        <RangeSelect
          value={range}
          onChange={setRange}
          label={`${config.title} period`}
          variant="card"
        />
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          {query.isLoading ? (
            <span className="block h-8 w-16 animate-pulse rounded bg-white/30" />
          ) : query.isError ? (
            <span className="text-sm font-medium">Couldn’t load</span>
          ) : value === null ? (
            <span className="text-sm font-medium">Owners and managers only</span>
          ) : (
            <span className="block truncate text-2xl leading-8 font-medium tabular-nums">
              {value}
            </span>
          )}
          {hint && value !== null ? (
            <span className="block text-xs text-white/85">{hint}</span>
          ) : null}
        </div>
        <Icon className="h-6 w-6 shrink-0" aria-hidden="true" strokeWidth={1.75} />
      </div>
    </section>
  );
}

export function KpiCards(): React.JSX.Element {
  return (
    <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @3xl:grid-cols-3 @3xl:gap-6">
      {KPIS.map((config) => (
        <KpiCard key={config.key} config={config} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Right column panels
// ---------------------------------------------------------------------------

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action: React.ReactNode;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <section className="border-dash-border rounded-lg border bg-white p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-dash-ink text-lg font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function PanelSkeleton({ rows }: { rows: number }): React.JSX.Element {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="bg-btn-gray h-5 animate-pulse rounded" />
      ))}
    </div>
  );
}

export const STATUS_OVERVIEW: ReadonlyArray<{
  status: OrderStatus;
  label: string;
  icon: LucideIcon;
  tone: string;
}> = [
  { status: 'pending', label: 'Pending', icon: Hourglass, tone: 'text-kpi-magenta' },
  { status: 'confirmed', label: 'Confirmed', icon: ClipboardCheck, tone: 'text-dash-green' },
  { status: 'processing', label: 'Processing', icon: PackageOpen, tone: 'text-kpi-purple' },
  { status: 'shipped', label: 'Shipped', icon: Truck, tone: 'text-kpi-orange' },
  { status: 'delivered', label: 'Delivered', icon: PackageCheck, tone: 'text-kpi-blue' },
  { status: 'returned', label: 'Returned', icon: Undo2, tone: 'text-dash-slate' },
  { status: 'cancelled', label: 'Cancelled', icon: PackageX, tone: 'text-kpi-red' },
];

export function OrderOverviewPanel(): React.JSX.Element {
  const [range, setRange] = React.useState<DashboardRange>('10d');
  const query = useDashboardSummary(range);
  return (
    <Panel
      title="Order Overview"
      action={
        <RangeSelect
          value={range}
          onChange={setRange}
          label="Order overview period"
          variant="panel"
        />
      }
    >
      {query.data ? (
        <ul className="space-y-3">
          {STATUS_OVERVIEW.map(({ status, label, icon: Icon, tone }) => (
            <li key={status}>
              <Link
                href={`/orders?status=${status}`}
                className={cn(
                  'focus-visible:ring-focus-ring flex items-center justify-between gap-3 rounded-sm text-base font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none',
                  tone,
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-5 w-5" aria-hidden="true" strokeWidth={1.75} />
                  {label}
                </span>
                <span className="tabular-nums">{query.data.statusCounts[status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : query.isError ? (
        <p className="text-dash-slate text-sm">Couldn’t load the order counts.</p>
      ) : (
        <PanelSkeleton rows={7} />
      )}
    </Panel>
  );
}

export function SalesOverviewPanel(): React.JSX.Element {
  const [range, setRange] = React.useState<DashboardRange>('10d');
  const query = useDashboardSummary(range);
  const data = query.data;
  return (
    <Panel
      title="Sales Overview"
      action={
        <RangeSelect
          value={range}
          onChange={setRange}
          label="Sales overview period"
          variant="panel"
        />
      }
    >
      {data ? (
        <>
          <div className="bg-kpi-purple rounded p-3 text-white">
            <h3 className="border-b border-white/80 pb-1.5 text-base font-semibold">Top Sellers</h3>
            <table className="mt-2 w-full text-base">
              <thead>
                <tr className="font-semibold">
                  <th scope="col" className="py-1 text-left">
                    Product
                  </th>
                  <th scope="col" className="py-1 text-right font-normal">
                    Sold
                  </th>
                </tr>
              </thead>
              <tbody className="font-semibold">
                {data.topProducts.length > 0 ? (
                  data.topProducts.map((row) => (
                    <tr key={row.id}>
                      <td className="max-w-0 truncate py-0.5 pr-3" title={row.name}>
                        {row.name}
                      </td>
                      <td className="py-0.5 text-right font-normal tabular-nums">{row.units}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={2} className="py-1 font-normal text-white/85">
                      No sales in this period yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <h3 className="text-dash-ink mt-6 mb-2 text-base font-semibold">Sales By Brand</h3>
          {data.topBrands.length > 0 ? (
            <ul className="text-dash-slate space-y-2 text-base">
              {data.topBrands.map((row) => (
                <li key={row.id} className="flex justify-between gap-3">
                  <span className="truncate">{row.name}</span>
                  <span className="tabular-nums">{row.units}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-dash-slate text-sm">No brand sales in this period yet.</p>
          )}
        </>
      ) : query.isError ? (
        <p className="text-dash-slate text-sm">Couldn’t load sales.</p>
      ) : (
        <PanelSkeleton rows={8} />
      )}
    </Panel>
  );
}

/** Stock does not depend on a period, so this panel links to Inventory instead of a dropdown. */
export function ProductStockPanel(): React.JSX.Element {
  const query = useDashboardSummary('today');
  const data = query.data;
  return (
    <Panel
      title="Product Stock"
      action={
        <Link
          href="/inventory"
          className="border-dash-slate text-dash-slate hover:text-dash-ink focus-visible:ring-focus-ring inline-flex h-6 items-center rounded border px-2 text-[13px] focus-visible:ring-2 focus-visible:outline-none"
        >
          View inventory
        </Link>
      }
    >
      <h3 className="text-dash-ink mb-2 text-base font-semibold">Low Stock Alert</h3>
      {data ? (
        data.lowStock.length > 0 ? (
          <ul className="text-dash-slate space-y-2 text-base">
            {data.lowStock.map((item) => (
              <li key={item.variantId}>
                <Link
                  href={`/inventory/logs?variantId=${item.variantId}`}
                  className="hover:text-dash-ink focus-visible:ring-focus-ring flex justify-between gap-3 rounded-sm focus-visible:ring-2 focus-visible:outline-none"
                  title={`${item.productName} · ${item.volumeMl} ml (${item.sku})`}
                >
                  <span className="truncate">
                    {item.productName} · {item.volumeMl} ml
                  </span>
                  <span
                    className={cn(
                      'shrink-0 tabular-nums',
                      item.level === 'out' ? 'text-kpi-red font-semibold' : '',
                    )}
                  >
                    {item.level === 'out' ? 'Out' : item.stockQuantity}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-dash-slate text-sm">Every active size is above its low-stock level.</p>
        )
      ) : query.isError ? (
        <p className="text-dash-slate text-sm">Couldn’t load stock.</p>
      ) : (
        <PanelSkeleton rows={5} />
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Action strip: work waiting right now (not tied to a period)
// ---------------------------------------------------------------------------

export function ActionStrip(): React.JSX.Element | null {
  const today = useDashboardSummary('today');
  const canCreateOrder = useCan('orders.create');
  const actions = today.data?.actions;
  if (!actions) return null;

  const nothingYet = !actions.hasOrders;
  if (nothingYet) {
    return (
      <section
        aria-label="How orders work"
        className="border-dash-border text-dash-slate rounded-lg border bg-white p-4 text-sm"
      >
        <h2 className="text-dash-ink mb-1 text-base font-medium">No orders yet</h2>
        <p>
          New storefront orders arrive as <strong>Pending</strong>. Call the customer to confirm,
          mark it <strong>Confirmed</strong>, print the invoice and hand it to the courier (
          <strong>Shipped</strong>), then mark it <strong>Delivered</strong> once the cash is
          collected.
          {canCreateOrder ? (
            <>
              {' '}
              Phone or WhatsApp orders can be added from{' '}
              <Link href="/orders/new" className="text-kpi-blue underline">
                Add Manual Order
              </Link>
              .
            </>
          ) : null}
        </p>
      </section>
    );
  }

  const items: Array<{ key: string; href: string; text: string; urgent: boolean }> = [
    {
      key: 'pending',
      href: '/orders?status=pending',
      text:
        actions.pending > 0
          ? `${actions.pending} pending to call${actions.oldestPendingAt ? ` · oldest ${formatPendingAge(actions.oldestPendingAt)}` : ''}`
          : 'No orders waiting for a call',
      urgent: actions.pending > 0,
    },
    {
      key: 'ship',
      href: '/orders?status=confirmed',
      text:
        actions.awaitingShipment > 0
          ? `${actions.awaitingShipment} confirmed to ship`
          : 'Nothing waiting to ship',
      urgent: actions.awaitingShipment > 0,
    },
    {
      key: 'stock',
      href: '/inventory',
      text:
        actions.lowStock + actions.outOfStock > 0
          ? `${actions.lowStock} low stock · ${actions.outOfStock} out of stock`
          : 'Stock levels are fine',
      urgent: actions.lowStock + actions.outOfStock > 0,
    },
  ];

  return (
    <nav aria-label="Needs attention" className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          className={cn(
            'focus-visible:ring-focus-ring inline-flex h-8 items-center gap-2 rounded-full border px-3 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
            item.urgent
              ? 'border-kpi-red/40 text-dash-ink hover:bg-btn-gray bg-white font-medium'
              : 'border-dash-border text-dash-slate hover:bg-btn-gray bg-white',
          )}
        >
          <span
            className={cn('h-2 w-2 rounded-full', item.urgent ? 'bg-kpi-red' : 'bg-dash-green')}
            aria-hidden="true"
          />
          {item.text}
        </Link>
      ))}
    </nav>
  );
}
