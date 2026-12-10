'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export const EDITORIAL_STATEMENT =
  'Bringing together Middle Eastern, niche and designer fragrances under RUVLORA, with every bottle 100% authentic and a collection curated for those who want to smell as premium as they look.';

export const EDITORIAL_INK_MUTED = '#9E9D99';
export const EDITORIAL_INK_ACTIVE = '#26150E';

export interface TextSectionProps {
  statement?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Storefront Editorial Text Section (Section 9 — ruvlora-design/text-section.jpg).
 * Displays the centered Instrument Serif brand statement with a restrained, non-pinned
 * GSAP ScrollTrigger word-by-word contrast reveal from muted stone to active espresso ink.
 */
export function TextSection({
  statement = EDITORIAL_STATEMENT,
  ariaLabel = 'Ruvlora editorial philosophy',
  className,
}: TextSectionProps): React.JSX.Element {
  const sectionRef = React.useRef<HTMLElement>(null);

  const words = React.useMemo(() => {
    const trimmed = statement.trim();
    return trimmed.length > 0 ? trimmed.split(/\s+/) : [];
  }, [statement]);

  useGSAP(
    () => {
      const statementEl = sectionRef.current?.querySelector('[data-editorial-statement="true"]');
      if (!statementEl || words.length === 0) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const wordElements = gsap.utils.toArray<HTMLElement>(
          '[data-editorial-word="true"]',
          sectionRef.current,
        );
        if (wordElements.length === 0) {
          return;
        }

        gsap.fromTo(
          wordElements,
          { color: EDITORIAL_INK_MUTED },
          {
            color: EDITORIAL_INK_ACTIVE,
            ease: 'none',
            stagger: 0.12,
            scrollTrigger: {
              // The paragraph, not the padded section, so the reveal tracks the text itself.
              trigger: statementEl,
              start: 'top 85%',
              end: 'bottom 55%',
              // Lenis already smooths the scroll; a scrub delay on top makes the words lag behind.
              scrub: true,
              invalidateOnRefresh: true,
            },
          },
        );
      });

      return () => mm.revert();
    },
    { dependencies: [statement], scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel}
      data-text-section="true"
      className={cn(
        'bg-surface w-full overflow-x-clip py-12 sm:py-14 md:py-16 lg:py-20 xl:py-[88px]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        <p
          data-editorial-statement="true"
          className="text-editorial-active mx-auto max-w-[380px] text-center font-serif text-[30px] leading-[1.34] font-normal tracking-[-0.005em] text-balance min-[375px]:text-[32px] sm:max-w-[600px] sm:text-[34px] sm:leading-[1.35] md:max-w-[720px] md:text-[36px] md:leading-[1.36] lg:max-w-[800px] lg:text-[38px] lg:leading-[1.36] xl:max-w-[860px] xl:text-[38px] xl:leading-[1.38]"
        >
          {words.map((word, index) => (
            <React.Fragment key={`${word}-${index}`}>
              <span
                data-editorial-word="true"
                className="motion-safe:text-editorial-muted inline transition-none"
              >
                {word}
              </span>
              {index < words.length - 1 ? ' ' : null}
            </React.Fragment>
          ))}
        </p>
      </div>
    </section>
  );
}
