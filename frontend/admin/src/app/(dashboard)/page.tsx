'use client';

import * as React from 'react';
import {
  ActionStrip,
  KpiCards,
  OrderOverviewPanel,
  ProductStockPanel,
  SalesOverviewPanel,
} from '@/components/dashboard/dashboard-widgets';
import { DashboardOrders } from '@/components/dashboard/recent-orders';

/** Admin home, laid out after ruvlora-design/admin-panel/Dashboard.svg. */
export default function DashboardPage(): React.JSX.Element {
  return (
    <div className="w-full flex-1 bg-white px-4 py-6 pb-28 sm:px-6 lg:pb-10">
      <div className="mx-auto max-w-[1400px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-dash-ink text-2xl font-semibold tracking-tight">Dashboard</h1>
          <ActionStrip />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_316px]">
          <div className="@container min-w-0 space-y-10">
            <KpiCards />
            <DashboardOrders />
          </div>
          <aside className="space-y-8" aria-label="Overview">
            <OrderOverviewPanel />
            <SalesOverviewPanel />
            <ProductStockPanel />
          </aside>
        </div>
      </div>
    </div>
  );
}
