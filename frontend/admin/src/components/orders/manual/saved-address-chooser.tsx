'use client';

import * as React from 'react';
import { MapPin, Plus } from 'lucide-react';
import type { AdminCustomerSuggestion } from '@ruvlora/shared';
import { formatCustomerAddress } from '@/lib/admin-customers-client';
import { cn } from '@/lib/utils';

type SavedAddress = AdminCustomerSuggestion['addresses'][number];

export interface SavedAddressChooserProps {
  addresses: readonly SavedAddress[];
  /** Picked saved address, or null for "a new address". */
  selectedId: string | null;
  onSelect: (address: SavedAddress | null) => void;
}

const option =
  'focus-visible:ring-focus-ring flex w-full cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 text-left text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none';

/** The picked customer's saved addresses as choices, plus "New address". */
export function SavedAddressChooser({
  addresses,
  selectedId,
  onSelect,
}: SavedAddressChooserProps): React.JSX.Element {
  return (
    <fieldset className="space-y-2">
      <legend className="text-espresso mb-1.5 text-sm font-medium">Saved addresses</legend>
      <div role="radiogroup" aria-label="Saved addresses" className="grid gap-2 sm:grid-cols-2">
        {addresses.map((a) => {
          const selected = a.id === selectedId;
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(a)}
              className={cn(
                option,
                selected
                  ? 'border-btn-purple bg-linen'
                  : 'border-strong bg-paper hover:bg-linen/60',
              )}
            >
              <MapPin className="text-muted mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className="text-espresso block font-medium">
                  {a.label ?? (a.isDefault ? 'Default' : 'Address')}
                  {a.label && a.isDefault ? (
                    <span className="text-walnut font-normal"> · Default</span>
                  ) : null}
                </span>
                <span className="text-walnut block break-words">{formatCustomerAddress(a)}</span>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={selectedId === null}
          onClick={() => onSelect(null)}
          className={cn(
            option,
            'items-center',
            selectedId === null
              ? 'border-btn-purple bg-linen'
              : 'border-strong bg-paper hover:bg-linen/60',
          )}
        >
          <Plus className="text-muted h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="text-espresso font-medium">New address</span>
        </button>
      </div>
      <p className="text-walnut text-xs">
        A new address is saved to the customer when the order is placed.
      </p>
    </fieldset>
  );
}
