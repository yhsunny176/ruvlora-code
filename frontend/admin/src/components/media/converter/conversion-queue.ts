import { MEDIA_MAX_BATCH_FILES, MEDIA_MAX_UPLOAD_BYTES } from '@ruvlora/shared';
import type { AdminMediaAsset, AdminMediaFolder } from '@/lib/admin-media-client';
import { ApiError } from '@/lib/query-client';

/** Uploads running at the same time (the API converts up to 3 at once per server). */
export const CONVERT_CONCURRENCY = 3;
/** First try plus two automatic retries for network/server hiccups. */
export const MAX_ATTEMPTS = 3;
export const RETRY_DELAYS_MS = [1_000, 3_000] as const;

const RASTER_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const SVG_TYPE = 'image/svg+xml';

export type ConversionStatus =
  'queued' | 'uploading' | 'converting' | 'retrying' | 'converted' | 'failed' | 'saved';

export interface ConversionItem {
  /** Sent as `clientId`; stays the same across retries so the server never duplicates. */
  readonly clientId: string;
  readonly file: File;
  readonly status: ConversionStatus;
  /** Upload progress 0..1 (the server then converts with no further progress events). */
  readonly progress: number;
  readonly attempts: number;
  readonly error: string | null;
  readonly result: AdminMediaAsset | null;
}

export interface RejectedFile {
  readonly name: string;
  readonly reason: string;
}

export interface ConversionState {
  readonly batchId: string;
  readonly items: readonly ConversionItem[];
  readonly rejected: readonly RejectedFile[];
}

export type ConversionAction =
  | { type: 'added'; items: ConversionItem[]; rejected: RejectedFile[] }
  | { type: 'started'; clientId: string }
  | { type: 'progress'; clientId: string; progress: number }
  | { type: 'succeeded'; clientId: string; result: AdminMediaAsset }
  | { type: 'retrying'; clientId: string; error: string }
  | { type: 'requeued'; clientId: string }
  | { type: 'failed'; clientId: string; error: string }
  | { type: 'retry'; clientId: string }
  | { type: 'removed'; clientId: string }
  | { type: 'saved'; assetIds?: readonly string[] }
  | { type: 'clearRejected' }
  | { type: 'reset'; batchId: string };

function update(
  state: ConversionState,
  clientId: string,
  patch: (item: ConversionItem) => Partial<ConversionItem>,
): ConversionState {
  return {
    ...state,
    items: state.items.map((item) =>
      item.clientId === clientId ? { ...item, ...patch(item) } : item,
    ),
  };
}

export function conversionReducer(
  state: ConversionState,
  action: ConversionAction,
): ConversionState {
  switch (action.type) {
    case 'added':
      return {
        ...state,
        items: [...state.items, ...action.items],
        rejected: [...state.rejected, ...action.rejected],
      };
    case 'started':
      return update(state, action.clientId, (item) => ({
        status: 'uploading',
        progress: 0,
        attempts: item.attempts + 1,
        error: null,
      }));
    case 'progress':
      return update(state, action.clientId, () => ({
        progress: action.progress,
        // The whole file is sent; the server is now converting it.
        ...(action.progress >= 1 ? { status: 'converting' as const } : {}),
      }));
    case 'succeeded':
      return update(state, action.clientId, () => ({
        status: 'converted',
        progress: 1,
        error: null,
        result: action.result,
      }));
    case 'retrying':
      return update(state, action.clientId, () => ({ status: 'retrying', error: action.error }));
    case 'requeued':
      return update(state, action.clientId, () => ({ status: 'queued', progress: 0 }));
    case 'failed':
      return update(state, action.clientId, () => ({ status: 'failed', error: action.error }));
    case 'retry':
      // Manual retry gets a fresh set of automatic attempts.
      return update(state, action.clientId, () => ({
        status: 'queued',
        progress: 0,
        attempts: 0,
        error: null,
      }));
    case 'removed':
      return { ...state, items: state.items.filter((item) => item.clientId !== action.clientId) };
    case 'saved': {
      const only = action.assetIds ? new Set(action.assetIds) : null;
      return {
        ...state,
        items: state.items.map((item) =>
          item.status === 'converted' && item.result && (!only || only.has(item.result.id))
            ? { ...item, status: 'saved' }
            : item,
        ),
      };
    }
    case 'clearRejected':
      return { ...state, rejected: [] };
    case 'reset':
      return createConversionState(action.batchId);
  }
}

export function createConversionState(batchId: string): ConversionState {
  return { batchId, items: [], rejected: [] };
}

