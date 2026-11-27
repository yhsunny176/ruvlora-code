import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { TurnstileField } from '@/components/auth/turnstile-field';

describe('TurnstileField', () => {
  const originalSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  afterEach(() => {
    if (originalSiteKey === undefined) {
      delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    } else {
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = originalSiteKey;
    }
  });

  it('renders readiness notice when NEXT_PUBLIC_TURNSTILE_SITE_KEY is not configured', () => {
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    const html = renderToStaticMarkup(<TurnstileField />);
    expect(html).toContain('data-turnstile-configured="false"');
    expect(html).toContain('Cloudflare Turnstile ready');
  });

  it('renders real Cloudflare Turnstile widget container when NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured', () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = '1x00000000000000000000AA';
    const html = renderToStaticMarkup(<TurnstileField />);
    expect(html).toContain('data-turnstile-configured="true"');
    expect(html).not.toContain('Verified');
  });
});
