import * as React from 'react';
import type { FragranceNotePyramid, FragrancePerformance } from '@/lib/product-details';
import { cn } from '@/lib/utils';

export interface NotePyramidProps {
  pyramid: FragranceNotePyramid;
  performance: FragrancePerformance;
  productName: string;
  className?: string;
}

interface PyramidTierConfig {
  readonly key: keyof FragranceNotePyramid;
  readonly indexLabel: string;
  readonly title: string;
  readonly timing: string;
  readonly widthClass: string;
}

const PYRAMID_TIERS: readonly PyramidTierConfig[] = [
  {
    key: 'top',
    indexLabel: '01',
    title: 'Top Notes',
    timing: 'Opening · First 15 mins',
    widthClass: 'lg:max-w-[560px]',
  },
  {
    key: 'heart',
    indexLabel: '02',
    title: 'Heart Notes',
    timing: 'Core · 15 mins – 3 hrs',
    widthClass: 'lg:max-w-[760px]',
  },
  {
    key: 'base',
    indexLabel: '03',
    title: 'Base Notes',
    timing: 'Dry Down · 4+ hrs',
    widthClass: 'lg:max-w-[960px]',
  },
] as const;

function PerformanceMeter({ score, label }: { score: number; label: string }): React.JSX.Element {
  return (
    <div className="mt-2 flex items-center gap-2">
      <div
        className="flex flex-1 items-center gap-1"
        role="img"
        aria-label={`${label}: ${score} out of 5`}
      >
        {[1, 2, 3, 4, 5].map((segment) => (
          <span
            key={segment}
            aria-hidden="true"
            className={cn(
              'h-1.5 flex-1 rounded-[1px]',
              segment <= score ? 'bg-accent-gold' : 'bg-hairline',
            )}
          />
        ))}
      </div>
      <span className="text-secondary font-sans text-[11px] font-medium tabular-nums">
        {score}/5
      </span>
    </div>
  );
}

/**
 * Pure React Server Component rendering the Olfactory Fragrance Note Pyramid
 * (Top, Heart, Base tiers with category badges) and Performance & Wearability strip.
 * Zero client JS hydration (`Task 4.3a`).
 */
export function NotePyramid({
  pyramid,
  performance,
  productName,
  className,
}: NotePyramidProps): React.JSX.Element {
  return (
    <section
      data-note-pyramid="true"
      aria-labelledby="olfactory-pyramid-heading"
      className={cn(
        'border-hairline bg-surface-warm/60 border-y py-12 sm:py-16 lg:py-20',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        {/* Centered Editorial Heading with Gold Hairlines */}
        <div className="mx-auto flex max-w-[640px] flex-col items-center text-center">
          <div className="flex items-center justify-center gap-3 sm:gap-5">
            <span aria-hidden="true" className="bg-accent-gold h-px w-6 sm:w-8 md:w-10" />
            <h2
              id="olfactory-pyramid-heading"
              className="text-brand font-serif text-[28px] leading-[1.15] font-normal tracking-[-0.01em] sm:text-[34px] lg:text-[40px]"
            >
              Olfactory Pyramid
            </h2>
            <span aria-hidden="true" className="bg-accent-gold h-px w-6 sm:w-8 md:w-10" />
          </div>
          <p className="text-secondary mt-2.5 font-sans text-[13.5px] leading-[1.6] sm:text-[14.5px]">
            How {productName} unfolds on skin from the first spray to its lasting dry down.
          </p>
        </div>

        {/* 3-Tier Visual Pyramid */}
        <div className="mt-9 flex flex-col items-center gap-4 sm:mt-11 sm:gap-5">
          {PYRAMID_TIERS.map((tier) => {
            const items = pyramid[tier.key];
            return (
              <div
                key={tier.key}
                data-pdp-pyramid-tier={tier.key}
                className={cn(
                  'border-hairline bg-surface-elevated w-full rounded-[4px] border px-4 py-4 sm:px-6 sm:py-5',
                  tier.widthClass,
                )}
              >
                <div className="border-hairline/80 flex flex-wrap items-baseline justify-between gap-2 border-b pb-2.5">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-accent-gold font-sans text-[11px] font-semibold tracking-[0.08em] tabular-nums">
                      {tier.indexLabel}
                    </span>
                    <h3 className="text-brand font-sans text-[14px] font-semibold tracking-[0.01em] sm:text-[15px]">
                      {tier.title}
                    </h3>
                  </div>
                  <span className="text-secondary font-sans text-[11.5px] sm:text-[12px]">
                    {tier.timing}
                  </span>
                </div>

                <ul
                  role="list"
                  className="mt-3.5 flex flex-wrap items-center justify-start gap-2 sm:justify-center sm:gap-2.5"
                >
                  {items.map((note) => (
                    <li
                      key={`${tier.key}-${note.name}`}
                      className="border-hairline bg-surface-subtle inline-flex items-center gap-2 rounded-[4px] border px-3 py-1.5"
                    >
                      <span className="text-brand font-sans text-[13px] font-medium sm:text-[13.5px]">
                        {note.name}
                      </span>
                      <span className="text-accent-gold bg-surface-elevated border-hairline rounded-[2px] border px-1.5 py-0.5 font-sans text-[10px] leading-none font-medium tracking-[0.03em] uppercase">
                        {note.category}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Performance & Wearability Strip */}
        <dl
          data-pdp-reveal="true"
          className="border-hairline bg-surface-elevated divide-hairline mx-auto mt-7 grid max-w-[960px] grid-cols-2 divide-y rounded-[4px] border sm:mt-9 lg:grid-cols-4 lg:divide-x lg:divide-y-0"
        >
          <div className="border-hairline border-r p-4 sm:p-5 lg:border-r-0">
            <dt className="text-secondary font-sans text-[11px] font-medium tracking-[0.06em] uppercase">
              Longevity
            </dt>
            <dd className="text-brand mt-1 font-sans text-[14px] font-semibold sm:text-[15px]">
              {performance.longevityLabel}
            </dd>
            <PerformanceMeter score={performance.longevityScore} label="Longevity" />
          </div>

          <div className="p-4 sm:p-5">
            <dt className="text-secondary font-sans text-[11px] font-medium tracking-[0.06em] uppercase">
              Sillage / Trail
            </dt>
            <dd className="text-brand mt-1 font-sans text-[14px] font-semibold sm:text-[15px]">
              {performance.sillageLabel}
            </dd>
            <PerformanceMeter score={performance.sillageScore} label="Sillage" />
          </div>

          <div className="border-hairline border-r p-4 sm:p-5 lg:border-r-0">
            <dt className="text-secondary font-sans text-[11px] font-medium tracking-[0.06em] uppercase">
              Best Season
            </dt>
            <dd className="text-brand mt-1 font-sans text-[14px] font-semibold sm:text-[15px]">
              {performance.bestSeason}
            </dd>
            <p className="text-secondary mt-1.5 font-sans text-[11.5px]">
              Curated for Bangladesh climate
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <dt className="text-secondary font-sans text-[11px] font-medium tracking-[0.06em] uppercase">
              Ideal Wear
            </dt>
            <dd className="text-brand mt-1 font-sans text-[14px] font-semibold sm:text-[15px]">
              {performance.bestTime}
            </dd>
            <p className="text-secondary mt-1.5 font-sans text-[11.5px]">
              2–4 sprays on pulse points
            </p>
          </div>
        </dl>
      </div>
    </section>
  );
}
