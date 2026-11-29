'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { FragranceConcentrationEnum, GenderEnum } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { listBrands } from '@/lib/admin-products-client';

export interface ProductListFilters {
  brandId?: string;
  concentration?: string;
  gender?: string;
}

const GENDER_LABELS: Record<string, string> = { unisex: 'Unisex', male: 'Men', female: 'Women' };

export function countActiveFilters(filters: ProductListFilters): number {
  return Object.values(filters).filter(Boolean).length;
}

export interface ProductFilterPanelProps {
  id: string;
  filters: ProductListFilters;
  onChange: (next: ProductListFilters) => void;
}

export function ProductFilterPanel({
  id,
  filters,
  onChange,
}: ProductFilterPanelProps): React.JSX.Element {
  const brandsQuery = useQuery({
    queryKey: ['admin', 'brands'],
    queryFn: listBrands,
    staleTime: 60_000,
  });
  const set = (key: keyof ProductListFilters, value: string): void =>
    onChange({ ...filters, [key]: value || undefined });

  return (
    <div
      id={id}
      className="border-strong bg-paper grid gap-3 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,14rem))_auto] lg:items-end"
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-brand`}>Brand</Label>
        <Select
          id={`${id}-brand`}
          value={filters.brandId ?? ''}
          onChange={(e) => set('brandId', e.target.value)}
        >
          <option value="">All brands</option>
          {(brandsQuery.data ?? []).map((brand) => (
            <option key={brand.id} value={brand.id}>
              {brand.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-concentration`}>Concentration</Label>
        <Select
          id={`${id}-concentration`}
          value={filters.concentration ?? ''}
          onChange={(e) => set('concentration', e.target.value)}
        >
          <option value="">All concentrations</option>
          {FragranceConcentrationEnum.options.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-gender`}>Gender</Label>
        <Select
          id={`${id}-gender`}
          value={filters.gender ?? ''}
          onChange={(e) => set('gender', e.target.value)}
        >
          <option value="">All</option>
          {GenderEnum.options.map((value) => (
            <option key={value} value={value}>
              {GENDER_LABELS[value] ?? value}
            </option>
          ))}
        </Select>
      </div>
      <Button
        variant="ghost"
        size="md"
        disabled={countActiveFilters(filters) === 0}
        onClick={() => onChange({})}
        className="justify-self-start"
      >
        Clear filters
      </Button>
    </div>
  );
}
