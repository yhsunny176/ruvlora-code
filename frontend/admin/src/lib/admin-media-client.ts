import { adminApiFetch } from './query-client';

export type AdminMediaFolder = 'products' | 'brands' | 'banners';
export type AdminMediaAssetRole = 'thumbnail' | 'gallery' | 'general';

export interface AdminMediaAsset {
  id: string;
  fileName: string;
  displayName: string;
  altText: string | null;
  folder: AdminMediaFolder;
  assetRole: AdminMediaAssetRole;
  tags: string[];
  thumbnailUrl: string;
  cardUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  format: string;
  usageCount: number;
  /** 'draft' only for unsaved bulk-converter results. */
  status: 'draft' | 'ready';
  /** Compressed copy at the exact uploaded dimensions (null for older uploads and SVGs). */
  masterUrl: string | null;
  masterWidth: number | null;
  masterHeight: number | null;
  masterSizeBytes: number | null;
  originalSizeBytes: number | null;
  encodeQuality: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminMediaListResponse {
  data: AdminMediaAsset[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminMediaListParams {
  search?: string;
  folder?: 'all' | AdminMediaFolder;
  assetRole?: 'all' | AdminMediaAssetRole;
  page?: number;
  limit?: number;
}

export interface UploadMediaOptions {
  folder?: AdminMediaFolder | undefined;
  assetRole?: AdminMediaAssetRole | undefined;
  displayName?: string | undefined;
  altText?: string | undefined;
  tags?: string[] | undefined;
}

export interface UpdateMediaPayload {
  displayName?: string | undefined;
  altText?: string | null | undefined;
  assetRole?: AdminMediaAssetRole | undefined;
  tags?: string[] | undefined;
}

export interface ProductMatchContext {
  name?: string | undefined;
  slug?: string | undefined;
  brandName?: string | undefined;
  skuPrefix?: string | undefined;
}

const MATCH_STOP_WORDS = new Set([
  'eau',
  'de',
  'parfum',
  'perfume',
  'extrait',
  'cologne',
  'edp',
  'edt',
  'for',
  'men',
  'women',
  'unisex',
  'ml',
  'the',
  'and',
  'with',
]);

export async function listAdminMedia(
  params: AdminMediaListParams = {},
): Promise<AdminMediaListResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.folder && params.folder !== 'all') qs.set('folder', params.folder);
  if (params.assetRole && params.assetRole !== 'all') qs.set('assetRole', params.assetRole);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const queryString = qs.toString();
  return adminApiFetch<AdminMediaListResponse>(
    queryString ? `/admin/media?${queryString}` : '/admin/media',
  );
}

export async function uploadAdminMediaAsset(
  file: File,
  options: UploadMediaOptions = {},
): Promise<AdminMediaAsset> {
  const formData = new FormData();
  const folder = options.folder ?? 'products';
  formData.append('folder', folder);
  if (options.assetRole) {
    formData.append('assetRole', options.assetRole);
  }
  if (options.displayName?.trim()) {
    formData.append('displayName', options.displayName.trim());
  }
  if (options.altText?.trim()) {
    formData.append('altText', options.altText.trim());
  }
  if (options.tags && options.tags.length > 0) {
    formData.append('tags', JSON.stringify(options.tags));
  }
  formData.append('file', file);

  return adminApiFetch<AdminMediaAsset>('/admin/media/upload', {
    method: 'POST',
    body: formData,
  });
}

export async function updateAdminMediaAsset(
  id: string,
  payload: UpdateMediaPayload,
): Promise<AdminMediaAsset> {
  return adminApiFetch<AdminMediaAsset>(`/admin/media/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminMediaAsset(id: string): Promise<{ deleted: boolean; id: string }> {
  return adminApiFetch<{ deleted: boolean; id: string }>(`/admin/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function extractProductMatchKeywords(context?: ProductMatchContext): string[] {
  if (!context) return [];
  const rawTokens = [context.name, context.slug, context.brandName, context.skuPrefix]
    .filter((v): v is string => Boolean(v && v.trim()))
    .flatMap((v) => v.toLowerCase().split(/[^a-z0-9]+/))
    .filter((token) => token.length >= 3 && !MATCH_STOP_WORDS.has(token));

  return Array.from(new Set(rawTokens));
}

export function scoreMediaAssetMatch(asset: AdminMediaAsset, keywords: string[]): number {
  if (keywords.length === 0) return 0;

  const displayLower = asset.displayName.toLowerCase();
  const fileLower = asset.fileName.toLowerCase();
  const altLower = (asset.altText ?? '').toLowerCase();
  const tagsLower = asset.tags.map((t) => t.toLowerCase()).join(' ');

  let score = 0;
  for (const keyword of keywords) {
    if (tagsLower.includes(keyword)) score += 4;
    if (displayLower.includes(keyword)) score += 3;
    if (fileLower.includes(keyword)) score += 2;
    if (altLower.includes(keyword)) score += 1;
  }
  return score;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractFilenameFromUrl(url: string): string {
  const clean = url.split('?')[0] ?? url;
  const segments = clean.split('/').filter(Boolean);
  return segments[segments.length - 1] ?? url;
}

export function getMediaRoleLabel(role: AdminMediaAssetRole): string {
  switch (role) {
    case 'thumbnail':
      return 'Thumbnail';
    case 'gallery':
      return 'Product Details';
    case 'general':
      return 'General';
  }
}

/**
 * fetch-compatible transport over XMLHttpRequest: fetch() cannot report upload progress.
 * Plugged into adminApiFetch so auth refresh and error handling stay in one place.
 */
export function createProgressFetch(onUploadProgress: (fraction: number) => void): typeof fetch {
  return (input, init = {}) =>
    new Promise<Response>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      xhr.open(init.method ?? 'GET', url);
      xhr.withCredentials = init.credentials === 'include';
      new Headers(init.headers).forEach((value, key) => xhr.setRequestHeader(key, value));
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) onUploadProgress(event.loaded / event.total);
      };
      xhr.upload.onload = () => onUploadProgress(1);
      xhr.onload = () => {
        const headers = new Headers();
        xhr
          .getAllResponseHeaders()
          .trim()
          .split(/[\r\n]+/)
          .forEach((line) => {
            const index = line.indexOf(':');
            if (index > 0)
              headers.append(line.slice(0, index).trim(), line.slice(index + 1).trim());
          });
        resolve(new Response(xhr.responseText, { status: xhr.status, headers }));
      };
      xhr.onerror = () => reject(new TypeError('Network error while uploading'));
      xhr.ontimeout = () => reject(new TypeError('Upload timed out'));
      xhr.onabort = () => reject(new DOMException('Upload aborted', 'AbortError'));
      const signal = init.signal;
      if (signal) {
        if (signal.aborted) {
          reject(new DOMException('Upload aborted', 'AbortError'));
          return;
        }
        signal.addEventListener('abort', () => xhr.abort(), { once: true });
      }
      xhr.send((init.body as XMLHttpRequestBodyInit | null | undefined) ?? null);
    });
}

