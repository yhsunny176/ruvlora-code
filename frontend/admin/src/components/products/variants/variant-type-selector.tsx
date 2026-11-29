'use client';

import * as React from 'react';
import { Droplets, FlaskConical, Package } from 'lucide-react';
import type { ProductVariantType } from '@ruvlora/shared';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { VARIANT_TYPES_ORDER, VARIANT_TYPE_CONFIG } from './variant-types';

export interface VariantTypeSelectorProps {
  selectedType: ProductVariantType;
  countsByType: Record<ProductVariantType, number>;
  disabled?: boolean;
  onSelect: (type: ProductVariantType) => void;
}

function VariantTypeIcon({
  type,
  active,
}: {
  type: ProductVariantType;
  active: boolean;
}): React.JSX.Element {
  const cls = cn('h-4 w-4 shrink-0', active ? 'text-btn-blue' : 'text-walnut');
  switch (type) {
    case 'full_presentation':
      return <Package className={cls} aria-hidden="true" />;
    case 'tester_unit':
      return <FlaskConical className={cls} aria-hidden="true" />;
    case 'decant':
      return <Droplets className={cls} aria-hidden="true" />;
  }
}

export function VariantTypeSelector({
  selectedType,
  countsByType,
  disabled = false,
  onSelect,
}: VariantTypeSelectorProps): React.JSX.Element {
  return (
    <div className="space-y-2">
      <span className="text-espresso text-sm font-medium">Add variant</span>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {VARIANT_TYPES_ORDER.map((type) => {
          const meta = VARIANT_TYPE_CONFIG[type];
          const isSelected = selectedType === type;
          const count = countsByType[type] ?? 0;

          return (
            <button
              key={type}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onSelect(type)}
              className={cn(
                'flex cursor-pointer flex-col justify-between gap-2.5 rounded-lg border p-3.5 text-left transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60',
                isSelected
                  ? 'border-btn-blue bg-amber-wash/50 ring-btn-blue/20 ring-1'
                  : 'border-ledger bg-paper hover:border-strong hover:bg-linen/40',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <VariantTypeIcon type={type} active={isSelected} />
                  <span className="text-espresso text-sm font-semibold">{meta.label}</span>
                </div>
                {count > 0 ? <Badge variant="confirmed">{count} added</Badge> : null}
              </div>
              <p className="text-walnut font-mono text-xs">
                {Math.min(...meta.sizes)}–{Math.max(...meta.sizes)} ml
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
