import * as React from 'react';
import { Sparkles } from 'lucide-react';

/**
 * Shown on the home page in place of the product sections while no product is published,
 * so an empty store reads as intentional rather than broken.
 */
export function CollectionComingSoon(): React.JSX.Element {
  return (
    <section
      data-home-coming-soon="true"
      aria-labelledby="home-coming-soon-heading"
      className="mx-auto w-full max-w-[1440px] px-3 py-14 sm:px-6 sm:py-16 md:px-8 lg:px-12 lg:py-20 xl:px-20"
    >
      <div className="border-hairline bg-surface-subtle mx-auto max-w-[640px] rounded-[4px] border px-6 py-10 text-center sm:px-10 sm:py-12">
        <div className="text-brand bg-surface mx-auto flex h-14 w-14 items-center justify-center rounded-full">
          <Sparkles aria-hidden="true" className="h-6 w-6 stroke-[1.5]" />
        </div>
        <h2
          id="home-coming-soon-heading"
          className="text-brand mt-5 font-serif text-[28px] leading-[1.15] font-normal sm:text-[34px]"
        >
          Our collection is coming soon
        </h2>
        <p className="text-secondary mx-auto mt-3 max-w-[460px] font-sans text-[14px] leading-[1.6] sm:text-[14.5px]">
          We are preparing 100% authentic Middle Eastern, designer and niche fragrances for delivery
          across Bangladesh with Cash on Delivery. Please check back shortly.
        </p>
      </div>
    </section>
  );
}
