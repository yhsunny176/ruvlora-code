import { describe, expect, it } from 'vitest';
import {
  ORDER_STATUS_LABELS,
  formatOrderDateTime,
  orderListHref,
  parseOrderListUrl,
} from '@/lib/order-list-format';

const params = (query: string) => new URLSearchParams(query);

describe('parseOrderListUrl', () => {
  it('reads nothing from an empty URL', () => {
    expect(parseOrderListUrl(params(''))).toEqual({});
  });

  it('reads every supported filter', () => {
    expect(
      parseOrderListUrl(
        params(
          'q=rahim&status=pending,confirmed&from=2026-11-01&to=2026-11-30&zoneId=123e4567-e89b-12d3-a456-426614174000&source=phone&page=3&sort=total_desc&risk=high',
        ),
      ),
    ).toEqual({
      q: 'rahim',
      status: ['pending', 'confirmed'],
      from: '2026-11-01',
      to: '2026-11-30',
      zoneId: '123e4567-e89b-12d3-a456-426614174000',
      source: 'phone',
      page: 3,
      sort: 'total_desc',
      risk: 'high',
    });
  });

  it('drops invalid values instead of failing the whole page', () => {
    expect(
      parseOrderListUrl(
        params(
          'status=pending,lost&from=30/11/2026&zoneId=x&source=email&page=-2&sort=random&q=%20&risk=extreme',
        ),
      ),
    ).toEqual({ status: ['pending'] });
  });
});

describe('orderListHref', () => {
  it('round-trips with parseOrderListUrl and leaves defaults out', () => {
    const filters = { q: '017', status: ['cancelled', 'returned'] as const, page: 2 };
    const href = orderListHref({ ...filters, status: [...filters.status] });
    expect(href).toBe('/orders?q=017&status=cancelled%2Creturned&page=2');
    expect(parseOrderListUrl(new URL(href, 'http://x').searchParams)).toEqual({
      ...filters,
      status: ['cancelled', 'returned'],
    });
    expect(orderListHref({ page: 1, sort: 'newest' })).toBe('/orders');
  });
});

describe('formatting', () => {
  it('labels every status', () => {
    expect(ORDER_STATUS_LABELS.pending).toBe('Pending');
    expect(Object.keys(ORDER_STATUS_LABELS)).toHaveLength(7);
  });

  it('shows date and time in Bangladesh time', () => {
    // 18:30 UTC is 00:30 the next day in Dhaka.
    expect(formatOrderDateTime('2026-11-30T18:30:00.000Z')).toBe('01/12/26, 12:30 am');
  });
});
