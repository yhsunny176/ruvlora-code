'use client';

import * as React from 'react';
import type { PublicReviewsResponse } from '@ruvlora/shared';
import { CheckCircle2, ChevronLeft, ChevronRight, Star, ThumbsUp } from 'lucide-react';
import { ProductReviewForm } from '@/components/product/product-review-form';
import { cn } from '@/lib/utils';

export interface ProductReviewsProps {
  /** Approved reviews from `GET /catalog/products/:slug/reviews`. */
  reviews: PublicReviewsResponse;
  productSlug: string;
  productName: string;
  className?: string;
}

const reviewDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Dhaka',
});

/**
 * Elevated Customer Reviews section keeping the exact `ruvlora-design/product-details.jpg`
 * layout (header + arrows → featured warm review card → "Bought This Perfume Recently?" CTA).
 * New reviews are only shown once an admin approves them; nothing is inserted locally.
 */
export function ProductReviews({
  reviews,
  productSlug,
  productName,
  className,
}: ProductReviewsProps): React.JSX.Element {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isWriting, setIsWriting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const safeReviews = reviews.items;
  const activeReview = safeReviews[activeIndex % Math.max(1, safeReviews.length)];

  return (
    <section
      id="customer-reviews"
      data-pdp-reviews="true"
      aria-labelledby="pdp-reviews-heading"
      className={cn('flex flex-col', className)}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2
            id="pdp-reviews-heading"
            className="text-brand font-serif text-[26px] leading-none font-normal sm:text-[30px]"
          >
            Reviews
          </h2>
          {reviews.average !== null ? (
            <span className="border-accent-gold/35 bg-surface-warm text-brand inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-1 font-sans text-[12.5px] font-semibold tabular-nums">
              <Star aria-hidden="true" className="text-accent-gold h-3.5 w-3.5 fill-current" />
              {reviews.average.toFixed(1)}
              <span className="sr-only"> out of 5</span>
            </span>
          ) : null}
          <span className="text-secondary font-sans text-[13px] tabular-nums">
            {reviews.total === 0
              ? 'No reviews yet'
              : `${reviews.total} ${reviews.total === 1 ? 'Review' : 'Reviews'}`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setActiveIndex((prev) => (prev - 1 + safeReviews.length) % safeReviews.length)
            }
            disabled={safeReviews.length <= 1}
            aria-label="Previous customer review"
            className="border-hairline bg-surface-elevated text-brand hover:border-brand ease-editorial focus-visible:outline-focus inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[4px] border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveIndex((prev) => (prev + 1) % safeReviews.length)}
            disabled={safeReviews.length <= 1}
            aria-label="Next customer review"
            className="border-hairline bg-surface-elevated text-brand hover:border-brand ease-editorial focus-visible:outline-focus inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[4px] border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Featured Warm Review Card */}
      {activeReview ? (
        <article className="border-hairline bg-surface-warm/70 mt-5 rounded-[4px] border p-6 shadow-[0_4px_16px_rgba(38,21,14,0.04)] sm:p-7">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-[164px_1fr] sm:gap-7">
            <div>
              <div
                className="text-accent-gold flex items-center gap-0.5"
                aria-label={`${activeReview.rating} out of 5 stars`}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    aria-hidden="true"
                    className={cn('h-4 w-4', star <= activeReview.rating && 'fill-current')}
                  />
                ))}
              </div>
              <p className="text-brand mt-3 font-sans text-[15px] font-semibold">
                {activeReview.name}
              </p>
              {activeReview.city ? (
                <p className="text-secondary font-sans text-[12.5px]">{activeReview.city}</p>
              ) : null}
              {activeReview.verifiedPurchase ? (
                <p className="mt-2.5 inline-flex items-center gap-1 font-sans text-[11.5px] font-medium text-[#1F7A4C]">
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  Verified purchase
                </p>
              ) : null}
            </div>

            <div className="flex flex-col justify-between gap-4">
              <p className="text-brand/90 font-sans text-[14.5px] leading-[1.7]">
                {activeReview.comment ? `“${activeReview.comment}”` : null}
              </p>
              <div className="text-secondary flex items-center justify-between gap-2 font-sans text-[11.5px] tabular-nums">
                <time dateTime={activeReview.createdAt}>
                  {reviewDate.format(new Date(activeReview.createdAt))}
                </time>
                <span>
                  {activeIndex + 1} / {safeReviews.length}
                </span>
              </div>
            </div>
          </div>
        </article>
      ) : null}

      {/* Bottom CTA Card */}
      <div className="border-hairline bg-surface-elevated mt-5 rounded-[4px] border p-6 text-center shadow-[0_2px_10px_rgba(38,21,14,0.03)] sm:p-7">
        <div>
          <h3 className="text-brand font-serif text-[22px] font-normal">
            Bought This Perfume Recently?
          </h3>
          <p className="text-secondary mt-1.5 font-sans text-[13px]">
            Share how {productName} smells and lasts for other fragrance buyers.
          </p>

          {submitted ? (
            <p role="status" className="text-brand mt-5 font-sans text-[13.5px] font-medium">
              Thanks — your review will appear after approval.
            </p>
          ) : !isWriting ? (
            <button
              type="button"
              onClick={() => setIsWriting(true)}
              className="bg-brand hover:bg-accent-gold ease-editorial focus-visible:outline-focus mt-5 inline-flex min-h-[46px] w-full max-w-[260px] cursor-pointer items-center justify-center gap-2 rounded-[4px] px-5 font-sans text-[13.5px] font-medium text-white transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              <ThumbsUp aria-hidden="true" className="h-4 w-4" />
              Leave a Review
            </button>
          ) : null}
        </div>

        {isWriting ? (
          <ProductReviewForm
            productSlug={productSlug}
            onSubmitted={() => {
              setIsWriting(false);
              setSubmitted(true);
            }}
            onCancel={() => setIsWriting(false)}
          />
        ) : null}
      </div>
    </section>
  );
}
