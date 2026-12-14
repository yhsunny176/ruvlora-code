'use client';

import * as React from 'react';
import { Star } from 'lucide-react';
import { TurnstileField } from '@/components/auth/turnstile-field';
import { submitProductReview } from '@/lib/reviews-client';
import { cn } from '@/lib/utils';

export interface ProductReviewFormProps {
  productSlug: string;
  /** Called after the API accepts the review (saved as pending). */
  onSubmitted: () => void;
  onCancel: () => void;
}

const inputClass =
  'border-input-border bg-surface text-primary focus:border-focus mt-1 h-[40px] w-full rounded-[4px] border px-3 font-sans text-[13px] outline-none';
const labelClass = 'text-primary block font-sans text-[12px] font-medium';

/**
 * Inline customer review form for `ProductReviews`. Posts to the reviews API with Turnstile;
 * the review only appears on the page after an admin approves it.
 */
export function ProductReviewForm({
  productSlug,
  onSubmitted,
  onCancel,
}: ProductReviewFormProps): React.JSX.Element {
  const [name, setName] = React.useState('');
  const [city, setCity] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [rating, setRating] = React.useState(0);
  const [comment, setComment] = React.useState('');
  const [turnstileToken, setTurnstileToken] = React.useState<string | undefined>(undefined);
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const result = await submitProductReview(productSlug, {
      name,
      city,
      rating,
      comment,
      phone,
      turnstileToken,
    });
    setIsSubmitting(false);
    if (result.ok) {
      onSubmitted();
      return;
    }
    setError(result.message);
    setTurnstileResetKey((k) => k + 1);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3 text-left">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="pdp-review-name" className={labelClass}>
            Your Name
          </label>
          <input
            id="pdp-review-name"
            type="text"
            required
            maxLength={60}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Tariq Hasan"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="pdp-review-city" className={labelClass}>
            City / District
          </label>
          <input
            id="pdp-review-city"
            type="text"
            required
            maxLength={40}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Dhaka"
            className={inputClass}
          />
        </div>
      </div>

      <fieldset>
        <legend className={labelClass}>Rating</legend>
        <div className="mt-1 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setRating(val)}
              aria-pressed={rating === val}
              aria-label={`${val} star${val === 1 ? '' : 's'}`}
              className="text-accent-gold focus-visible:outline-focus inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <Star aria-hidden="true" className={cn('h-5 w-5', val <= rating && 'fill-current')} />
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="pdp-review-comment" className={labelClass}>
          Your Impressions
        </label>
        <textarea
          id="pdp-review-comment"
          required
          rows={3}
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share longevity, projection, and delivery experience..."
          className="border-input-border bg-surface text-primary focus:border-focus mt-1 w-full rounded-[4px] border p-3 font-sans text-[13px] outline-none"
        />
      </div>

      <div>
        <label htmlFor="pdp-review-phone" className={labelClass}>
          Phone (optional)
        </label>
        <input
          id="pdp-review-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="01XXXXXXXXX"
          aria-describedby="pdp-review-phone-hint"
          className={inputClass}
        />
        <p id="pdp-review-phone-hint" className="text-secondary mt-1 font-sans text-[11.5px]">
          The number you ordered with, so we can mark your review as a verified purchase. Never
          shown.
        </p>
      </div>

      <TurnstileField onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} />

      {error ? (
        <p role="alert" className="font-sans text-[12px] text-[#9b2c2c]">
          {error}
        </p>
      ) : null}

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
          disabled={isSubmitting}
          className="bg-brand hover:bg-accent-gold hover:text-brand inline-flex h-[40px] cursor-pointer items-center rounded-[4px] px-4 font-sans text-[13px] font-medium text-white transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Sending...' : 'Submit Review'}
        </button>
      </div>
    </form>
  );
}
