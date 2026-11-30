'use client';

import * as React from 'react';
import { Check, ChevronDown, ChevronLeft } from 'lucide-react';
import {
  INITIAL_VISIBLE_BRANDS_COUNT,
  SHOP_CATEGORIES,
  SHOP_CONCENTRATIONS,
  SHOP_GENDERS,
  SHOP_NOTE_FAMILIES,
  SHOP_PRICE_RANGES,
  SHOP_SIZES_ML,
  type ShopCategory,
  type ShopGenderFilter,
  type ShopQueryState,
} from '@/lib/search-params';
import type { ShopBrandOption } from '@/lib/shop-query';
import { cn } from '@/lib/utils';

export interface ShopFilterControlsProps {
  state: ShopQueryState;
  /** Brands that have published products (from the API). */
  brands: readonly ShopBrandOption[];
  hasActiveFilters: boolean;
  onCategoryChange: (category: ShopCategory) => void;
  onToggleBrand: (slug: string) => void;
  onTogglePriceRange: (rangeId: string) => void;
  onToggleSize: (sizeMl: number) => void;
  onGenderChange: (gender: ShopGenderFilter) => void;
  onToggleConcentration: (concentration: string) => void;
  onToggleNote: (note: string) => void;
  onClearAll: () => void;
}

export interface ShopFilterGroupsProps extends Omit<
  ShopFilterControlsProps,
  'hasActiveFilters' | 'onClearAll'
> {
  idPrefix: string;
  comfortTouch?: boolean;
}

export interface ShopFilterSidebarProps extends ShopFilterControlsProps {
  className?: string;
}

interface FilterCheckboxRowProps {
  id: string;
  label: string;
  checked: boolean;
  comfortTouch?: boolean;
  onChange: () => void;
}

function FilterCheckboxRow({
  id,
  label,
  checked,
  comfortTouch = false,
  onChange,
}: FilterCheckboxRowProps): React.JSX.Element {
  return (
    <label
      htmlFor={id}
      className={cn(
        'group flex cursor-pointer items-center gap-2.5 text-[13px] leading-[1.4] select-none',
        comfortTouch ? 'min-h-[42px] py-1.5 text-[14px]' : 'py-1',
      )}
    >
      <input id={id} type="checkbox" checked={checked} onChange={onChange} className="sr-only" />
      <span
        aria-hidden="true"
        className={cn(
          'ease-editorial group-focus-within:ring-focus/40 flex shrink-0 items-center justify-center rounded-[3px] border transition-[background-color,border-color] duration-[200ms] group-focus-within:ring-2',
          comfortTouch ? 'h-[18px] w-[18px]' : 'h-[15px] w-[15px]',
          checked
            ? 'border-accent-gold bg-accent-gold text-white'
            : 'border-input-border bg-surface-elevated group-hover:border-accent-gold text-transparent',
        )}
      >
        <Check className={cn('stroke-[2.5]', comfortTouch ? 'h-3.5 w-3.5' : 'h-3 w-3')} />
      </span>
      <span
        className={cn(
          'transition-colors duration-150',
          checked ? 'text-brand font-medium' : 'text-secondary group-hover:text-primary',
        )}
      >
        {label}
      </span>
    </label>
  );
}

/**
 * Shared filter group list used by both desktop `ShopFilterSidebar` and mobile `ShopFilterDrawer`.
 */
