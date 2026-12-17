import * as React from 'react';
import Link from 'next/link';
import type { AdminCustomerListItem, AdminCustomerOrderStats } from '@ruvlora/shared';
import { customerOutcomeTone } from '@/lib/admin-customers-client';
import { formatListDate } from '@/lib/product-list-format';
import { cn, formatBdt } from '@/lib/utils';

const pill =
  'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap';

/** Blocked / Active chip with a dot (colour plus text). */
export function CustomerBlockBadge({ isBlocked }: { isBlocked: boolean }): React.JSX.Element {
  return (
    <span
      className={cn(
        pill,
        isBlocked
          ? 'bg-status-danger-bg text-status-danger-ink'
          : 'bg-status-success-bg text-status-success-ink',
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          isBlocked ? 'bg-btn-red' : 'bg-status-success-ink',
        )}
        aria-hidden="true"
      />
      {isBlocked ? 'Blocked' : 'Active'}
    </span>
  );
}

/** Non-zero outcomes as small chips: delivered, open, cancelled, returned. */
export function CustomerOutcomes({
  orders,
}: {
  orders: AdminCustomerOrderStats;
}): React.JSX.Element {
  const parts: Array<{ key: string; label: string; tone: string }> = [];
  if (orders.delivered)
    parts.push({
      key: 'd',
      label: `${orders.delivered} delivered`,
      tone: 'bg-status-success-bg text-status-success-ink',
    });
  if (orders.open)
    parts.push({
      key: 'o',
      label: `${orders.open} open`,
      tone: 'bg-status-info-bg text-status-info-ink',
    });
  if (orders.cancelled)
    parts.push({
      key: 'c',
      label: `${orders.cancelled} cancelled`,
      tone: 'bg-status-danger-bg text-status-danger-ink',
    });
  if (orders.returned)
    parts.push({
      key: 'r',
      label: `${orders.returned} returned`,
      tone: 'bg-status-warning-bg text-status-warning-ink',
    });
  if (!parts.length) return <span className="text-muted text-sm">No orders</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {parts.map((p) => (
        <span key={p.key} className={cn(pill, 'tabular-nums', p.tone)}>
          {p.label}
        </span>
      ))}
    </span>
  );
}

function ReturnRateFlag({
  customer,
}: {
  customer: AdminCustomerListItem;
}): React.JSX.Element | null {
  return customerOutcomeTone(customer) === 'risky' ? (
    <span className="text-status-danger-ink mt-1 block text-xs font-medium">High return rate</span>
  ) : null;
}

const checkboxClass =
  'accent-btn-blue border-strong h-4 w-4 cursor-pointer rounded-sm align-middle';

export interface CustomerSelection {
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onTogglePage: (selectAll: boolean) => void;
}

const nameLink =
  'text-espresso focus-visible:ring-focus-ring rounded-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none';

/** Customers directory: table from `md`, cards below. */
export function CustomersTable({
  items,
  selection,
}: {
  items: readonly AdminCustomerListItem[];
  /** Row checkboxes; omit to hide them. */
  selection?: CustomerSelection | undefined;
}): React.JSX.Element {
  const headerRef = React.useRef<HTMLInputElement>(null);
  const selectedOnPage = selection
    ? items.filter((c) => selection.selectedIds.has(c.id)).length
    : 0;
  const allSelected = items.length > 0 && selectedOnPage === items.length;

  React.useEffect(() => {
    if (headerRef.current) headerRef.current.indeterminate = selectedOnPage > 0 && !allSelected;
  }, [selectedOnPage, allSelected]);

  const rowCheckbox = (c: AdminCustomerListItem) =>
    selection ? (
      <input
        type="checkbox"
        className={checkboxClass}
        checked={selection.selectedIds.has(c.id)}
        onChange={() => selection.onToggle(c.id)}
        aria-label={`Select ${c.name}`}
      />
    ) : null;

  return (
    <>
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full min-w-[900px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-ledger text-espresso border-b text-sm font-semibold">
              {selection ? (
                <th scope="col" className="w-12 py-3.5 pr-2 pl-4">
                  <input
                    ref={headerRef}
                    type="checkbox"
                    className={checkboxClass}
                    checked={allSelected}
                    onChange={() => selection.onTogglePage(!allSelected)}
                    aria-label={
                      allSelected ? 'Deselect all on this page' : 'Select all on this page'
                    }
                  />
                </th>
              ) : null}
              <th scope="col" className={cn('py-3.5 pr-3', selection ? 'pl-2' : 'pl-4')}>
                Customer
              </th>
              <th scope="col" className="px-3 py-3.5">
                District
              </th>
              <th scope="col" className="px-3 py-3.5 text-right">
                Orders
              </th>
              <th scope="col" className="px-3 py-3.5">
                Outcomes
              </th>
              <th scope="col" className="px-3 py-3.5 text-right">
                Total Spent
              </th>
              <th scope="col" className="px-3 py-3.5">
                Last Order
              </th>
              <th scope="col" className="py-3.5 pr-4 pl-3">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-ledger divide-y">
            {items.map((c) => (
              <tr key={c.id} className="hover:bg-linen/60 transition-colors duration-150">
                {selection ? <td className="w-12 py-3 pr-2 pl-4">{rowCheckbox(c)}</td> : null}
                <td className={cn('py-3 pr-3', selection ? 'pl-2' : 'pl-4')}>
                  <Link href={`/customers/${c.id}`} className={nameLink}>
                    {c.name}
                  </Link>
                  <span className="text-walnut mt-0.5 block text-xs tabular-nums">{c.phone}</span>
                </td>
                <td className="text-espresso px-3 py-3">{c.district ?? '—'}</td>
                <td className="text-espresso px-3 py-3 text-right tabular-nums">
                  {c.orders.total}
                </td>
                <td className="px-3 py-3">
                  <CustomerOutcomes orders={c.orders} />
                  <ReturnRateFlag customer={c} />
                </td>
                <td className="text-espresso px-3 py-3 text-right tabular-nums">
                  {formatBdt(c.totalSpent)}
                </td>
                <td className="text-walnut px-3 py-3 whitespace-nowrap tabular-nums">
                  {c.lastOrderAt ? formatListDate(c.lastOrderAt) : '—'}
                </td>
                <td className="py-3 pr-4 pl-3">
                  <CustomerBlockBadge isBlocked={c.isBlocked} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-ledger divide-y md:hidden">
        {items.map((c) => (
          <li key={c.id} className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-3">
              {selection ? (
                <label className="-m-3 flex h-11 w-11 shrink-0 items-center justify-center">
                  {rowCheckbox(c)}
                </label>
              ) : null}
              <div className="min-w-0 flex-1">
                <Link href={`/customers/${c.id}`} className={nameLink}>
                  {c.name}
                </Link>
                <span className="text-walnut mt-0.5 block text-xs tabular-nums">
                  {c.phone}
                  {c.district ? ` · ${c.district}` : ''}
                </span>
              </div>
              <CustomerBlockBadge isBlocked={c.isBlocked} />
            </div>
            <CustomerOutcomes orders={c.orders} />
            <ReturnRateFlag customer={c} />
            <div className="text-walnut flex justify-between text-xs tabular-nums">
              <span>
                {c.orders.total} {c.orders.total === 1 ? 'order' : 'orders'} ·{' '}
                {formatBdt(c.totalSpent)}
              </span>
              <span>{c.lastOrderAt ? formatListDate(c.lastOrderAt) : '—'}</span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
