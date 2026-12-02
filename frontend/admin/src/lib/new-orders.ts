'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AdminNewOrdersSchema, type AdminNewOrders } from '@ruvlora/shared';
import { adminApiFetch } from './query-client';
import { AdminOrdersDataError, type AdminOrderListParams } from './admin-orders-client';
import { isAdminAuthApiConfigured } from './auth-client';

/**
 * "New orders" notice (Task 5.3f). The admin polls `GET /admin/orders/new-count` instead of
 * Supabase Realtime: admin auth is our own JWT, so Realtime would need anon read access to
 * `orders` (customer phones and addresses). Polling stops while the tab is hidden.
 */

export const NEW_ORDERS_SEEN_KEY = 'ruvlora_admin_orders_seen_at';
const SEEN_EVENT = 'ruvlora:new-orders-seen';
export const NEW_ORDERS_POLL_MS = 20_000;

export const newOrdersKey = (since: string | null) =>
  ['admin-orders', 'new-count', since ?? 'baseline'] as const;

export async function fetchNewOrders(since: string | null): Promise<AdminNewOrders> {
  const path = since
    ? `/admin/orders/new-count?since=${encodeURIComponent(since)}`
    : '/admin/orders/new-count';
  const data = await adminApiFetch<unknown>(path);
  const parsed = AdminNewOrdersSchema.safeParse(data);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new AdminOrdersDataError(
      'the new order count',
      first ? `(${first.path.map(String).join('.') || 'root'}: ${first.message})` : '',
    );
  }
  return parsed.data;
}

function toTime(iso: string | null | undefined): number {
  if (!iso) return Number.NaN;
  return Date.parse(iso);
}

/** The later of two timestamps (compared as instants); null-safe. */
export function laterIso(current: string | null, candidate: string | null): string | null {
  const a = toTime(current);
  const b = toTime(candidate);
  if (Number.isNaN(b)) return Number.isNaN(a) ? null : current;
  if (Number.isNaN(a)) return candidate;
  return b > a ? candidate : current;
}

/** When this browser last saw the newest orders; null before the first poll. */
export function readSeenAt(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(NEW_ORDERS_SEEN_KEY);
    return value && !Number.isNaN(Date.parse(value)) ? value : null;
  } catch {
    return null;
  }
}

/** Moves the seen time forward only, and tells every hook in this tab. */
export function writeSeenAt(candidate: string): void {
  if (typeof window === 'undefined') return;
  const current = readSeenAt();
  const next = laterIso(current, candidate);
  if (!next || next === current) return;
  try {
    window.localStorage.setItem(NEW_ORDERS_SEEN_KEY, next);
  } catch {
    // Private mode / storage full: the notice simply keeps showing until reload.
  }
  window.dispatchEvent(new Event(SEEN_EVENT));
}

function subscribeSeenAt(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent): void => {
    if (event.key === NEW_ORDERS_SEEN_KEY) onChange();
  };
  window.addEventListener(SEEN_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SEEN_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * True when this list view would show a just-placed storefront order on screen
 * (first page, newest first, nothing that could filter it out).
 */
export function listShowsNewOrders(params: AdminOrderListParams): boolean {
  if (params.view === 'trash') return false;
  if ((params.page ?? 1) > 1) return false;
  if (params.sort && params.sort !== 'newest') return false;
  if (params.q || params.to || params.zoneId) return false;
  if (params.source && params.source !== 'web') return false;
  if (params.status?.length && !params.status.includes('pending')) return false;
  return true;
}

export function formatNewOrderBadge(count: number): string | null {
  if (count <= 0) return null;
  return count > 99 ? '99+' : String(count);
}

export interface NewOrdersState {
  count: number;
  /** Mark everything counted so far as seen (the list now shows it). */
  markSeen: () => void;
}

/** Shared by the sidebar badge and the Orders notice; TanStack dedupes the polling. */
export function useNewOrders(): NewOrdersState {
  const seenAt = React.useSyncExternalStore(subscribeSeenAt, readSeenAt, () => null);
  const query = useQuery({
    queryKey: newOrdersKey(seenAt),
    queryFn: () => fetchNewOrders(seenAt),
    enabled: isAdminAuthApiConfigured(),
    refetchInterval: NEW_ORDERS_POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const data = query.data;

  // First poll in this browser: start counting from the server's "now".
  React.useEffect(() => {
    if (!seenAt && data) writeSeenAt(data.serverTime);
  }, [seenAt, data]);

  const latestAt = data?.latestAt ?? null;
  const markSeen = React.useCallback(() => {
    if (latestAt) writeSeenAt(latestAt);
  }, [latestAt]);

  return { count: seenAt ? (data?.count ?? 0) : 0, markSeen };
}
