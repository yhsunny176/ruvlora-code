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
 * Pure React Server Component rendering a minimal, hairline-ruled 3-column
 * Fragrance Notes strip (`Top`, `Heart`, `Base`) with zero nested cards or visual noise.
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
      className={cn('border-hairline bg-surface border-y py-8 sm:py-10', className)}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="fragrance-notes-heading"
            className="text-brand font-serif text-[22px] leading-tight font-normal sm:text-[26px]"
          >
            Fragrance Notes
          </h2>
          <p className="text-secondary font-sans text-[12.5px] sm:text-[13px]">
            {performance.longevityLabel} · {performance.sillageLabel} · {performance.bestSeason}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-3 sm:gap-8">
          {NOTE_TIERS.map((tier) => (
            <div key={tier.key} data-pdp-pyramid-tier={tier.key}>
              <h3 className="text-secondary font-sans text-[11.5px] font-semibold tracking-[0.06em] uppercase">
                {tier.label}
              </h3>
              <ul role="list" className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
                {pyramid[tier.key].map((note) => (
                  <li
                    key={`${tier.key}-${note.name}`}
                    className="inline-flex items-baseline gap-1.5 font-sans"
                  >
                    <span className="text-brand text-[14px] font-medium">{note.name}</span>
                    <span className="text-secondary text-[11.5px]">({note.category})</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
