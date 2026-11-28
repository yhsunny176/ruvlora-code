import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminTurnstileField } from '@/components/auth/admin-turnstile-field';

describe('AdminTurnstileField', () => {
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
    const html = renderToStaticMarkup(<AdminTurnstileField />);
    expect(html).toContain('data-turnstile-configured="false"');
    expect(html).toContain('READY');
  });

  it('renders real Cloudflare Turnstile widget container when NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured', () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = '1x00000000000000000000AA';
    const html = renderToStaticMarkup(<AdminTurnstileField />);
    expect(html).toContain('data-turnstile-configured="true"');
    expect(html).not.toContain('VERIFIED');
  });
});
