'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { OrderSourceEnum, type AdminOrderSort, type OrderSource } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  listAdminDeliveryZones,
  ORDER_RISK_FILTERS,
  type OrderRiskFilter,
} from '@/lib/admin-orders-client';
import { ORDER_SOURCE_LABELS } from '@/lib/order-list-format';

/** Filters in the panel (status and search live in the toolbar). */
export interface OrderPanelFilters {
  from?: string | undefined;
  to?: string | undefined;
  zoneId?: string | undefined;
  source?: OrderSource | undefined;
  risk?: OrderRiskFilter | undefined;
  sort?: AdminOrderSort | undefined;
}

const RISK_LABELS: Record<OrderRiskFilter, string> = {
  high: 'High',
  medium: 'Medium',
  safe: 'Safe',
  new: 'New',
  unchecked: 'Not checked',
};

const SORT_LABELS: Record<AdminOrderSort, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  total_desc: 'Highest total',
  total_asc: 'Lowest total',
};

export function countPanelFilters(filters: OrderPanelFilters): number {
  const set = [filters.from, filters.to, filters.zoneId, filters.source, filters.risk].filter(
    Boolean,
  ).length;
  return set + (filters.sort && filters.sort !== 'newest' ? 1 : 0);
}

export interface OrderFilterPanelProps {
  id: string;
  filters: OrderPanelFilters;
  onChange: (next: OrderPanelFilters) => void;
}

export function OrderFilterPanel({
  id,
  filters,
  onChange,
}: OrderFilterPanelProps): React.JSX.Element {
  const zonesQuery = useQuery({
    queryKey: ['admin', 'delivery-zones'],
    queryFn: listAdminDeliveryZones,
    staleTime: 5 * 60_000,
  });
  const set = (key: keyof OrderPanelFilters, value: string): void =>
    onChange({ ...filters, [key]: value || undefined });

  return (
    <div
      id={id}
      className="border-strong bg-paper grid gap-3 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-[repeat(6,minmax(0,10rem))_auto] lg:items-end"
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-from`}>From</Label>
        <Input
          id={`${id}-from`}
          type="date"
          value={filters.from ?? ''}
          max={filters.to}
          onChange={(e) => set('from', e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-to`}>To</Label>
        <Input
          id={`${id}-to`}
          type="date"
          value={filters.to ?? ''}
          min={filters.from}
          onChange={(e) => set('to', e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-zone`}>Shipping</Label>
        <Select
          id={`${id}-zone`}
          value={filters.zoneId ?? ''}
          onChange={(e) => set('zoneId', e.target.value)}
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
          value={filters.source ?? ''}
          onChange={(e) => set('source', e.target.value)}
        >
          <option value="">All sources</option>
          {OrderSourceEnum.options.map((source) => (
            <option key={source} value={source}>
              {ORDER_SOURCE_LABELS[source]}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-risk`}>Risk</Label>
        <Select
          id={`${id}-risk`}
          value={filters.risk ?? ''}
          onChange={(e) => set('risk', e.target.value)}
        >
          <option value="">All</option>
          {ORDER_RISK_FILTERS.map((risk) => (
            <option key={risk} value={risk}>
              {RISK_LABELS[risk]}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-sort`}>Sort</Label>
        <Select
          id={`${id}-sort`}
          value={filters.sort ?? 'newest'}
          onChange={(e) => set('sort', e.target.value === 'newest' ? '' : e.target.value)}
        >
          {(Object.keys(SORT_LABELS) as AdminOrderSort[]).map((sort) => (
            <option key={sort} value={sort}>
              {SORT_LABELS[sort]}
            </option>
          ))}
        </Select>
      </div>
      <Button
        variant="ghost"
        size="md"
        disabled={countPanelFilters(filters) === 0}
        onClick={() => onChange({})}
        className="justify-self-start"
      >
        Clear filters
      </Button>
    </div>
  );
}