function fileKey(file: File): string {
  return `${file.name}|${file.size}|${file.lastModified}`;
}

/** Splits picked files into accepted ones and rejections with a reason the admin can act on. */
export function screenFiles(
  files: readonly File[],
  state: ConversionState,
  folder: AdminMediaFolder,
): { accepted: File[]; rejected: RejectedFile[] } {
  const accepted: File[] = [];
  const rejected: RejectedFile[] = [];
  const seen = new Set(state.items.map((item) => fileKey(item.file)));
  let room = MEDIA_MAX_BATCH_FILES - state.items.length;

  for (const file of files) {
    const reject = (reason: string): void => {
      rejected.push({ name: file.name, reason });
    };
    if (file.type === SVG_TYPE && folder !== 'brands') {
      reject('SVG files are only accepted for brand logos (choose the Brands folder).');
    } else if (file.type !== SVG_TYPE && !RASTER_TYPES.includes(file.type)) {
      reject('Not a supported image. Use JPG, PNG, WebP or AVIF.');
    } else if (file.size > MEDIA_MAX_UPLOAD_BYTES) {
      reject(`Larger than ${MEDIA_MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
    } else if (seen.has(fileKey(file))) {
      reject('This file is already in this batch.');
    } else if (room <= 0) {
      reject(`A batch holds up to ${MEDIA_MAX_BATCH_FILES} images. Save this batch first.`);
    } else {
      accepted.push(file);
      seen.add(fileKey(file));
      room -= 1;
    }
  }
  return { accepted, rejected };
}

/** Network failures, timeouts, rate limits and server errors are worth another try. */
export function isRetryable(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') return false;
  if (error instanceof ApiError) {
    return (
      error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500
    );
  }
  return error instanceof TypeError; // fetch/XHR network failure
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please retry this image.';
}

export interface QueueSummary {
  readonly total: number;
  readonly pending: number;
  readonly inFlight: number;
  readonly converted: number;
  readonly saved: number;
  readonly failed: number;
  /** Bytes the admin uploaded for converted/saved items. */
  readonly originalBytes: number;
  /** Bytes stored for the same items (full-size master, the like-for-like copy). */
  readonly outputBytes: number;
  readonly savedPercent: number;
}

export function summarizeQueue(state: ConversionState): QueueSummary {
  let pending = 0;
  let inFlight = 0;
  let converted = 0;
  let saved = 0;
  let failed = 0;
  let originalBytes = 0;
  let outputBytes = 0;
  for (const item of state.items) {
    if (item.status === 'queued' || item.status === 'retrying') pending += 1;
    else if (item.status === 'uploading' || item.status === 'converting') inFlight += 1;
    else if (item.status === 'failed') failed += 1;
    else if (item.status === 'converted') converted += 1;
    else if (item.status === 'saved') saved += 1;
    if (item.result && (item.status === 'converted' || item.status === 'saved')) {
      originalBytes += item.result.originalSizeBytes ?? item.file.size;
      outputBytes += item.result.masterSizeBytes ?? item.result.sizeBytes;
    }
  }
  return {
    total: state.items.length,
    pending,
    inFlight,
    converted,
    saved,
    failed,
    originalBytes,
    outputBytes,
    savedPercent:
      originalBytes > 0 ? Math.max(0, Math.round((1 - outputBytes / originalBytes) * 100)) : 0,
  };
}

export interface ConversionStore {
  getState(): ConversionState;
  dispatch(action: ConversionAction): void;
  subscribe(listener: () => void): () => void;
  /** Screens and queues files; returns what was accepted and rejected. */
  addFiles(
    files: readonly File[],
    folder: AdminMediaFolder,
  ): { accepted: number; rejected: RejectedFile[] };
}

function newClientId(): string {
  return globalThis.crypto.randomUUID();
}

/** Tiny synchronous store, so the runner always sees the latest state (read by React via useSyncExternalStore). */
export function createConversionStore(batchId: string): ConversionStore {
  let state = createConversionState(batchId);
  const listeners = new Set<() => void>();
  const store: ConversionStore = {
    getState: () => state,
    dispatch(action) {
      state = conversionReducer(state, action);
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    addFiles(files, folder) {
      const { accepted, rejected } = screenFiles(files, state, folder);
      store.dispatch({
        type: 'added',
        items: accepted.map((file) => ({
          clientId: newClientId(),
          file,
          status: 'queued',
          progress: 0,
          attempts: 0,
          error: null,
          result: null,
        })),
        rejected,
      });
      return { accepted: accepted.length, rejected };
    },
  };
  return store;
}
