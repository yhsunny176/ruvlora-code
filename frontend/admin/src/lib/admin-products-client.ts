import { adminApiFetch } from './query-client';
import {
  uploadAdminMediaAsset,
  type AdminMediaAsset,
  type AdminMediaFolder,
  type UploadMediaOptions,
} from './admin-media-client';
import type {
  AdminProductBulkImportResult,
  AdminStockState,
  Brand,
  ProductInformationCreate,
  ProductInformationUpdate,
  ProductVariantType,
  ProductWorkspaceDraft,
  ProductWorkspaceSave,
  BrandCategory,
} from '@ruvlora/shared';

export interface AdminBrandRecord {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  description?: string | null;
  countryOfOrigin: string | null;
  category?: BrandCategory | null;
  isActive: boolean;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminProductNoteRelation {
  noteId: string;
  name: string;
  slug: string;
  category: string;
  noteType: 'top' | 'heart' | 'base';
}

export interface AdminProductVariantRecord {
  id: string;
  productId: string;
  variantType: ProductVariantType;
  variantName: string | null;
  sku: string;
  volumeMl: number;
  purchasePrice: string | null;
  price: string;
  compareAtPrice: string | null;
  discountType: string | null;
  discountValue: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  isActive: boolean;
  isMain?: boolean;
  note?: string | null;
}

export interface AdminProductImageRecord {
  id: string;
  productId: string;
  variantId: string | null;
  imageUrl: string;
  altText: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface AdminProductFaqRecord {
  id: string;
  productId: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminRelatedProductRecord {
  relatedProductId: string;
  sortOrder: number;
  name: string;
  slug: string;
  basePrice: string;
  primaryImage?: string | null;
}

export interface AdminProductRecord {
  id: string;
  brandId: string | null;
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
  basePurchasePrice: string | null;
  basePrice: string;
  discountType: string | null;
  discountValue: string | null;
  sortOrder: number;
  metaTitle: string | null;
  metaDescription: string | null;
  ogImageUrl: string | null;
  canonicalUrl: string | null;
  noindex: boolean;
  createdAt: string;
  updatedAt: string;
  notes: AdminProductNoteRelation[];
  variants: AdminProductVariantRecord[];
  images: AdminProductImageRecord[];
  faqs: AdminProductFaqRecord[];
  relatedProducts: AdminRelatedProductRecord[];
}

export interface AdminProductListItem {
  id: string;
  name: string;
  slug: string;
  concentration: string;
  gender: string;
  skuPrefix: string | null;
  isActive: boolean;
  brandId: string | null;
  brandName: string | null;
  /** Main variant SKU (falls back to the smallest bottle). */
  sku: string | null;
  /** Main variant prices, falling back to the product's base prices. */
  purchasePrice: string | null;
  price: string;
  discountType: string | null;
  discountValue: string | null;
  variantCount: number;
  totalStock: number;
  stockState: AdminStockState;
  primaryImage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProductStats {
  total: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  addedThisMonth: number;
}

export interface AdminProductBulkStatusResult {
  updated: string[];
  skipped: Array<{ id: string; name: string | null; reasons: string[] }>;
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
  search?: string | undefined;
  status?: 'all' | 'active' | 'draft' | undefined;
  stockState?: AdminStockState | undefined;
  brandId?: string | undefined;
  concentration?: string | undefined;
  gender?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export type UploadedMediaResult = AdminMediaAsset;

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
  if (params.stockState) qs.set('stockState', params.stockState);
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

export async function getAdminProductStats(): Promise<AdminProductStats> {
  return adminApiFetch<AdminProductStats>('/admin/products/stats');
}

export async function bulkSetAdminProductStatus(
  ids: string[],
  isActive: boolean,
): Promise<AdminProductBulkStatusResult> {
  return adminApiFetch<AdminProductBulkStatusResult>('/admin/products/bulk-status', {
    method: 'PATCH',
    body: JSON.stringify({ ids, isActive }),
  });
}

/** Creates up to 50 draft products in one request (CSV bulk import). */
export async function bulkImportAdminProducts(
  products: ProductWorkspaceDraft[],
): Promise<AdminProductBulkImportResult> {
  return adminApiFetch<AdminProductBulkImportResult>('/admin/products/bulk-import', {
    method: 'POST',
    body: JSON.stringify({ products }),
  });
}

export async function getAdminProduct(id: string): Promise<AdminProductRecord> {
  return adminApiFetch<AdminProductRecord>(`/admin/products/${encodeURIComponent(id)}`);
}

export async function saveAdminProductWorkspace(
  payload: ProductWorkspaceSave,
  productId?: string,
): Promise<AdminProductRecord> {
  if (productId) {
    return adminApiFetch<AdminProductRecord>(
      `/admin/products/${encodeURIComponent(productId)}/workspace`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  }
  return adminApiFetch<AdminProductRecord>('/admin/products/workspace', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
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

export async function uploadAdminMedia(
  file: File,
  folder: AdminMediaFolder = 'products',
  metadata?: Omit<UploadMediaOptions, 'folder'>,
): Promise<UploadedMediaResult> {
  return uploadAdminMediaAsset(file, {
    folder,
    ...metadata,
  });
}

export async function listBrands(): Promise<AdminBrandRecord[]> {
  return adminApiFetch<AdminBrandRecord[]>('/catalog/brands');
}

export async function listAdminBrands(): Promise<AdminBrandRecord[]> {
  return adminApiFetch<AdminBrandRecord[]>('/catalog/brands/admin');
}

export async function createBrand(payload: Brand): Promise<AdminBrandRecord> {
  return adminApiFetch<AdminBrandRecord>('/catalog/brands', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateBrand(id: string, payload: Partial<Brand>): Promise<AdminBrandRecord> {
  return adminApiFetch<AdminBrandRecord>(`/catalog/brands/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteBrand(id: string): Promise<{ deleted: boolean; id: string }> {
  return adminApiFetch<{ deleted: boolean; id: string }>(
    `/catalog/brands/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}
