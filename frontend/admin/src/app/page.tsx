import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  LayoutDashboard,
  Package,
  PhoneCall,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdminLogoutButton } from '@/components/auth/admin-logout-controls';
import { formatBdPhone, formatBdt } from '@/lib/utils';

interface SyntheticPendingOrder {
  id: string;
  orderNumber: string;
  placedAgo: string;
  placedIso: string;
  customerName: string;
  customerPhone: string;
  city: string;
  zone: 'Inside Dhaka' | 'Sub-Dhaka' | 'Outside Dhaka';
  itemSummary: string;
  sku: string;
  totalBdt: number;
  status: 'pending' | 'confirmed' | 'shipped';
  callAttempts: number;
  flag?: string;
}

const SYNTHETIC_QUEUE_ORDERS: SyntheticPendingOrder[] = [
  {
    id: 'ord-101',
    orderNumber: 'RL-20261123-0041',
    placedAgo: '18h ago',
    placedIso: '2026-11-23T01:10:00+06:00',
    customerName: 'Tanvir Ahmed',
    customerPhone: '+8801712345678',
    city: 'Dhanmondi, Dhaka',
    zone: 'Inside Dhaka',
    itemSummary: 'Dior Sauvage EDP · 100 ml',
    sku: 'DIOR-SAV-EDP-100',
    totalBdt: 16580,
    status: 'pending',
    callAttempts: 1,
    flag: 'Retry call needed',
  },
  {
    id: 'ord-102',
    orderNumber: 'RL-20261123-0044',
    placedAgo: '42m ago',
    placedIso: '2026-11-23T18:35:00+06:00',
    customerName: 'Nusrat Jahan',
    customerPhone: '+8801819876543',
    city: 'Uttara Sector 7, Dhaka',
    zone: 'Inside Dhaka',
    itemSummary: 'Chanel Coco Mademoiselle EDP · 50 ml',
    sku: 'CHNL-CCM-EDP-050',
    totalBdt: 14980,
    status: 'pending',
    callAttempts: 0,
  },
  {
    id: 'ord-103',
    orderNumber: 'RL-20261123-0045',
    placedAgo: '19m ago',
    placedIso: '2026-11-23T18:58:00+06:00',
    customerName: 'Mahmudul Hasan',
    customerPhone: '+8801911223344',
    city: 'Savar, Dhaka',
    zone: 'Sub-Dhaka',
    itemSummary: 'Lattafa Khamrah EDP · 100 ml (×2)',
    sku: 'LTF-KHM-EDP-100',
    totalBdt: 7320,
    status: 'pending',
    callAttempts: 0,
    flag: 'Duplicate check',
  },
  {
    id: 'ord-104',
    orderNumber: 'RL-20261123-0039',
    placedAgo: '2h ago',
    placedIso: '2026-11-23T17:15:00+06:00',
    customerName: 'Farhana Karim',
    customerPhone: '+8801615556677',
    city: 'Agrabad, Chattogram',
    zone: 'Outside Dhaka',
    itemSummary: 'Byredo Gypsy Water EDP · 50 ml',
    sku: 'BYR-GYP-EDP-050',
    totalBdt: 22150,
    status: 'confirmed',
    callAttempts: 1,
  },
];

