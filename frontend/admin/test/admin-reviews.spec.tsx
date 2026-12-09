import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminReview } from '@ruvlora/shared';
import {
  MAX_FEATURED_REVIEWS,
  pickerRows,
  reviewApiSearch,
  reviewExcerpt,
  reviewFormToInput,
  reviewSourceLabel,
  togglePick,
} from '@/lib/admin-reviews-client';
import { ReviewsTable } from '@/components/reviews/reviews-table';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const productId = '123e4567-e89b-12d3-a456-426614174040';
const customerId = '123e4567-e89b-12d3-a456-426614174041';

const review = (overrides: Partial<AdminReview> = {}): AdminReview => ({
  id: '123e4567-e89b-12d3-a456-426614174042',
  productId,
  productName: 'Oud Royale',
  customerName: 'Rahim Uddin',
  customerPhone: '01712345678',
  customerId: null,
  city: 'Dhaka',
  rating: 4,
  comment: 'Lasts all day',
  verifiedPurchase: true,
  status: 'pending',
  source: 'customer',
  createdBy: null,
  createdByName: null,
  createdAt: '2026-12-09T04:00:00.000Z',
  ...overrides,
});

const render = (items: AdminReview[], selected: string[] = []) =>
  renderToStaticMarkup(
    <ReviewsTable
      items={items}
      selectedIds={new Set(selected)}
      busyIds={new Set()}
      onToggle={() => undefined}
      onTogglePage={() => undefined}
      onSetStatus={() => undefined}
      onDelete={() => undefined}
    />,
  );

describe('review helpers', () => {
  it('sends the tab and page to the API', () => {
    expect(reviewApiSearch({ status: 'pending', limit: 20 })).toBe('?status=pending&limit=20');
    expect(reviewApiSearch({ status: 'approved', page: 3, limit: 1 })).toBe(
      '?status=approved&page=3&limit=1',
    );
  });

  it('labels the source', () => {
    expect(reviewSourceLabel(review())).toBe('Website');
    expect(reviewSourceLabel(review({ source: 'admin', createdByName: 'Sani' }))).toBe(
      'Added by Sani',
    );
    expect(reviewSourceLabel(review({ source: 'admin' }))).toBe('Added by an admin');
  });

  it('shortens long comments on a word boundary', () => {
    expect(reviewExcerpt('Short', 20)).toBe('Short');
    expect(reviewExcerpt('A rich oud that lasts all day long', 20)).toBe('A rich oud that…');
    expect(reviewExcerpt(null)).toBe('');
  });

  it('needs a customer and a product before saving', () => {
    const result = reviewFormToInput({
      productId: '',
      customerId: '',
      city: 'Dhaka',
      rating: 5,
      comment: 'Lovely',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.productId).toBe('Pick a product');
      expect(result.errors.customerId).toBe('Pick a customer');
    }
  });

  it('trims and accepts a complete manual review', () => {
    expect(
      reviewFormToInput({ productId, customerId, city: ' Sylhet ', rating: 5, comment: ' Great ' }),
    ).toEqual({
      ok: true,
      input: { productId, customerId, city: 'Sylhet', rating: 5, comment: 'Great' },
    });
  });
});

describe('ReviewsTable', () => {
  it('shows product, stars, excerpt, author, chips and date', () => {
    const out = text(
      render([
        review(),
        review({
          id: 'b',
          source: 'admin',
          createdByName: 'Sani',
          status: 'approved',
          verifiedPurchase: false,
        }),
      ]),
    );
    expect(out).toContain('Oud Royale');
    expect(out).toContain('4.0');
    expect(out).toContain('Lasts all day');
    expect(out).toContain('Rahim Uddin');
    expect(out).toContain('Dhaka');
    expect(out).toContain('Verified');
    expect(out).toContain('Website');
    expect(out).toContain('Added by Sani');
    expect(out).toContain('09/12/26');
  });

  it('offers approve and reject for pending reviews, and only the opposite once moderated', () => {
    const pending = render([review()]);
    expect(pending).toContain('aria-label="Approve review by Rahim Uddin"');
    expect(pending).toContain('aria-label="Reject review by Rahim Uddin"');
    const approved = render([review({ status: 'approved' })]);
    expect(approved).not.toContain('aria-label="Approve review by Rahim Uddin"');
    expect(approved).toContain('aria-label="Reject review by Rahim Uddin"');
  });

  it('marks selected rows', () => {
    expect(render([review()], [review().id])).toContain('aria-selected="true"');
  });
});

describe('featured reviews picker', () => {
  const id = (n: number) => `123e4567-e89b-12d3-a456-4266141741${String(n).padStart(2, '0')}`;

  it('toggles picks and refuses a seventh', () => {
    const six = Array.from({ length: MAX_FEATURED_REVIEWS }, (_, i) => id(i));
    expect(togglePick([id(0)], id(1))).toEqual([id(0), id(1)]);
    expect(togglePick([id(0), id(1)], id(0))).toEqual([id(1)]);
    expect(togglePick(six, id(9))).toBeNull();
    expect(togglePick(six, id(0))).toHaveLength(MAX_FEATURED_REVIEWS - 1);
  });

  it('lists picks first in order and drops picks that are no longer approved', () => {
    const approved = [review({ id: id(1) }), review({ id: id(2) }), review({ id: id(3) })];
    const { rows, livePicks } = pickerRows(approved, [id(3), id(8), id(1)]);
    expect(livePicks).toEqual([id(3), id(1)]);
    expect(rows.map((r) => r.id)).toEqual([id(3), id(1), id(2)]);
  });

  it('table hides select-all and row actions when not given', () => {
    const html = renderToStaticMarkup(
      <ReviewsTable
        items={[review({ status: 'approved' })]}
        selectedIds={new Set()}
        busyIds={new Set()}
        onToggle={() => undefined}
      />,
    );
    expect(html).not.toContain('Select all on this page');
    expect(html).not.toContain('Delete review');
    expect(html).toContain('Select review by Rahim Uddin');
  });
});
