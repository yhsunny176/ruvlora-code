import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { TestimonialsSection } from '@/components/home/testimonials-section';

const review = (overrides: Record<string, unknown> = {}) => ({
  id: '123e4567-e89b-12d3-a456-426614174023',
  name: 'Rahim',
  city: 'Dhaka',
  rating: 4,
  comment: 'Lasts all day',
  verifiedPurchase: true,
  createdAt: '2026-12-09T04:00:00.000Z',
  ...overrides,
});

describe('TestimonialsSection', () => {
  it('shows the serif quote, stars, first name + city and the Verified chip', () => {
    const html = renderToStaticMarkup(<TestimonialsSection reviews={[review()]} />);
    expect(html).toContain('What Our Customers Say');
    expect(html).toContain('“Lasts all day”');
    expect(html).toContain('font-serif');
    expect(html).toContain('aria-label="4 out of 5 stars"');
    expect(html).toContain('Rahim');
    expect(html).toContain(', Dhaka');
    expect(html).toContain('Verified');
  });

  it('uses the admin title and omits the chip and city when absent', () => {
    const html = renderToStaticMarkup(
      <TestimonialsSection
        title="Loved in Dhaka"
        reviews={[review({ verifiedPurchase: false, city: null })]}
      />,
    );
    expect(html).toContain('Loved in Dhaka');
    expect(html).not.toContain('Verified');
    expect(html).not.toContain(', ');
  });
});
