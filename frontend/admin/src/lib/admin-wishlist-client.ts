import {
  AdminWishlistCustomersSchema,
  AdminWishlistListSchema,
  type AdminWishlistCustomers,
  type AdminWishlistList,
  type WishlistStockFilter,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export interface WishlistReportParams {
  stock: WishlistStockFilter;
  search?: string | undefined;
  page: number;
  limit: number;
}

export function buildWishlistSearch(params: WishlistReportParams): string {
  const query = new URLSearchParams({ stock: params.stock });
  const search = params.search?.trim();
  if (search) query.set('search', search);
  query.set('page', String(params.page));
  query.set('limit', String(params.limit));
  return `?${query.toString()}`;
}

function parsed<T>(
  schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } },
  data: unknown,
  what: string,
): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  throw new Error(`The server sent ${what} in an unexpected format.`);
}

export async function listWishlistReport(params: WishlistReportParams): Promise<AdminWishlistList> {
  const data = await adminApiFetch<unknown>(`/admin/wishlists${buildWishlistSearch(params)}`);
  return parsed(AdminWishlistListSchema, data, 'the wishlist report');
}

export async function listWishlistCustomers(productId: string): Promise<AdminWishlistCustomers> {
  const data = await adminApiFetch<unknown>(
    `/admin/wishlists/${encodeURIComponent(productId)}/customers`,
  );
  return parsed(AdminWishlistCustomersSchema, data, 'the customer list');
}