export default function AdminShellOverviewPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-surface-canvas)] text-[var(--color-ink-espresso)] lg:flex-row">
      {/* Desktop Left Navigation Rail (248px warm linen) */}
      <aside
        aria-label="Admin primary navigation"
        className="hidden border-r border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)] lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col"
      >
        <div className="flex items-center justify-between border-b border-[var(--color-border-ledger)] px-5 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 focus-visible:rounded-[var(--radius-sm)]"
          >
            {/* Official Ruvlora Brand Asset */}
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={148}
              height={32}
              className="h-8 w-auto"
            />
          </Link>
          <Badge variant="code">OPS</Badge>
        </div>

        <nav className="flex-1 space-y-5 px-3 py-4 text-sm">
          <div className="space-y-1">
            <Link
              href="/"
              aria-current="page"
              className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface-paper)] px-3 py-2 font-semibold text-[var(--color-ink-espresso)] shadow-[var(--shadow-sheet)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <LayoutDashboard className="h-4 w-4 text-[var(--color-accent-amber)]" />
                Dashboard
              </span>
            </Link>
          </div>

          <div className="space-y-1">
            <div className="px-3 pb-1 text-xs font-semibold text-[var(--color-ink-muted)]">
              Sales &amp; COD Verification
            </div>
            <Link
              href="/orders"
              className="flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2 font-medium text-[var(--color-ink-walnut)] hover:bg-[var(--color-surface-paper)] hover:text-[var(--color-ink-espresso)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <FileSpreadsheet className="h-4 w-4" />
                Orders
              </span>
              <Badge variant="pending">3 pending</Badge>
            </Link>
            <Link
              href="/orders/queue"
              className="flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2 font-medium text-[var(--color-ink-walnut)] hover:bg-[var(--color-surface-paper)] hover:text-[var(--color-ink-espresso)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <PhoneCall className="h-4 w-4 text-[var(--color-accent-amber)]" />
                Call Queue
              </span>
              <span className="font-mono text-xs font-semibold text-[var(--color-status-warning-ink)]">
                18h
              </span>
            </Link>
            <Link
              href="/customers"
              className="flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2 font-medium text-[var(--color-ink-walnut)] hover:bg-[var(--color-surface-paper)] hover:text-[var(--color-ink-espresso)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Users className="h-4 w-4" />
                Customers &amp; Blocklist
              </span>
            </Link>
          </div>

          <div className="space-y-1">
            <div className="px-3 pb-1 text-xs font-semibold text-[var(--color-ink-muted)]">
              Fragrance Catalog
            </div>
            <Link
              href="/products"
              className="flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2 font-medium text-[var(--color-ink-walnut)] hover:bg-[var(--color-surface-paper)] hover:text-[var(--color-ink-espresso)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Sparkles className="h-4 w-4" />
                Products &amp; Variants
              </span>
            </Link>
            <Link
              href="/catalog/brands"
              className="flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2 font-medium text-[var(--color-ink-walnut)] hover:bg-[var(--color-surface-paper)] hover:text-[var(--color-ink-espresso)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Package className="h-4 w-4" />
                Brands &amp; Notes
              </span>
            </Link>
            <Link
              href="/inventory"
              className="flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2 font-medium text-[var(--color-ink-walnut)] hover:bg-[var(--color-surface-paper)] hover:text-[var(--color-ink-espresso)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-[var(--color-status-warning-ink)]" />
                Inventory Ledger
              </span>
              <Badge variant="danger">2 low</Badge>
            </Link>
          </div>

          <div className="space-y-1">
            <div className="px-3 pb-1 text-xs font-semibold text-[var(--color-ink-muted)]">
              System (Owner)
            </div>
            <Link
              href="/settings"
              className="flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2 font-medium text-[var(--color-ink-walnut)] hover:bg-[var(--color-surface-paper)] hover:text-[var(--color-ink-espresso)]"
            >
              <span className="inline-flex items-center gap-2.5">
                <Settings className="h-4 w-4" />
                Zones, SEO &amp; Redirects
              </span>
            </Link>
          </div>
        </nav>

        <div className="space-y-2.5 border-t border-[var(--color-border-ledger)] p-4">
          <Link
            href="/account"
            className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-paper)] px-3 py-2.5 text-xs hover:border-[var(--color-border-strong)]"
          >
            <div>
              <div className="font-semibold text-[var(--color-ink-espresso)]">Owner Session</div>
              <div className="text-[var(--color-ink-muted)]">TOTP MFA Verified</div>
            </div>
            <UserCheck className="h-4 w-4 text-[var(--color-status-success-ink)]" />
          </Link>
          <AdminLogoutButton />
        </div>
      </aside>

      {/* Main Operational Workspace */}
      <div className="flex flex-1 flex-col pb-16 lg:pb-0">
        {/* Top Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-ledger)] bg-[var(--color-surface-paper)] px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={126}
              height={27}
              className="h-7 w-auto lg:hidden"
            />
            <h1 className="text-lg font-semibold tracking-tight text-[var(--color-ink-espresso)] sm:text-xl">
              COD Operations &amp; Dispatch Desk
            </h1>
            <Badge
              variant="neutral"
              title="Demonstration data shown while API endpoints connect in Tasks 4.1b–4.2"
            >
              Synthetic preview data
            </Badge>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative w-56 sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-[var(--color-ink-muted)]" />
              <Input
                type="search"
                aria-label="Search order number, customer phone, or SKU"
                placeholder="RL-2026..., +8801..., or SKU"
                className="pl-8 font-mono text-xs"
              />
            </div>
            <Link href="/orders/queue">
              <Button variant="primary" size="md">
                <PhoneCall className="h-4 w-4" />
                <span>Start Call Queue (3)</span>
              </Button>
            </Link>
            <AdminLogoutButton className="lg:hidden" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-6 p-4 sm:p-6">
          {/* Signature Component: COD Call Verification & Dispatch Strip */}
          <section
            aria-label="Immediate operational actions"
            className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface-paper)] shadow-[var(--shadow-sheet)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)] px-4 py-2.5">
              <h2 className="text-sm font-semibold text-[var(--color-ink-espresso)]">
                Live Verification &amp; Fulfillment Gate
              </h2>
              <span className="font-mono text-xs text-[var(--color-ink-walnut)]">
                Asia/Dhaka · Cash on Delivery Only (BDT)
              </span>
            </div>

            <div className="grid grid-cols-1 divide-y divide-[var(--color-border-ledger)] md:grid-cols-3 md:divide-x md:divide-y-0">
              {/* Gate 1: Pending to Call */}
              <div className="flex flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-ink-espresso)]">
                      Pending Phone Verification
                    </h3>
                    <p className="mt-1 text-xs text-[var(--color-ink-walnut)]">
                      3 COD orders awaiting customer confirmation call
                    </p>
                  </div>
                  <Badge variant="pending">
                    <Clock className="h-3.5 w-3.5" />
                    Oldest 18h
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--color-border-ledger)] pt-3 text-xs">
                  <span className="font-mono font-medium text-[var(--color-ink-espresso)]">
                    Collect: {formatBdt(38880)}
                  </span>
                  <Link
                    href="/orders/queue"
                    className="font-semibold text-[var(--color-accent-amber)] hover:underline"
                  >
                    Open Call Queue →
                  </Link>
                </div>
              </div>

              {/* Gate 2: Confirmed Awaiting Courier */}
              <div className="flex flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-ink-espresso)]">
                      Confirmed &amp; Ready to Pack
                    </h3>
                    <p className="mt-1 text-xs text-[var(--color-ink-walnut)]">
                      1 verified order ready for A4 / 80mm slip &amp; courier handoff
                    </p>
                  </div>
                  <Badge variant="confirmed">
                    <Truck className="h-3.5 w-3.5" />1 ready
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--color-border-ledger)] pt-3 text-xs">
                  <span className="font-mono font-medium text-[var(--color-ink-espresso)]">
                    Collect: {formatBdt(22150)}
                  </span>
                  <Link
                    href="/orders?status=confirmed"
                    className="font-semibold text-[var(--color-ink-espresso)] hover:underline"
                  >
                    Print &amp; Dispatch →
                  </Link>
                </div>
              </div>

              {/* Gate 3: Low Stock Variants */}
              <div className="flex flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-ink-espresso)]">
                      Low-Stock Perfume SKUs
                    </h3>
                    <p className="mt-1 text-xs text-[var(--color-ink-walnut)]">
                      2 variants below threshold (atomic FOR UPDATE lock active)
                    </p>
                  </div>
                  <Badge variant="danger">
                    <AlertTriangle className="h-3.5 w-3.5" />2 SKUs
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--color-border-ledger)] pt-3 text-xs">
                  <span className="font-mono text-[var(--color-ink-walnut)]">
                    DIOR-SAV-EDP-100 (2 left)
                  </span>
                  <Link
                    href="/inventory"
                    className="font-semibold text-[var(--color-ink-espresso)] hover:underline"
                  >
                    Adjust Stock →
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* Pending COD Verification Queue Table (Desktop) & Card List (Mobile 360px) */}
          <section
            aria-label="Recent COD orders requiring action"
            className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface-paper)] shadow-[var(--shadow-sheet)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-ledger)] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-[var(--color-ink-espresso)]">
                  COD Order Verification Ledger
                </h2>
                <Badge variant="code">Synthetic Sample</Badge>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge variant="pending">Pending (3)</Badge>
                <Badge variant="confirmed">Confirmed (1)</Badge>
                <Badge variant="neutral">Inside Dhaka: ৳80</Badge>
                <Badge variant="neutral">Sub-Dhaka: ৳120</Badge>
                <Badge variant="neutral">Outside Dhaka: ৳150</Badge>
              </div>
            </div>

            {/* Desktop Ruled Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)] text-xs font-semibold text-[var(--color-ink-walnut)]">
                    <th className="px-4 py-2.5">Order &amp; Placed</th>
                    <th className="px-4 py-2.5">Customer &amp; Tap-to-Call</th>
                    <th className="px-4 py-2.5">Delivery Zone</th>
                    <th className="px-4 py-2.5">Fragrance Variant &amp; SKU</th>
                    <th className="px-4 py-2.5 text-right">COD Total (BDT)</th>
                    <th className="px-4 py-2.5">Verification Status</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border-ledger)]">
                  {SYNTHETIC_QUEUE_ORDERS.map((order) => {
                    const phone = formatBdPhone(order.customerPhone);
                    return (
                      <tr
                        key={order.id}
                        className="transition-colors duration-150 hover:bg-[var(--color-surface-canvas)]"
                      >
                        <td className="px-4 py-3 align-top">
                          <Link
                            href={`/orders/${order.id}`}
                            className="font-mono text-xs font-semibold text-[var(--color-ink-espresso)] hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                          <div className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                            <time dateTime={order.placedIso} title={order.placedIso}>
                              {order.placedAgo}
                            </time>
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-medium text-[var(--color-ink-espresso)]">
                            {order.customerName}
                          </div>
                          <a
                            href={phone.telHref}
                            className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs font-medium text-[var(--color-accent-amber)] hover:underline"
                          >
                            <PhoneCall className="h-3 w-3" />
                            {phone.display}
                          </a>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="text-xs font-medium text-[var(--color-ink-espresso)]">
                            {order.city}
                          </div>
                          <div className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                            {order.zone}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="text-xs font-medium text-[var(--color-ink-espresso)]">
                            {order.itemSummary}
                          </div>
                          <div className="mt-1">
                            <Badge variant="code">{order.sku}</Badge>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right align-top font-mono font-semibold text-[var(--color-ink-espresso)]">
                          {formatBdt(order.totalBdt)}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-col items-start gap-1">
                            {order.status === 'pending' ? (
                              <Badge variant="pending">
                                <Clock className="h-3 w-3" />
                                Pending ({order.callAttempts} calls)
                              </Badge>
                            ) : (
                              <Badge variant="confirmed">
                                <CheckCircle2 className="h-3 w-3" />
                                Confirmed
                              </Badge>
                            )}
                            {order.flag ? (
                              <Badge variant="danger">
                                <ShieldAlert className="h-3 w-3" />
                                {order.flag}
                              </Badge>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right align-top">
                          <div className="inline-flex items-center gap-1.5">
                            <a href={phone.telHref}>
                              <Button variant="outline" size="sm">
                                <PhoneCall className="h-3.5 w-3.5" />
                                Call
                              </Button>
                            </a>
                            <Link href={`/orders/${order.id}`}>
                              <Button
                                variant={order.status === 'pending' ? 'primary' : 'espresso'}
                                size="sm"
                              >
                                {order.status === 'pending' ? 'Verify' : 'Packing Slip'}
                              </Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (360px Phone COD Verification Layout) */}
            <div className="divide-y divide-[var(--color-border-ledger)] md:hidden">
              {SYNTHETIC_QUEUE_ORDERS.map((order) => {
                const phone = formatBdPhone(order.customerPhone);
                return (
                  <div key={order.id} className="space-y-2.5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/orders/${order.id}`}
                        className="font-mono text-xs font-semibold text-[var(--color-ink-espresso)] underline"
                      >
                        {order.orderNumber}
                      </Link>
                      {order.status === 'pending' ? (
                        <Badge variant="pending">
                          <Clock className="h-3 w-3" />
                          Pending · {order.placedAgo}
                        </Badge>
                      ) : (
                        <Badge variant="confirmed">
                          <CheckCircle2 className="h-3 w-3" />
                          Confirmed
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[var(--color-ink-espresso)]">
                          {order.customerName}
                        </div>
                        <div className="text-xs text-[var(--color-ink-walnut)]">
                          {order.city} ({order.zone})
                        </div>
                      </div>
                      <div className="font-mono text-sm font-bold text-[var(--color-ink-espresso)]">
                        {formatBdt(order.totalBdt)}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-ink-walnut)]">
                      <span>{order.itemSummary}</span>
                      <Badge variant="code">{order.sku}</Badge>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <a href={phone.telHref} className="flex-1">
                        <Button variant="outline" size="sm" className="w-full">
                          <PhoneCall className="h-3.5 w-3.5" />
                          {phone.display}
                        </Button>
                      </a>
                      <Link href={`/orders/${order.id}`}>
                        <Button variant="primary" size="sm">
                          Verify
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      </div>

      {/* Mobile Persistent Bottom Bar (SPEC-admin-pages §2: Dashboard · Orders · Queue · More) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--color-border-strong)] bg-[var(--color-surface-paper)] px-2 py-2 lg:hidden"
      >
        <Link
          href="/"
          aria-current="page"
          className="flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-semibold text-[var(--color-ink-espresso)]"
        >
          <LayoutDashboard className="h-4 w-4 text-[var(--color-accent-amber)]" />
          <span>Dashboard</span>
        </Link>
        <Link
          href="/orders"
          className="flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium text-[var(--color-ink-walnut)]"
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span>Orders</span>
        </Link>
        <Link
          href="/orders/queue"
          className="flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium text-[var(--color-ink-walnut)]"
        >
          <PhoneCall className="h-4 w-4 text-[var(--color-accent-amber)]" />
          <span>Queue (3)</span>
        </Link>
        <Link
          href="/account"
          className="flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium text-[var(--color-ink-walnut)]"
        >
          <Settings className="h-4 w-4" />
          <span>More</span>
        </Link>
      </nav>
    </div>
  );
}
