import * as React from 'react';
import type { FragranceNotePyramid, FragrancePerformance } from '@/lib/product-details';
import { cn } from '@/lib/utils';

export interface NotePyramidProps {
  pyramid: FragranceNotePyramid;
  performance: FragrancePerformance;
  className?: string;
}

const NOTE_TIERS: readonly {
  readonly key: keyof FragranceNotePyramid;
  readonly label: string;
}[] = [
  { key: 'top', label: 'Top Notes' },
  { key: 'heart', label: 'Heart Notes' },
  { key: 'base', label: 'Base Notes' },
] as const;

/**
 * Pure React Server Component rendering structured inline Fragrance Notes
 * (`Top Notes`, `Heart Notes`, `Base Notes`) directly under the purchase CTAs.
 */
export function NotePyramid({
  pyramid,
  performance,
  className,
}: NotePyramidProps): React.JSX.Element {
  return (
    <section
      data-note-pyramid="true"
      aria-labelledby="fragrance-notes-heading"
      className={cn('border-hairline border-t pt-7', className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="fragrance-notes-heading"
          className="text-brand font-serif text-[21px] leading-tight font-normal sm:text-[23px]"
        >
          Fragrance Notes
        </h2>
        {performance.longevityLabel || performance.bestSeason ? (
          <p className="text-secondary font-sans text-[12px]">
            {[performance.longevityLabel, performance.bestSeason].filter(Boolean).join(' · ')}
          </p>
        ) : null}
      </div>

      <div className="divide-hairline/70 mt-4 divide-y">
        {NOTE_TIERS.map((tier) => (
          <div
            key={tier.key}
            data-pdp-pyramid-tier={tier.key}
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4"
          >
            <h3 className="text-accent-gold font-sans text-[11px] font-semibold tracking-[0.06em] uppercase sm:w-[96px] sm:shrink-0">
              {tier.label}
            </h3>
            <ul role="list" className="flex flex-wrap items-center gap-2">
              {pyramid[tier.key].map((note) => (
                <li
                  key={`${tier.key}-${note.name}`}
                  className="border-hairline bg-surface-subtle inline-flex items-baseline gap-1.5 rounded-[4px] border px-2.5 py-1 font-sans"
                >
                  <span className="text-brand text-[12.5px] font-medium">{note.name}</span>
                  <span className="text-secondary text-[11px]">{note.category}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
