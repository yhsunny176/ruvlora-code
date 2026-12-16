import { describe, expect, it } from 'vitest';
import { scrubSentryEvent } from '../src/sentry-scrub';

describe('scrubSentryEvent', () => {
  it('keeps only the path of the request url and drops user, cookies, headers, body', () => {
    const event = scrubSentryEvent({
      user: { email: 'a@b.c', ip_address: '1.2.3.4' },
      request: {
        url: 'https://ruvlora.com/reset-password?token=abc#x',
        query_string: 'token=abc',
        cookies: { session: 's' },
        headers: { Cookie: 'c' },
        data: { phone: '01700000000' },
      },
    });
    expect(event).toEqual({ request: { url: 'https://ruvlora.com/reset-password' } });
  });

  it('strips query strings from breadcrumbs and drops console breadcrumbs', () => {
    const event = scrubSentryEvent({
      breadcrumbs: [
        { category: 'console', message: 'phone 01700000000' },
        { category: 'navigation', data: { from: '/customers?q=0170', to: '/orders?phone=0170' } },
        { category: 'fetch', data: { url: '/api/v1/orders?search=0170', method: 'GET' } },
        { category: 'ui.click', message: 'button.retry' },
      ],
    });
    expect(event.breadcrumbs).toEqual([
      { category: 'navigation', data: { from: '/customers', to: '/orders' } },
      { category: 'fetch', data: { url: '/api/v1/orders', method: 'GET' } },
      { category: 'ui.click', message: 'button.retry' },
    ]);
  });

  it('leaves an event without request or breadcrumbs unchanged', () => {
    expect(scrubSentryEvent({ message: 'boom' })).toEqual({ message: 'boom' });
  });
});
