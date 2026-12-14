import { describe, expect, it, vi } from 'vitest';
import { submitProductReview } from '@/lib/reviews-client';

const valid = {
  name: 'Rafi Ahmed',
  city: 'Dhaka',
  rating: 4,
  comment: 'Lasts all day.',
  phone: '',
  turnstileToken: 'token-value-1234',
};

const reply = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('submitProductReview', () => {
  it('posts the parsed review to the product endpoint and resolves ok on 202', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(reply(202, { status: 'pending' }));
    const result = await submitProductReview('khamrah', valid, fetchImpl);

    expect(result).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('/api/v1/catalog/products/khamrah/reviews');
    expect(init.method).toBe('POST');
    // Empty optional phone is dropped, not sent as "".
    expect(JSON.parse(init.body)).toEqual({
      name: 'Rafi Ahmed',
      city: 'Dhaka',
      rating: 4,
      comment: 'Lasts all day.',
      turnstileToken: 'token-value-1234',
    });
  });

  it('rejects invalid input before calling the API', async () => {
    const fetchImpl = vi.fn();
    const result = await submitProductReview('khamrah', { ...valid, rating: 0 }, fetchImpl);
    expect(result).toEqual({ ok: false, message: 'Pick 1 to 5 stars' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('asks for the security check when the token is missing', async () => {
    const result = await submitProductReview(
      'khamrah',
      { ...valid, turnstileToken: undefined },
      vi.fn(),
    );
    expect(result.ok).toBe(false);
  });

  it('maps throttling, server messages and network failures to readable errors', async () => {
    expect(await submitProductReview('k', valid, vi.fn().mockResolvedValue(reply(429)))).toEqual({
      ok: false,
      message: 'You have sent several reviews recently. Please try again later.',
    });
    expect(
      await submitProductReview(
        'k',
        valid,
        vi.fn().mockResolvedValue(reply(403, { message: 'Security check failed' })),
      ),
    ).toEqual({ ok: false, message: 'Security check failed' });
    expect(
      await submitProductReview('k', valid, vi.fn().mockRejectedValue(new Error('offline'))),
    ).toEqual({
      ok: false,
      message: 'Could not reach Ruvlora right now. Please check your connection and try again.',
    });
  });
});