export function ShopFilterGroups({
  idPrefix,
  comfortTouch = false,
  state,
  brands,
  onCategoryChange,
  onToggleBrand,
  onTogglePriceRange,
  onToggleSize,
  onGenderChange,
  onToggleConcentration,
  onToggleNote,
}: ShopFilterGroupsProps): React.JSX.Element {
  const [showAllBrands, setShowAllBrands] = React.useState(false);
  const [openExtraSection, setOpenExtraSection] = React.useState<{
    gender: boolean;
    concentration: boolean;
    notes: boolean;
  }>({
    gender: state.gender !== 'all',
    concentration: state.concentration.length > 0,
    notes: state.notes.length > 0,
  });

  const visibleBrands = showAllBrands ? brands : brands.slice(0, INITIAL_VISIBLE_BRANDS_COUNT);
  const remainingBrandsCount = Math.max(0, brands.length - INITIAL_VISIBLE_BRANDS_COUNT);

  return (
    <>
      {/* Section 1: Categories */}
      <div className="border-hairline border-b py-4">
        <h3 className="text-brand mb-2.5 font-sans text-[13.5px] font-semibold">Categories</h3>
        <ul className="space-y-1">
          {SHOP_CATEGORIES.map((category) => {
            const isSelected = state.category === category.value;
            return (
              <li key={category.value}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onCategoryChange(category.value)}
                  className={cn(
                    'ease-editorial focus-visible:outline-focus flex w-full cursor-pointer items-center gap-1.5 rounded-[3px] text-left transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2',
                    comfortTouch ? 'min-h-[42px] py-1.5 text-[14px]' : 'py-1 text-[13px]',
                    isSelected
                      ? 'text-brand font-semibold'
                      : 'text-secondary hover:text-primary font-normal',
                  )}
                >
                  <ChevronLeft
                    aria-hidden="true"
                    className={cn(
                      'h-3.5 w-3.5 shrink-0',
                      isSelected ? 'text-accent-gold' : 'text-muted',
                    )}
                  />
                  <span>{category.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Section 2: Brands */}
      <div className="border-hairline border-b py-4">
        <h3 className="text-brand mb-2.5 font-sans text-[13.5px] font-semibold">Brands</h3>
        {brands.length === 0 ? (
          <p className="text-muted text-[12.5px]">No brands available yet.</p>
        ) : null}
        <div className="space-y-0.5">
          {visibleBrands.map((brand) => (
            <FilterCheckboxRow
              key={brand.slug}
              id={`${idPrefix}-brand-${brand.slug}`}
              label={brand.label}
              checked={state.brand.includes(brand.slug)}
              comfortTouch={comfortTouch}
              onChange={() => onToggleBrand(brand.slug)}
            />
          ))}
        </div>
        {remainingBrandsCount > 0 ? (
          <button
            type="button"
            onClick={() => setShowAllBrands((prev) => !prev)}
            className={cn(
              'text-badge-discount hover:text-brand ease-editorial focus-visible:outline-focus mt-2 inline-flex cursor-pointer items-center rounded-[2px] text-[12.5px] font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2',
              comfortTouch && 'min-h-[36px]',
            )}
          >
            {showAllBrands ? 'Show Less' : `+${remainingBrandsCount} More`}
          </button>
        ) : null}
      </div>

      {/* Section 3: Price (BDT Brackets) */}
      <div className="border-hairline border-b py-4">
        <h3 className="text-brand mb-2.5 font-sans text-[13.5px] font-semibold">Price</h3>
        <div className="space-y-0.5">
          {SHOP_PRICE_RANGES.map((range) => (
            <FilterCheckboxRow
              key={range.id}
              id={`${idPrefix}-price-${range.id}`}
              label={range.label}
              checked={state.price.includes(range.id)}
              comfortTouch={comfortTouch}
              onChange={() => onTogglePriceRange(range.id)}
            />
          ))}
        </div>
      </div>

      {/* Section 4: Sizes (ml) */}
      <div className="border-hairline border-b py-4">
        <h3 className="text-brand mb-2.5 font-sans text-[13.5px] font-semibold">Sizes</h3>
        <div className="space-y-0.5">
          {SHOP_SIZES_ML.map((ml) => (
            <FilterCheckboxRow
              key={ml}
              id={`${idPrefix}-size-${ml}`}
              label={`${ml} ml`}
              checked={state.size.includes(ml)}
              comfortTouch={comfortTouch}
              onChange={() => onToggleSize(ml)}
            />
          ))}
        </div>
      </div>

      {/* Section 5: Fragrance Attribute Filters (Gender, Concentration, Fragrance Notes) */}
      <div className="divide-hairline divide-y pt-1">
        {/* Gender */}
        <div className="py-3">
          <button
            type="button"
            aria-expanded={openExtraSection.gender}
            onClick={() => setOpenExtraSection((prev) => ({ ...prev, gender: !prev.gender }))}
            className={cn(
              'text-brand ease-editorial focus-visible:outline-focus flex w-full cursor-pointer items-center justify-between rounded-[2px] text-left font-sans text-[13.5px] font-semibold transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2',
              comfortTouch ? 'min-h-[40px]' : '-my-0.5 min-h-6',
            )}
          >
            <span>Gender</span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'text-muted ease-editorial h-4 w-4 transition-transform duration-[250ms]',
                openExtraSection.gender && 'rotate-180',
              )}
            />
          </button>
          {openExtraSection.gender ? (
            <div className="mt-2.5 space-y-1">
              {SHOP_GENDERS.map((genderOption) => {
                const isSelected = state.gender === genderOption.value;
                return (
                  <button
                    key={genderOption.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onGenderChange(genderOption.value)}
                    className={cn(
                      'ease-editorial flex w-full cursor-pointer items-center justify-between rounded-[3px] px-1.5 text-left transition-colors duration-[250ms]',
                      comfortTouch ? 'min-h-[40px] py-1.5 text-[14px]' : 'py-1 text-[13px]',
                      isSelected
                        ? 'bg-surface-subtle text-brand font-medium'
                        : 'text-secondary hover:text-primary',
                    )}
                  >
                    <span>{genderOption.label}</span>
                    {isSelected ? (
                      <span className="bg-accent-gold h-1.5 w-1.5 rounded-full" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Concentration */}
        <div className="py-3">
          <button
            type="button"
            aria-expanded={openExtraSection.concentration}
            onClick={() =>
              setOpenExtraSection((prev) => ({ ...prev, concentration: !prev.concentration }))
            }
            className={cn(
              'text-brand ease-editorial focus-visible:outline-focus flex w-full cursor-pointer items-center justify-between rounded-[2px] text-left font-sans text-[13.5px] font-semibold transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2',
              comfortTouch ? 'min-h-[40px]' : '-my-0.5 min-h-6',
            )}
          >
            <span>Concentration</span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'text-muted ease-editorial h-4 w-4 transition-transform duration-[250ms]',
                openExtraSection.concentration && 'rotate-180',
              )}
            />
          </button>
          {openExtraSection.concentration ? (
            <div className="mt-2.5 space-y-0.5">
              {SHOP_CONCENTRATIONS.map((conc) => (
                <FilterCheckboxRow
                  key={conc}
                  id={`${idPrefix}-conc-${conc}`}
                  label={conc}
                  checked={state.concentration.includes(conc)}
                  comfortTouch={comfortTouch}
                  onChange={() => onToggleConcentration(conc)}
                />
              ))}
            </div>
          ) : null}
        </div>

        {/* Fragrance Notes */}
        <div className="pt-3">
          <button
            type="button"
            aria-expanded={openExtraSection.notes}
            onClick={() => setOpenExtraSection((prev) => ({ ...prev, notes: !prev.notes }))}
            className={cn(
              'text-brand ease-editorial focus-visible:outline-focus flex w-full cursor-pointer items-center justify-between rounded-[2px] text-left font-sans text-[13.5px] font-semibold transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2',
              comfortTouch ? 'min-h-[40px]' : '-my-0.5 min-h-6',
            )}
          >
            <span>Fragrance Notes</span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'text-muted ease-editorial h-4 w-4 transition-transform duration-[250ms]',
                openExtraSection.notes && 'rotate-180',
              )}
            />
          </button>
          {openExtraSection.notes ? (
            <div className="mt-2.5 space-y-0.5">
              {SHOP_NOTE_FAMILIES.map((note) => (
                <FilterCheckboxRow
                  key={note}
                  id={`${idPrefix}-note-${note}`}
                  label={note}
                  checked={state.notes.includes(note)}
                  comfortTouch={comfortTouch}
                  onChange={() => onToggleNote(note)}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}

/**
 * Desktop filter sidebar for `/shop` matching `ruvlora-design/shop.jpg`.
 */
export function ShopFilterSidebar({
  state,
  brands,
  hasActiveFilters,
  onCategoryChange,
  onToggleBrand,
  onTogglePriceRange,
  onToggleSize,
  onGenderChange,
  onToggleConcentration,
  onToggleNote,
  onClearAll,
  className,
}: ShopFilterSidebarProps): React.JSX.Element {
  return (
    <aside
      aria-label="Product filters"
      data-shop-filter-sidebar="true"
      className={cn('hidden w-[244px] shrink-0 lg:block', className)}
    >
      <div className="border-hairline bg-surface rounded-[4px] border p-5">
        <div className="border-hairline flex items-center justify-between border-b pb-3.5">
          <h2 className="text-brand font-sans text-[17px] leading-none font-semibold">Filters</h2>
          <button
            type="button"
            onClick={onClearAll}
            disabled={!hasActiveFilters}
            className="text-secondary hover:text-brand ease-editorial focus-visible:outline-focus -my-[3px] cursor-pointer rounded-[2px] py-[3px] text-[13px] font-normal transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Clear All
          </button>
        </div>

        <ShopFilterGroups
          idPrefix="sidebar"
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
    </aside>
  );
}
