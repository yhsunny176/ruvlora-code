import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { ScrollToTopButton } from '@/components/layout/scroll-to-top-button';
import { SmoothScrollProvider } from '@/components/providers/smooth-scroll-provider';

describe('ScrollToTopButton', () => {
  it('renders an accessible floating scroll-to-top button hidden at rest with editorial tokens', () => {
    const html = renderToStaticMarkup(<ScrollToTopButton />);

    expect(html).toContain('data-scroll-to-top-btn="true"');
    expect(html).toContain('aria-label="Scroll to top"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain('h-11 w-11');
    expect(html).toContain('sm:h-12 sm:w-12');
    expect(html).toContain('rounded-full');
    expect(html).toContain('pointer-events-none');
    expect(html).toContain('opacity-0');
    expect(html).toContain('duration-300');
    expect(html).toContain('ease-[var(--ease-editorial)]');
    expect(html).toContain('motion-reduce:transition-none');
    expect(html).toContain('var(--color-ink-brand)');
    expect(html).toContain('var(--color-accent-gold)');
  });

  it('renders cleanly inside SmoothScrollProvider', () => {
    const html = renderToStaticMarkup(
      <SmoothScrollProvider>
        <div>Content</div>
        <ScrollToTopButton threshold={300} />
      </SmoothScrollProvider>,
    );

    expect(html).toContain('Content');
    expect(html).toContain('data-scroll-to-top-btn="true"');
  });
});
