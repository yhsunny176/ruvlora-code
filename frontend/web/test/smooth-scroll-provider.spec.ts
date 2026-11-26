import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { MOTION_CONFIG, SmoothScrollProvider } from '@/components/providers/smooth-scroll-provider';

describe('SmoothScrollProvider & Restrained GSAP Motion Config', () => {
  it('exposes restrained quiet-luxury motion constants aligned with DESIGN.md §5', () => {
    expect(MOTION_CONFIG.revealDuration).toBeGreaterThanOrEqual(0.5);
    expect(MOTION_CONFIG.revealDuration).toBeLessThanOrEqual(0.75);
    expect(MOTION_CONFIG.revealYOffset).toBeLessThanOrEqual(24);
    expect(MOTION_CONFIG.revealEase).toBe('power2.out');
    expect(MOTION_CONFIG.lenis.smoothWheel).toBe(true);
    expect(MOTION_CONFIG.lenis.syncTouch).toBe(false);
  });

  it('renders children transparently on server render without wrapper DOM bloat', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        SmoothScrollProvider,
        null,
        React.createElement('div', { 'data-testid': 'child-node' }, 'Ruvlora Storefront'),
      ),
    );

    expect(html).toBe('<div data-testid="child-node">Ruvlora Storefront</div>');
  });
});
