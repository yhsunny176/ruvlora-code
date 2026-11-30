import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PhoneCall,
  Plus,
  Search,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
    <div className="flex flex-1 flex-col">
      {/* Top Header Bar */}
      <header className="border-ledger bg-paper flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <h1 className="text-espresso text-lg font-semibold tracking-tight sm:text-xl">
            COD Operations &amp; Dispatch Desk
          </h1>
          <Badge
            variant="neutral"
            title="Live stats connect in Phase 5.4; catalog management is live"
          >
            Synthetic preview data
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-52 sm:w-64">
            <Search className="text-muted pointer-events-none absolute top-2.5 left-2.5 h-4 w-4" />
            <Input
              type="search"
              aria-label="Search order number, customer phone, or SKU"
              placeholder="RL-2026..., +8801..., or SKU"
              className="pl-8 font-mono text-xs"
            />
          </div>
          <Link href="/products/new">
            <Button variant="outline" size="md">
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </Button>
          </Link>
          <Link href="/orders?status=pending">
            <Button variant="primary" size="md">
              <PhoneCall className="h-4 w-4" />
              <span>Pending Confirmation (3)</span>
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-6 p-4 sm:p-6">
        {/* COD Call Verification & Dispatch Strip */}
        <section
          aria-label="Immediate operational actions"
          className="border-strong bg-paper shadow-sheet overflow-hidden rounded-lg border"
        >
          <div className="border-ledger bg-linen flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
            <h2 className="text-espresso text-sm font-semibold">
              Live Verification &amp; Fulfillment Gate
            </h2>
            <span className="text-walnut font-mono text-xs">
              Asia/Dhaka · Cash on Delivery Only (BDT)
            </span>
          </div>

          <div className="divide-ledger grid grid-cols-1 divide-y md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="flex flex-col justify-between gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-espresso text-sm font-semibold">
                    Pending Phone Verification
                  </h3>
                  <p className="text-walnut mt-1 text-xs">
                    3 COD orders awaiting customer confirmation call
                  </p>
                </div>
                <Badge variant="pending">
                  <Clock className="h-3.5 w-3.5" />
                  Oldest 18h
                </Badge>
              </div>
              <div className="border-ledger flex items-center justify-between border-t pt-3 text-xs">
                <span className="text-espresso font-mono font-medium">
                  Collect: {formatBdt(38880)}
                </span>
                <Link
                  href="/orders?status=pending"
                  className="text-amber font-semibold hover:underline"
                >
                  Open Pending Confirmation →
                </Link>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-espresso text-sm font-semibold">
                    Confirmed &amp; Ready to Pack
                  </h3>
                  <p className="text-walnut mt-1 text-xs">
                    1 verified order ready for A4 / 80mm slip &amp; courier handoff
                  </p>
                </div>
                <Badge variant="confirmed">
                  <Truck className="h-3.5 w-3.5" />1 ready
                </Badge>
              </div>
              <div className="border-ledger flex items-center justify-between border-t pt-3 text-xs">
                <span className="text-espresso font-mono font-medium">
                  Collect: {formatBdt(22150)}
                </span>
                <Link
                  href="/orders?status=confirmed"
                  className="text-espresso font-semibold hover:underline"
                >
                  Print &amp; Dispatch →
                </Link>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-espresso text-sm font-semibold">Low-Stock Perfume SKUs</h3>
                  <p className="text-walnut mt-1 text-xs">
                    2 variants below threshold (atomic FOR UPDATE lock active)
                  </p>
                </div>
                <Badge variant="danger">
                  <AlertTriangle className="h-3.5 w-3.5" />2 SKUs
                </Badge>
              </div>
              <div className="border-ledger flex items-center justify-between border-t pt-3 text-xs">
                <span className="text-walnut font-mono">DIOR-SAV-EDP-100 (2 left)</span>
                <Link href="/inventory" className="text-espresso font-semibold hover:underline">
                  Adjust Stock →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* COD Order Verification Ledger */}
        <section
          aria-label="Recent COD orders requiring action"
          className="border-strong bg-paper shadow-sheet overflow-hidden rounded-lg border"
        >
          <div className="border-ledger flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-espresso text-base font-semibold">
                COD Order Verification Ledger
              </h2>
              <Badge variant="code">Synthetic Sample</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="pending">Pending (3)</Badge>
              <Badge variant="confirmed">Confirmed (1)</Badge>
              <Badge variant="neutral">Inside Dhaka: ৳80</Badge>
              <Badge variant="neutral">Sub-Dhaka: ৳120</Badge>
              <Badge variant="neutral">Outside Dhaka: ৳150</Badge>
            </div>
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-ledger bg-linen text-walnut border-b text-xs font-semibold">
                  <th className="px-4 py-2.5">Order &amp; Placed</th>
                  <th className="px-4 py-2.5">Customer &amp; Tap-to-Call</th>
                  <th className="px-4 py-2.5">Delivery Zone</th>
                  <th className="px-4 py-2.5">Fragrance Variant &amp; SKU</th>
                  <th className="px-4 py-2.5 text-right">COD Total (BDT)</th>
                  <th className="px-4 py-2.5">Verification Status</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-ledger divide-y">
                {SYNTHETIC_QUEUE_ORDERS.map((order) => {
                  const phone = formatBdPhone(order.customerPhone);
                  return (
                    <tr key={order.id} className="hover:bg-canvas transition-colors duration-150">
                      <td className="px-4 py-3 align-top">
                        <Link
                          href={`/orders/${order.id}`}
                          className="text-espresso font-mono text-xs font-semibold hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                        <div className="text-muted mt-0.5 text-xs">
                          <time dateTime={order.placedIso} title={order.placedIso}>
                            {order.placedAgo}
                          </time>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="text-espresso font-medium">{order.customerName}</div>
                        <a
                          href={phone.telHref}
                          className="text-amber mt-0.5 inline-flex items-center gap-1 font-mono text-xs font-medium hover:underline"
                        >
                          <PhoneCall className="h-3 w-3" />
                          {phone.display}
                        </a>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="text-espresso text-xs font-medium">{order.city}</div>
                        <div className="text-muted mt-0.5 text-xs">{order.zone}</div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="text-espresso text-xs font-medium">{order.itemSummary}</div>
                        <div className="mt-1">
                          <Badge variant="code">{order.sku}</Badge>
                        </div>
                      </td>
                      <td className="text-espresso px-4 py-3 text-right align-top font-mono font-semibold">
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

          {/* Mobile Card List */}
          <div className="divide-ledger divide-y md:hidden">
            {SYNTHETIC_QUEUE_ORDERS.map((order) => {
              const phone = formatBdPhone(order.customerPhone);
              return (
                <div key={order.id} className="space-y-2.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/orders/${order.id}`}
                      className="text-espresso font-mono text-xs font-semibold underline"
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
                      <div className="text-espresso text-sm font-semibold">
                        {order.customerName}
                      </div>
                      <div className="text-walnut text-xs">
                        {order.city} ({order.zone})
                      </div>
                    </div>
                    <div className="text-espresso font-mono text-sm font-bold">
                      {formatBdt(order.totalBdt)}
                    </div>
                  </div>
                  <div className="text-walnut flex items-center justify-between gap-2 text-xs">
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
  );
}
