import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as queryClient from '@/lib/query-client';
import {
  NEW_ORDERS_SEEN_KEY,
  fetchNewOrders,
  formatNewOrderBadge,
  laterIso,
  listShowsNewOrders,
  readSeenAt,
  writeSeenAt,
} from '@/lib/new-orders';

/** The admin tests run in Node: a minimal window with an in-memory localStorage. */
function fakeWindow(): Window {
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, String(value)),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  };
  return Object.assign(new EventTarget(), { localStorage }) as unknown as Window;
}

beforeEach(() => {
  vi.stubGlobal('window', fakeWindow());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('fetchNewOrders', () => {
  it('asks without since for the first poll', async () => {
    const spy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({
      count: 0,
      latestAt: null,
      serverTime: '2026-12-01T10:00:00.000Z',
    });
    await fetchNewOrders(null);
    expect(spy).toHaveBeenCalledWith('/admin/orders/new-count');
  });

  it('sends since encoded and parses the answer', async () => {
    const spy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({
      count: 3,
      latestAt: '2026-12-01T10:05:00.000Z',
      serverTime: '2026-12-01T10:06:00.000Z',
    });
    const result = await fetchNewOrders('2026-12-01T10:00:00+06:00');
    expect(spy).toHaveBeenCalledWith(
      '/admin/orders/new-count?since=2026-12-01T10%3A00%3A00%2B06%3A00',
    );
    expect(result.count).toBe(3);
  });

  it('rejects an answer in the wrong shape', async () => {
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({ count: 'many' });
    await expect(fetchNewOrders(null)).rejects.toThrow(/unexpected format/);
  });
});

describe('seen-at storage', () => {
  it('reads nothing when unset or not a timestamp', () => {
    expect(readSeenAt()).toBeNull();
    window.localStorage.setItem(NEW_ORDERS_SEEN_KEY, 'garbage');
    expect(readSeenAt()).toBeNull();
  });

  it('only moves forward', () => {
    writeSeenAt('2026-12-01T10:05:00.000Z');
    writeSeenAt('2026-12-01T10:00:00.000Z');
    expect(readSeenAt()).toBe('2026-12-01T10:05:00.000Z');
    writeSeenAt('2026-12-01T10:07:00.000Z');
    expect(readSeenAt()).toBe('2026-12-01T10:07:00.000Z');
  });

  it('tells other hooks in this tab when it changes', () => {
    const listener = vi.fn();
    window.addEventListener('ruvlora:new-orders-seen', listener);
    writeSeenAt('2026-12-01T10:05:00.000Z');
    writeSeenAt('2026-12-01T10:05:00.000Z');
    window.removeEventListener('ruvlora:new-orders-seen', listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('laterIso', () => {
  it('compares instants, not strings', () => {
    expect(laterIso('2026-12-01T16:00:00+06:00', '2026-12-01T10:30:00.000Z')).toBe(
      '2026-12-01T10:30:00.000Z',
    );
    expect(laterIso(null, '2026-12-01T10:30:00.000Z')).toBe('2026-12-01T10:30:00.000Z');
  });
});

describe('listShowsNewOrders', () => {
  it('is true for the first page of all or pending orders', () => {
    expect(listShowsNewOrders({})).toBe(true);
    expect(listShowsNewOrders({ status: ['pending'] })).toBe(true);
    expect(listShowsNewOrders({ source: 'web', page: 1 })).toBe(true);
  });

  it('is false when the view could hide a new order', () => {
    expect(listShowsNewOrders({ page: 2 })).toBe(false);
    expect(listShowsNewOrders({ status: ['delivered'] })).toBe(false);
    expect(listShowsNewOrders({ q: 'rahim' })).toBe(false);
    expect(listShowsNewOrders({ sort: 'oldest' })).toBe(false);
    expect(listShowsNewOrders({ to: '2026-11-30' })).toBe(false);
    expect(listShowsNewOrders({ zoneId: 'x' })).toBe(false);
    expect(listShowsNewOrders({ source: 'phone' })).toBe(false);
    expect(listShowsNewOrders({ view: 'trash' })).toBe(false);
  });
});

describe('formatNewOrderBadge', () => {
  it('caps at 99+', () => {
    expect(formatNewOrderBadge(0)).toBeNull();
    expect(formatNewOrderBadge(7)).toBe('7');
    expect(formatNewOrderBadge(140)).toBe('99+');
  });
});
