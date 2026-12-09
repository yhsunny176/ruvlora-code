import * as React from 'react';
import type { PublicReview } from '@ruvlora/shared';
import { CheckCircle2, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TestimonialsSectionProps {
  /** Admin-picked approved reviews (up to 6). The caller hides the section when empty. */
  reviews: readonly PublicReview[];
  title?: string;
  className?: string;
}

/** Homepage testimonials strip: serif quote, stars, first name + city, Verified chip. */
export function TestimonialsSection({
  reviews,
  title = 'What Our Customers Say',
  className,
}: TestimonialsSectionProps): React.JSX.Element {
  return (
    <section
      aria-labelledby="home-testimonials-heading"
      data-testimonials-section="true"
      className={cn('bg-surface w-full py-12 sm:py-14 md:py-16 lg:py-20', className)}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        <h2
          id="home-testimonials-heading"
          className="text-brand text-center font-serif text-[30px] leading-none font-normal sm:text-[36px] lg:text-[42px]"
        >
          {title}
        </h2>
        <ul className="mt-8 grid grid-cols-1 gap-4 sm:mt-10 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="border-hairline bg-surface-warm/70 flex flex-col gap-5 rounded-[4px] border p-6 sm:p-7"
            >
              <div
                role="img"
                className="text-accent-gold flex items-center gap-0.5"
                aria-label={`${review.rating} out of 5 stars`}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    aria-hidden="true"
                    className={cn('h-4 w-4', star <= review.rating && 'fill-current')}
                  />
                ))}
              </div>
              {review.comment ? (
                <blockquote className="text-brand flex-1 font-serif text-[20px] leading-[1.4] sm:text-[22px]">
                  “{review.comment}”
                </blockquote>
              ) : (
                <div className="flex-1" />
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-brand font-sans text-[14px] font-semibold">
                  {review.name}
                  {review.city ? (
                    <span className="text-secondary font-normal">, {review.city}</span>
                  ) : null}
                </p>
                {review.verifiedPurchase ? (
                  <span className="inline-flex items-center gap-1 font-sans text-[11.5px] font-medium text-[#1F7A4C]">
                    <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    Verified
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
