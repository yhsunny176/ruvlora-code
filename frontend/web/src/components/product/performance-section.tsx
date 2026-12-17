import * as React from 'react';
import type { FragrancePerformance } from '@/lib/product-details';
import { cn } from '@/lib/utils';

/** Keyed by the mapper's longevity score (moderate 3, long_lasting 4, eternal 5). Owner-approved hours. */
const LONGEVITY: Record<number, { readonly headline: string; readonly ticks: readonly number[] }> =
  {
    3: { headline: '4–6 hrs', ticks: [0, 2, 4, 6] },
    4: { headline: '6–10 hrs', ticks: [0, 2, 4, 6, 8, 10] },
    5: { headline: '12+ hrs', ticks: [0, 3, 6, 9, 12] },
  };

const PROJECTION_LEVELS = ['Close to skin', "Arm's length", 'Fills a room', 'Whole room'] as const;

/** Keyed by the mapper's sillage score (intimate 2 … enormous 5). */
const PROJECTION: Record<
  number,
  { readonly label: string; readonly level: number; readonly copy: string }
> = {
  2: { label: 'Intimate', level: 1, copy: 'A skin scent, noticed only when someone leans in.' },
  3: { label: 'Moderate', level: 2, copy: 'Noticed by people near you, never overpowering.' },
  4: { label: 'Strong', level: 3, copy: 'Leaves a clear trail; people notice when you arrive.' },
  5: { label: 'Enormous', level: 4, copy: 'Bold and far-reaching. One or two sprays is plenty.' },
};

// Scent strength over time: quick rise in the opening, peak in the heart, long taper into the dry-down.
const CURVE = 'M0,132 C30,60 60,18 108,16 C170,14 220,70 290,104 C330,122 370,128 400,130';
const BASELINE_Y = 134;

export interface PerformanceSectionProps {
  performance: FragrancePerformance;
  className?: string;
}

/** Server-rendered "Longevity & projection" band; `ProductDetailAnimator` animates it on scroll-in. */
export function PerformanceSection({
  performance,
  className,
}: PerformanceSectionProps): React.JSX.Element | null {
  const longevity = performance.longevityScore ? LONGEVITY[performance.longevityScore] : undefined;
  const projection = performance.sillageScore ? PROJECTION[performance.sillageScore] : undefined;
  if (!longevity && !projection) return null;

  return (
    <section
      data-pdp-performance="true"
      aria-labelledby="pdp-performance-heading"
      className={cn(
        'border-hairline mx-auto w-full max-w-[1440px] border-t px-3 py-14 sm:px-6 sm:py-16 md:px-8 lg:px-12 lg:py-20 xl:px-20',
        className,
      )}
    >
      <p className="text-accent-gold font-sans text-[11px] font-semibold tracking-[0.06em] uppercase">
        Performance
      </p>
      <h2
        id="pdp-performance-heading"
        className="text-brand mt-2 font-serif text-[26px] leading-tight font-normal sm:text-[32px]"
      >
        Longevity &amp; projection
      </h2>

      <div className="mt-7 grid grid-cols-1 gap-4 sm:mt-9 sm:gap-5 lg:grid-cols-2">
        {longevity ? <LongevityCard {...longevity} /> : null}
        {projection ? <ProjectionCard {...projection} /> : null}
      </div>
    </section>
  );
}

