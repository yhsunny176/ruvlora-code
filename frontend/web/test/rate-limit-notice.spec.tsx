import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AuthApiError } from '@/lib/auth-client';
import { RateLimitNotice, formatWait, retryAfterFrom } from '@/components/auth/rate-limit-notice';

describe('rate-limit notice', () => {
  it('reads the wait only from a 429 that says how long', () => {
    const limited = new AuthApiError({ statusCode: 429, message: 'x', retryAfterSeconds: 300 });
    expect(retryAfterFrom(limited)).toBe(300);
    expect(retryAfterFrom(new AuthApiError({ statusCode: 429, message: 'x' }))).toBeNull();
    expect(
      retryAfterFrom(new AuthApiError({ statusCode: 403, message: 'x', retryAfterSeconds: 9 })),
    ).toBeNull();
    expect(retryAfterFrom(new Error('offline'))).toBeNull();
  });

  it('formats the wait as m:ss', () => {
    expect(formatWait(5)).toBe('0:05');
    expect(formatWait(65)).toBe('1:05');
    expect(formatWait(900)).toBe('15:00');
  });

  it('renders an inline alert with the countdown and a screen-reader wait', () => {
    const html = renderToStaticMarkup(
      <RateLimitNotice until={Date.now() + 65_000} onExpire={() => {}} />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('Too many attempts');
    expect(html).toContain('1:05');
    expect(html).toContain('about 2 minutes');
  });

  it('renders nothing once the wait is over', () => {
    expect(
      renderToStaticMarkup(<RateLimitNotice until={Date.now() - 1} onExpire={() => {}} />),
    ).toBe('');
  });
});