export interface ConvertMediaFileInput {
  file: File;
  batchId: string;
  clientId: string;
  folder: AdminMediaFolder;
  assetRole?: AdminMediaAssetRole | undefined;
  tags?: readonly string[] | undefined;
  signal?: AbortSignal | undefined;
  onProgress?: ((fraction: number) => void) | undefined;
}

/** Bulk converter: uploads one file and gets back its draft WebP asset. */
export async function convertMediaFile(input: ConvertMediaFileInput): Promise<AdminMediaAsset> {
  const formData = new FormData();
  formData.append('batchId', input.batchId);
  formData.append('clientId', input.clientId);
  formData.append('folder', input.folder);
  if (input.assetRole) formData.append('assetRole', input.assetRole);
  if (input.tags && input.tags.length > 0) formData.append('tags', JSON.stringify(input.tags));
  formData.append('file', input.file);

  return adminApiFetch<AdminMediaAsset>('/admin/media/convert', {
    method: 'POST',
    body: formData,
    signal: input.signal ?? null,
    fetchImpl: createProgressFetch(input.onProgress ?? (() => undefined)),
  });
}

/** Saves the batch's drafts (all, or only `assetIds`) to the media library. */
export async function commitMediaBatch(
  batchId: string,
  assetIds?: readonly string[],
): Promise<{ committed: number }> {
  return adminApiFetch<{ committed: number }>(`/admin/media/batches/${batchId}/commit`, {
    method: 'POST',
    body: JSON.stringify(assetIds && assetIds.length > 0 ? { ids: assetIds } : {}),
  });
}

/** Deletes the batch's unsaved drafts (all, or only `assetIds`). */
export async function discardMediaBatch(
  batchId: string,
  assetIds?: readonly string[],
): Promise<{ discarded: number }> {
  return adminApiFetch<{ discarded: number }>(`/admin/media/batches/${batchId}/discard`, {
    method: 'POST',
    body: JSON.stringify(assetIds && assetIds.length > 0 ? { ids: assetIds } : {}),
  });
}

/** Uploads one file at a time; a failed file does not discard the ones already uploaded. */
export async function uploadEach<F, R>(
  files: readonly F[],
  upload: (file: F) => Promise<R>,
): Promise<{ uploaded: R[]; failed: number; firstError: unknown }> {
  const uploaded: R[] = [];
  let failed = 0;
  let firstError: unknown;
  for (const file of files) {
    try {
      uploaded.push(await upload(file));
    } catch (err) {
      failed += 1;
      firstError ??= err;
    }
  }
  return { uploaded, failed, firstError };
}
