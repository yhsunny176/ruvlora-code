import type {
  AdminMediaAsset,
  AdminMediaAssetRole,
  AdminMediaFolder,
} from '@/lib/admin-media-client';
import {
  CONVERT_CONCURRENCY,
  MAX_ATTEMPTS,
  RETRY_DELAYS_MS,
  errorMessage,
  isRetryable,
  type ConversionStore,
} from './conversion-queue';

export interface ConvertSettings {
  readonly folder: AdminMediaFolder;
  readonly assetRole?: AdminMediaAssetRole | undefined;
  readonly tags: readonly string[];
}

export interface ConvertInput extends ConvertSettings {
  readonly file: File;
  readonly clientId: string;
  readonly batchId: string;
  readonly signal: AbortSignal;
  readonly onProgress: (progress: number) => void;
}

export interface ConvertTransport {
  convert(input: ConvertInput): Promise<AdminMediaAsset>;
}

interface RunnerOptions {
  readonly store: ConversionStore;
  readonly transport: ConvertTransport;
  /** Read at upload time, so changing the folder/tags affects files not yet started. */
  readonly settings: () => ConvertSettings;
  readonly concurrency?: number;
  readonly delay?: (ms: number) => Promise<void>;
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Uploads queued files with a fixed pool (3 at a time). A failure only affects its own file:
 * network/server errors retry automatically with backoff, anything else fails with the server's
 * reason. Framework-agnostic so it can be tested without React.
 */
export class ConversionRunner {
  private readonly controllers = new Map<string, AbortController>();
  private running = false;

  constructor(private readonly options: RunnerOptions) {}

  get inFlight(): number {
    return this.controllers.size;
  }

  /** "Convert all": starts the pool and keeps feeding it as files are added or retried. */
  start(): void {
    this.running = true;
    this.pump();
  }

  /** Stops starting new uploads; uploads already running finish. */
  pause(): void {
    this.running = false;
  }

  get isRunning(): boolean {
    return this.running;
  }

  pump(): void {
    if (!this.running) return;
    const limit = this.options.concurrency ?? CONVERT_CONCURRENCY;
    for (const item of this.options.store.getState().items) {
      if (this.controllers.size >= limit) return;
      if (item.status === 'queued' && !this.controllers.has(item.clientId)) {
        void this.run(item.clientId);
      }
    }
  }

  retry(clientId: string): void {
    this.options.store.dispatch({ type: 'retry', clientId });
    this.start();
  }

  /** Removes a file from the queue, aborting its upload if one is running. */
  remove(clientId: string): void {
    this.controllers.get(clientId)?.abort();
    this.controllers.delete(clientId);
    this.options.store.dispatch({ type: 'removed', clientId });
    this.pump();
  }

  /** Aborts everything (used by Discard and when leaving the page). */
  cancelAll(): void {
    this.running = false;
    this.controllers.forEach((controller) => controller.abort());
    this.controllers.clear();
  }

  private async run(clientId: string): Promise<void> {
    const { store, transport, settings } = this.options;
    const item = store.getState().items.find((candidate) => candidate.clientId === clientId);
    if (!item) return;

    const controller = new AbortController();
    this.controllers.set(clientId, controller);
    store.dispatch({ type: 'started', clientId });
    const attempt = item.attempts + 1;

    try {
      const result = await transport.convert({
        ...settings(),
        file: item.file,
        clientId,
        batchId: store.getState().batchId,
        signal: controller.signal,
        onProgress: (progress) => {
          if (!controller.signal.aborted) store.dispatch({ type: 'progress', clientId, progress });
        },
      });
      if (!controller.signal.aborted) store.dispatch({ type: 'succeeded', clientId, result });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (isRetryable(error) && attempt < MAX_ATTEMPTS) {
        store.dispatch({ type: 'retrying', clientId, error: errorMessage(error) });
        this.controllers.delete(clientId);
        this.pump();
        await (this.options.delay ?? wait)(RETRY_DELAYS_MS[attempt - 1] ?? 3_000);
        if (store.getState().items.some((candidate) => candidate.clientId === clientId)) {
          store.dispatch({ type: 'requeued', clientId });
        }
      } else {
        store.dispatch({ type: 'failed', clientId, error: errorMessage(error) });
      }
    } finally {
      if (this.controllers.get(clientId) === controller) this.controllers.delete(clientId);
      this.pump();
    }
  }
}
