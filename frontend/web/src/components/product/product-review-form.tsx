'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ProductReviewFormProps {
  onSubmitReview: (data: { author: string; city: string; rating: 4 | 5; comment: string }) => void;
  onCancel: () => void;
}

/**
 * Inline customer review submission form for `ProductReviews`.
 */
export function ProductReviewForm({
  onSubmitReview,
  onCancel,
}: ProductReviewFormProps): React.JSX.Element {
  const [authorName, setAuthorName] = React.useState('');
  const [city, setCity] = React.useState('Dhaka');
  const [rating, setRating] = React.useState<4 | 5>(5);
  const [comment, setComment] = React.useState('');

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmedAuthor = authorName.trim();
    const trimmedComment = comment.trim();
    if (!trimmedAuthor || !trimmedComment) {
      return;
    }
    onSubmitReview({
      author: trimmedAuthor,
      city: city.trim() || 'Dhaka',
      rating,
      comment: trimmedComment,
    });
    setAuthorName('');
    setComment('');
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-left">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="pdp-review-author"
            className="text-primary block font-sans text-[12px] font-medium"
          >
            Your Name
          </label>
          <input
            id="pdp-review-author"
            type="text"
            required
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="e.g. Tariq Hasan"
            className="border-input-border bg-surface text-primary focus:border-focus mt-1 h-[40px] w-full rounded-[4px] border px-3 font-sans text-[13px] outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="pdp-review-city"
            className="text-primary block font-sans text-[12px] font-medium"
          >
            City / District
          </label>
          <input
            id="pdp-review-city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Dhaka"
            className="border-input-border bg-surface text-primary focus:border-focus mt-1 h-[40px] w-full rounded-[4px] border px-3 font-sans text-[13px] outline-none"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-primary font-sans text-[12px] font-medium">Rating:</span>
        {([5, 4] as const).map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => setRating(val)}
            className={cn(
              'cursor-pointer rounded-[4px] border px-2.5 py-1 font-sans text-[12px] font-medium',
              rating === val
                ? 'border-accent-gold bg-surface-warm text-brand'
                : 'border-hairline text-secondary',
            )}
          >
            {val} ★
          </button>
        ))}
      </div>

      <div>
        <label
          htmlFor="pdp-review-comment"
          className="text-primary block font-sans text-[12px] font-medium"
        >
          Your Impressions
        </label>
        <textarea
          id="pdp-review-comment"
          required
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share longevity, projection, and delivery experience..."
          className="border-input-border bg-surface text-primary focus:border-focus mt-1 w-full rounded-[4px] border p-3 font-sans text-[13px] outline-none"
        />
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="border-hairline text-secondary hover:text-brand inline-flex h-[40px] cursor-pointer items-center rounded-[4px] border px-4 font-sans text-[13px]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="bg-brand hover:bg-accent-gold inline-flex h-[40px] cursor-pointer items-center rounded-[4px] px-4 font-sans text-[13px] font-medium text-white transition-colors duration-200"
        >
          Submit Review
        </button>
      </div>
    </form>
  );
}
