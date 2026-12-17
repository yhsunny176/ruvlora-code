import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PerformanceSection } from '@/components/product/performance-section';
import type { FragrancePerformance } from '@/lib/product-details';

const base: FragrancePerformance = {
  longevityLabel: '',
  longevityScore: null,
  sillageLabel: '',
  sillageScore: null,
  bestSeason: '',
  bestTime: '',
};

const render = (p: Partial<FragrancePerformance>): string =>
  renderToStaticMarkup(<PerformanceSection performance={{ ...base, ...p }} />);

const filled = (html: string): number => html.match(/data-pdp-meter-fill="true"/g)?.length ?? 0;

describe('PDP Longevity & projection section', () => {
  it.each([
    [3, '4–6 hrs', '6h'],
    [4, '6–10 hrs', '10h'],
    [5, '12+ hrs', '12h'],
  ] as const)('longevity score %i shows %s with axis to %s', (score, headline, lastTick) => {
    const html = render({ longevityScore: score });
    expect(html).toContain('Longevity &amp; projection');
    expect(html).toContain(headline);
    expect(html).toContain(`>${lastTick}<`);
    expect(html).toContain('Opening');
    expect(html).toContain('Dry-down');
    expect(html).not.toContain('role="meter"');
  });

  it.each([
    [2, 1, 'Close to skin'],
    [3, 2, 'Arm&#x27;s length'],
    [4, 3, 'Fills a room'],
    [5, 4, 'Whole room'],
  ] as const)('sillage score %i fills %i of 4 segments (%s)', (score, segments, valueText) => {
    const html = render({ sillageScore: score });
    expect(html).toContain('role="meter"');
    expect(html).toContain(`aria-valuenow="${segments}"`);
    expect(html).toContain(`aria-valuetext="${valueText}"`);
    expect(filled(html)).toBe(segments);
    expect(html.match(/data-pdp-projection-ring="true"/g)?.length).toBe(segments);
    expect(html).not.toContain('data-pdp-longevity-line');
  });

  it('shows both cards side by side when both values exist', () => {
    const html = render({ longevityScore: 4, sillageScore: 3 });
    expect(html).toContain('data-pdp-longevity-line');
    expect(html).toContain('role="meter"');
    expect(html).toContain('lg:grid-cols-2');
  });

  it('renders nothing when the product has neither value', () => {
    expect(render({})).toBe('');
    expect(render({ longevityScore: 1, sillageScore: 1 })).toBe('');
  });
});
