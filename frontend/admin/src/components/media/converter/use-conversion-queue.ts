'use client';

import * as React from 'react';
import { commitMediaBatch, convertMediaFile, discardMediaBatch } from '@/lib/admin-media-client';
import {
  createConversionStore,
  summarizeQueue,
  type ConversionState,
  type QueueSummary,
  type RejectedFile,
} from './conversion-queue';
import { ConversionRunner, type ConvertSettings } from './conversion-runner';

export interface ConversionQueueApi {
  readonly state: ConversionState;
  readonly summary: QueueSummary;
  readonly isRunning: boolean;
  readonly isBusy: boolean;
  addFiles(files: readonly File[]): { accepted: number; rejected: RejectedFile[] };
  convertAll(): void;
  retry(clientId: string): void;
  retryFailed(): void;
  remove(clientId: string): void;
  /** Saves every converted file; resolves to how many were saved. */
  saveAll(): Promise<number>;
  /** Deletes unsaved drafts on the server and starts a fresh batch. */
  discardAll(): Promise<void>;
  /** Clears saved/failed rows and starts a fresh batch (nothing is deleted). */
  startNewBatch(): void;
  clearRejected(): void;
  /** Local object URL of the original file, for the "before" side of the comparison. */
  originalUrl(clientId: string): string | null;
}

const newBatchId = (): string => globalThis.crypto.randomUUID();

/**
 * Bulk converter state for one page: a synchronous store (read via useSyncExternalStore) and a
 * runner that uploads 3 files at a time. Unsaved work triggers the browser's leave warning.
 */
export function useConversionQueue(settings: ConvertSettings): ConversionQueueApi {
  const [store] = React.useState(() => createConversionStore(newBatchId()));
  const settingsRef = React.useRef(settings);
  React.useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const [runner] = React.useState(
    () =>
      new ConversionRunner({
        store,
        transport: { convert: (input) => convertMediaFile(input) },
        settings: () => settingsRef.current,
      }),
  );

  const state = React.useSyncExternalStore(store.subscribe, store.getState, store.getState);
  const summary = React.useMemo(() => summarizeQueue(state), [state]);
  const [isRunning, setIsRunning] = React.useState(false);

  // Object URLs for originals, created on demand and always revoked.
  const urlsRef = React.useRef(new Map<string, string>());
  const revoke = React.useCallback((clientId?: string) => {
    const urls = urlsRef.current;
    if (clientId) {
      const url = urls.get(clientId);
      if (url) URL.revokeObjectURL(url);
      urls.delete(clientId);
      return;
    }
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls.clear();
  }, []);

  React.useEffect(
    () => () => {
      runner.cancelAll();
      revoke();
    },
    [runner, revoke],
  );

  // Warn before leaving while uploads run or converted files are unsaved.
  const hasUnsavedWork = summary.inFlight + summary.pending + summary.converted > 0;
  React.useEffect(() => {
    if (!hasUnsavedWork) return;
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedWork]);

  const resetBatch = React.useCallback(() => {
    runner.cancelAll();
    setIsRunning(false);
    revoke();
    store.dispatch({ type: 'reset', batchId: newBatchId() });
  }, [runner, revoke, store]);

  return {
    state,
    summary,
    isRunning,
    isBusy: summary.inFlight + summary.pending > 0,
    addFiles(files) {
      const result = store.addFiles(files, settingsRef.current.folder);
      runner.pump();
      return result;
    },
    convertAll() {
      runner.start();
      setIsRunning(true);
    },
    retry(clientId) {
      runner.retry(clientId);
      setIsRunning(true);
    },
    retryFailed() {
      for (const item of store.getState().items) {
        if (item.status === 'failed') store.dispatch({ type: 'retry', clientId: item.clientId });
      }
      runner.start();
      setIsRunning(true);
    },
    remove(clientId) {
      const item = store.getState().items.find((candidate) => candidate.clientId === clientId);
      // A converted-but-unsaved file already has a draft on the server: delete it too.
      if (item?.status === 'converted' && item.result) {
        void discardMediaBatch(store.getState().batchId, [item.result.id]).catch(() => undefined);
      }
      runner.remove(clientId);
      revoke(clientId);
    },
    async saveAll() {
      const { committed } = await commitMediaBatch(store.getState().batchId);
      store.dispatch({ type: 'saved' });
      return committed;
    },
    async discardAll() {
      const batchId = store.getState().batchId;
      runner.cancelAll();
      await discardMediaBatch(batchId);
      resetBatch();
    },
    startNewBatch: resetBatch,
    clearRejected() {
      store.dispatch({ type: 'clearRejected' });
    },
    originalUrl(clientId) {
      const existing = urlsRef.current.get(clientId);
      if (existing) return existing;
      const item = store.getState().items.find((candidate) => candidate.clientId === clientId);
      if (!item) return null;
      const url = URL.createObjectURL(item.file);
      urlsRef.current.set(clientId, url);
      return url;
    },
  };
}
