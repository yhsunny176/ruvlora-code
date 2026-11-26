import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  EDITORIAL_INK_ACTIVE,
  EDITORIAL_INK_MUTED,
  EDITORIAL_STATEMENT,
  TextSection,
} from '@/components/home/text-section';

describe('TextSection (Section 9 — ruvlora-design/text-section.jpg)', () => {
  it('defines exact editorial statement copy and contrast ink constants', () => {
    expect(EDITORIAL_STATEMENT).toBe(
      'Bringing together Middle Eastern, niche and designer fragrances under RUVLORA, with every bottle 100% authentic and a collection curated for those who want to smell as premium as they look.',
    );
    expect(EDITORIAL_INK_MUTED).toBe('#9E9D99');
    expect(EDITORIAL_INK_ACTIVE).toBe('#26150E');
  });

  it('renders semantic section landmark, porcelain surface, and unified 1440px container', () => {
    const html = renderToStaticMarkup(<TextSection />);

    expect(html).toContain('<section');
    expect(html).toContain('aria-label="Ruvlora editorial philosophy"');
    expect(html).toContain('data-text-section="true"');
    expect(html).toContain('bg-[var(--color-surface-background)]');
    expect(html).toContain('py-[88px]');
    expect(html).toContain('max-w-[1440px]');
    expect(html).toContain('xl:px-20');
  });

  it('renders centered Instrument Serif typography with active dark ink at rest and word spans', () => {
    const html = renderToStaticMarkup(<TextSection />);

    expect(html).toContain('data-editorial-statement="true"');
    expect(html).toContain('font-serif');
    expect(html).toContain('text-[36px]');
    expect(html).toContain('leading-[1.38]');
    expect(html).toContain('text-center');
    expect(html).toContain('max-w-[840px]');
    expect(html).toContain('text-[var(--color-ink-editorial-active)]');

    const expectedWords = EDITORIAL_STATEMENT.split(/\s+/);
    const renderedWordCount = (html.match(/data-editorial-word="true"/g) ?? []).length;
    expect(renderedWordCount).toBe(expectedWords.length);

    const plainText = html
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    expect(plainText).toBe(EDITORIAL_STATEMENT);
  });

  it('supports custom statement and ariaLabel overrides cleanly', () => {
    const html = renderToStaticMarkup(
      <TextSection
        statement="Crafted for enduring presence."
        ariaLabel="Custom fragrance statement"
      />,
    );

    expect(html).toContain('aria-label="Custom fragrance statement"');
    expect((html.match(/data-editorial-word="true"/g) ?? []).length).toBe(4);
    expect(html.replace(/<[^>]+>/g, '').trim()).toBe('Crafted for enduring presence.');
  });
});
