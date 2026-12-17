'use client';

import * as React from 'react';
import type { ProductVariantType } from '@ruvlora/shared';
import type { VariantTypeOption } from '@/lib/variant-view';
import { cn } from '@/lib/utils';

export interface VariantTypeTabsProps {
  types: readonly VariantTypeOption[];
  selectedType: ProductVariantType;
  onSelect: (type: ProductVariantType) => void;
}

/** Segmented Full Presentation / Tester Unit / Decant control; hidden for single-type products. */
export function VariantTypeTabs({
  types,
  selectedType,
  onSelect,
}: VariantTypeTabsProps): React.JSX.Element | null {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  if (types.length < 2) return null;

  // Radio-group keys: arrows move and select (wrapping), Home/End jump to the ends.
  const handleKeyDown = (event: React.KeyboardEvent, index: number): void => {
    const last = types.length - 1;
    const next =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    onSelect(types[next]!.type);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label="Select product type"
      data-variant-type-tabs="true"
      className="border-input-border bg-surface-elevated mt-8 flex w-full rounded-[4px] border p-1"
    >
      {types.map((option, index) => {
        const isSelected = option.type === selectedType;
        return (
          <button
            key={option.type}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={option.label}
            tabIndex={isSelected ? 0 : -1}
            data-variant-type={option.type}
            onClick={() => onSelect(option.type)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'ease-editorial focus-visible:outline-focus inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center rounded-[3px] px-2 font-sans text-[13px] font-medium whitespace-nowrap transition-[background-color,color] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:text-[13.5px]',
              isSelected ? 'bg-brand text-white' : 'text-brand hover:bg-surface-subtle',
            )}
          >
            <span aria-hidden="true" className="max-[359px]:hidden">
              {option.label}
            </span>
            <span aria-hidden="true" className="min-[360px]:hidden">
              {option.shortLabel}
            </span>
          </button>
        );
      })}
    </div>
  );
}
