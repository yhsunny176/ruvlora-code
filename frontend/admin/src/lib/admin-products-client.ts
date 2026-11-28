import { adminApiFetch } from './query-client';
import type {
  Brand,
  FragranceNote,
  ProductInformationCreate,
  ProductInformationUpdate,
} from '@ruvlora/shared';

export interface AdminBrandRecord {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  countryOfOrigin: string | null;
  isActive: boolean;
}

export interface AdminFragranceNoteRecord {
  id: string;
  name: string;
  slug: string;
  category: string;
  iconUrl: string | null;
}

export interface AdminProductNoteRelation {
  noteId: string;
  name: string;
  slug: string;
  category: string;
  noteType: 'top' | 'heart' | 'base';
}

export interface AdminProductRecord {
  id: string;
  brandId: string;
  brandName: string | null;
  brandSlug: string | null;
  name: string;
  slug: string;
  shortDescription: string | null;
  descriptionJson: Record<string, unknown>;
  features: string[];
  concentration: string;
  gender: string;
  scentFamily: string | null;
  skuPrefix: string | null;
  tags: string[];
  seasons: string[];
  occasions: string[];
  longevity: string | null;
  sillage: string | null;
  perfumer: string | null;
  releaseYear: number | null;
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  stockStatus: string;
  basePrice: string;
  sortOrder: number;
  metaTitle: string | null;
  metaDescription: string | null;
  ogImageUrl: string | null;
  canonicalUrl: string | null;
  noindex: boolean;
  createdAt: string;
  updatedAt: string;
  notes: AdminProductNoteRelation[];
  variants: Array<Record<string, unknown>>;
  images: Array<Record<string, unknown>>;
}

export interface AdminProductListItem {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  concentration: string;
  gender: string;
  scentFamily: string | null;
  skuPrefix: string | null;
  stockStatus: string;
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  basePrice: string;
  brandId: string;
  brandName: string | null;
  brandSlug: string | null;
  variantCount: number;
  totalStock: number;
  primaryImage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProductListResponse {
  data: AdminProductListItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminProductListParams {
  search?: string;
  status?: 'all' | 'active' | 'draft';
  brandId?: string;
  concentration?: string;
  gender?: string;
  page?: number;
  limit?: number;
}

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 240);
}

export async function listAdminProducts(
  params: AdminProductListParams = {},
): Promise<AdminProductListResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.brandId) qs.set('brandId', params.brandId);
  if (params.concentration) qs.set('concentration', params.concentration);
  if (params.gender) qs.set('gender', params.gender);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const queryString = qs.toString();
  return adminApiFetch<AdminProductListResponse>(
    queryString ? `/admin/products?${queryString}` : '/admin/products',
  );
}

export async function getAdminProduct(id: string): Promise<AdminProductRecord> {
  return adminApiFetch<AdminProductRecord>(`/admin/products/${encodeURIComponent(id)}`);
}

export async function createAdminProductInformation(
  payload: ProductInformationCreate,
): Promise<AdminProductRecord> {
  return adminApiFetch<AdminProductRecord>('/admin/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminProductInformation(
  id: string,
  payload: ProductInformationUpdate,
): Promise<AdminProductRecord> {
  return adminApiFetch<AdminProductRecord>(`/admin/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminProduct(id: string): Promise<{ deleted: boolean; id: string }> {
  return adminApiFetch<{ deleted: boolean; id: string }>(
    `/admin/products/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}

export async function listBrands(): Promise<AdminBrandRecord[]> {
  return adminApiFetch<AdminBrandRecord[]>('/catalog/brands');
}

export async function createBrand(payload: Brand): Promise<AdminBrandRecord> {
  return adminApiFetch<AdminBrandRecord>('/catalog/brands', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function listFragranceNotes(): Promise<AdminFragranceNoteRecord[]> {
  return adminApiFetch<AdminFragranceNoteRecord[]>('/catalog/notes');
}

export async function createFragranceNote(
  payload: FragranceNote,
): Promise<AdminFragranceNoteRecord> {
  return adminApiFetch<AdminFragranceNoteRecord>('/catalog/notes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
