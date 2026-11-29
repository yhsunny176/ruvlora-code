'use client';

import * as React from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { Drawer } from 'vaul';
import { ShopFilterGroups, type ShopFilterControlsProps } from '@/components/shop/filter-sidebar';
import { cn } from '@/lib/utils';

export interface ShopFilterDrawerProps extends ShopFilterControlsProps {
  activeFilterCount: number;
  totalCount: number;
  className?: string;
}

/**
 * Mobile & tablet (`< lg`) bottom-sheet filter drawer built with `vaul`,
 * reusing `ShopFilterGroups` and isolating scroll via `data-lenis-prevent`.
 */
export function ShopFilterDrawer({
  state,
  brands,
  hasActiveFilters,
  activeFilterCount,
  totalCount,
  onCategoryChange,
  onToggleBrand,
  onTogglePriceRange,
  onToggleSize,
  onGenderChange,
  onToggleConcentration,
  onToggleNote,
  onClearAll,
  className,
}: ShopFilterDrawerProps): React.JSX.Element {
  const [open, setOpen] = React.useState(false);

  return (
    <Drawer.Root open={open} onOpenChange={setOpen}>
      <Drawer.Trigger asChild>
        <button
          type="button"
          data-shop-filter-drawer-trigger="true"
          aria-label={
            activeFilterCount > 0 ? `Open filters, ${activeFilterCount} active` : 'Open filters'
          }
          className={cn(
            'border-hairline bg-surface-elevated text-brand hover:border-accent-gold ease-editorial focus-visible:outline-focus inline-flex h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border px-3.5 font-sans text-[13.5px] font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99] motion-reduce:transition-none lg:hidden',
            className,
          )}
        >
          <SlidersHorizontal aria-hidden="true" className="text-primary h-4 w-4 shrink-0" />
          <span>Filters</span>
          {activeFilterCount > 0 ? (
            <span className="bg-accent-gold inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] leading-none font-semibold text-white tabular-nums">
              {activeFilterCount}
            </span>
          ) : null}
        </button>
      </Drawer.Trigger>

      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-[#17100B]/45 backdrop-blur-[1px]" />
        <Drawer.Content
          data-lenis-prevent="true"
          data-shop-filter-drawer="true"
          className="bg-surface border-hairline fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-[16px] border-t shadow-[0_-12px_32px_rgba(23,16,11,0.16)] focus:outline-none"
        >
          {/* Sheet Drag Handle */}
          <div
            aria-hidden="true"
            className="bg-hairline mx-auto mt-3 mb-1.5 h-1 w-10 rounded-full"
          />

          {/* Sticky Drawer Header */}
          <div className="border-hairline flex items-center justify-between border-b px-5 py-3">
            <div className="flex items-center gap-3">
              <Drawer.Title className="text-brand font-sans text-[17px] font-semibold">
                Filters
              </Drawer.Title>
              <Drawer.Description className="sr-only">
                Refine perfumes by category, brand, BDT price bracket, bottle size, gender,
                concentration, and fragrance notes.
              </Drawer.Description>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="text-badge-discount hover:text-brand ease-editorial focus-visible:outline-focus cursor-pointer rounded-[2px] text-[12.5px] font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Clear All
                </button>
              ) : null}
            </div>

            <Drawer.Close asChild>
              <button
                type="button"
                aria-label="Close filters"
                className="text-primary hover:text-brand focus-visible:outline-focus -mr-2 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </Drawer.Close>
          </div>

          {/* Scrollable Filter Body */}
          <div
            data-lenis-prevent="true"
            className="flex-1 overflow-y-auto overscroll-contain px-5 py-1"
          >
            <ShopFilterGroups
              idPrefix="drawer"
              comfortTouch
              state={state}
              brands={brands}
              onCategoryChange={onCategoryChange}
              onToggleBrand={onToggleBrand}
              onTogglePriceRange={onTogglePriceRange}
              onToggleSize={onToggleSize}
              onGenderChange={onGenderChange}
              onToggleConcentration={onToggleConcentration}
              onToggleNote={onToggleNote}
            />
          </div>

          {/* Sticky Drawer Footer */}
          <div className="border-hairline bg-surface border-t px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <Drawer.Close asChild>
              <button
                type="button"
                className="bg-brand hover:bg-accent-gold ease-editorial focus-visible:outline-focus inline-flex h-[46px] w-full cursor-pointer items-center justify-center rounded-[4px] px-5 font-sans text-[14px] font-medium text-white tabular-nums transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99] motion-reduce:transition-none"
              >
                Show {totalCount} {totalCount === 1 ? 'Perfume' : 'Perfumes'}
              </button>
            </Drawer.Close>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