function LongevityCard({
  headline,
  ticks,
}: {
  headline: string;
  ticks: readonly number[];
}): React.JSX.Element {
  const last = ticks.length - 1;
  return (
    <article className="bg-footer-surface text-on-dark flex flex-col rounded-[8px] p-5 sm:p-7">
      <h3 className="text-accent-gold font-sans text-[11px] font-semibold tracking-[0.06em] uppercase">
        Longevity
      </h3>
      <p className="mt-2 font-serif text-[34px] leading-none font-normal sm:text-[44px]">
        {headline}
      </p>
      <p className="sr-only">
        Lasts {headline} on skin: strongest in the opening and heart, then a soft dry-down.
      </p>

      <div className="mt-auto pt-8" aria-hidden="true">
        <svg viewBox={`0 0 400 ${BASELINE_Y + 2}`} className="block h-auto w-full overflow-visible">
          <defs>
            <linearGradient id="pdp-longevity-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.42" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((_, i) => (
            <line
              key={i}
              x1={(i / last) * 400}
              x2={(i / last) * 400}
              y1="0"
              y2={BASELINE_Y}
              className="stroke-on-dark/10"
              strokeWidth="1"
            />
          ))}
          <g className="text-accent-gold">
            <path
              data-pdp-longevity-area="true"
              d={`${CURVE} L400,${BASELINE_Y} L0,${BASELINE_Y} Z`}
              fill="url(#pdp-longevity-fill)"
            />
            <path
              data-pdp-longevity-line="true"
              d={CURVE}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset="0"
            />
            <circle data-pdp-longevity-peak="true" cx="108" cy="16" r="5" fill="currentColor" />
          </g>
          <line x1="0" x2="400" y1={BASELINE_Y} y2={BASELINE_Y} className="stroke-on-dark/30" />
        </svg>

        <div className="text-on-dark-muted/70 mt-2 flex justify-between font-sans text-[11px] tabular-nums">
          {ticks.map((t) => (
            <span key={t}>{t}h</span>
          ))}
        </div>
        <div className="text-on-dark-muted mt-1 grid grid-cols-3 font-sans text-[10.5px] font-medium tracking-[0.06em] uppercase">
          <span data-pdp-longevity-phase="true">Opening</span>
          <span data-pdp-longevity-phase="true" className="text-center">
            Heart
          </span>
          <span data-pdp-longevity-phase="true" className="text-right">
            Dry-down
          </span>
        </div>
      </div>
    </article>
  );
}

function ProjectionCard({
  label,
  level,
  copy,
}: {
  label: string;
  level: number;
  copy: string;
}): React.JSX.Element {
  const levelName = PROJECTION_LEVELS[level - 1];
  return (
    <article className="bg-surface-warm border-hairline flex flex-col rounded-[8px] border p-5 sm:p-7">
      <h3 className="text-accent-gold font-sans text-[11px] font-semibold tracking-[0.06em] uppercase">
        Projection
      </h3>
      <p className="text-brand mt-2 font-serif text-[34px] leading-none font-normal sm:text-[44px]">
        {label}
      </p>

      <div
        role="meter"
        aria-label="Projection"
        aria-valuemin={1}
        aria-valuemax={PROJECTION_LEVELS.length}
        aria-valuenow={level}
        aria-valuetext={levelName}
        className="mt-8 grid grid-cols-4 gap-1.5 sm:gap-2"
      >
        {PROJECTION_LEVELS.map((name, i) => (
          <div key={name}>
            <span className="bg-brand/10 block h-2.5 overflow-hidden rounded-full">
              {i < level ? (
                <span
                  data-pdp-meter-fill="true"
                  className="bg-brand block h-full w-full origin-left rounded-full"
                />
              ) : null}
            </span>
            <span
              className={cn(
                'mt-2 block font-sans text-[11px] leading-tight sm:text-[12px]',
                i === level - 1 ? 'text-brand font-semibold' : 'text-secondary',
              )}
            >
              {name}
            </span>
          </div>
        ))}
      </div>

      {/* Scent radius: rings ripple out from the wearer up to the projection level. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 128"
        className="mx-auto mt-8 block h-auto w-full max-w-[360px] overflow-visible"
      >
        {[...PROJECTION_LEVELS.keys()].reverse().map((i) => {
          const r = 30 * (i + 1);
          const reached = i < level;
          return (
            <path
              key={i}
              data-pdp-projection-ring={reached ? 'true' : undefined}
              d={`M${160 - r},124 A${r},${r} 0 0 1 ${160 + r},124`}
              className={
                reached
                  ? 'fill-accent-gold/15 stroke-accent-gold'
                  : 'stroke-navbar-border fill-none'
              }
              strokeWidth="1.5"
              strokeDasharray={reached ? undefined : '3 5'}
            />
          );
        })}
        <circle cx="160" cy="124" r="6" className="fill-brand" />
        <line x1="0" x2="320" y1="124" y2="124" className="stroke-navbar-border" />
      </svg>

      <p className="text-primary mt-auto pt-6 font-sans text-[14px] leading-relaxed sm:text-[15px]">
        {copy}
      </p>
    </article>
  );
}
