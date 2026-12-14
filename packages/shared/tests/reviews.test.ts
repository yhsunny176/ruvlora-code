import { describe, expect, it } from 'vitest';
import { AdminReviewCreateSchema, ReviewSubmitSchema } from '../src/schemas/reviews';

const base = {
  name: ' Rahim Uddin ',
  city: 'Dhaka',
  rating: 5,
  comment: 'Lasts all day',
  turnstileToken: 'x'.repeat(24),
};

describe('ReviewSubmitSchema', () => {
  it('trims fields and leaves phone out when empty', () => {
    const parsed = ReviewSubmitSchema.parse({ ...base, phone: '' });
    expect(parsed.name).toBe('Rahim Uddin');
    expect(parsed.phone).toBeUndefined();
  });

  it('normalizes a +880 phone to the local form', () => {
    expect(ReviewSubmitSchema.parse({ ...base, phone: '+8801712345678' }).phone).toBe(
      '01712345678',
    );
  });

  it('rejects a bad phone, out-of-range rating and long fields', () => {
    expect(ReviewSubmitSchema.safeParse({ ...base, phone: '12345' }).success).toBe(false);
    expect(ReviewSubmitSchema.safeParse({ ...base, rating: 6 }).success).toBe(false);
    expect(ReviewSubmitSchema.safeParse({ ...base, rating: 0 }).success).toBe(false);
    expect(ReviewSubmitSchema.safeParse({ ...base, name: 'a'.repeat(61) }).success).toBe(false);
    expect(ReviewSubmitSchema.safeParse({ ...base, city: 'a'.repeat(41) }).success).toBe(false);
    expect(ReviewSubmitSchema.safeParse({ ...base, comment: 'a'.repeat(1001) }).success).toBe(
      false,
    );
  });

  it('ignores a client-sent verified flag', () => {
    const parsed = ReviewSubmitSchema.parse({ ...base, verifiedPurchase: true });
    expect(parsed).not.toHaveProperty('verifiedPurchase');
  });
});

describe('AdminReviewCreateSchema', () => {
  it('requires a customer', () => {
    expect(
      AdminReviewCreateSchema.safeParse({
        productId: '123e4567-e89b-12d3-a456-426614174000',
        city: 'Dhaka',
        rating: 4,
        comment: 'Good',
      }).success,
    ).toBe(false);
  });
});
