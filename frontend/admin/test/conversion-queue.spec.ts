import { describe, expect, it, vi } from 'vitest';
import {
  CONVERT_CONCURRENCY,
  createConversionStore,
  isRetryable,
  screenFiles,
  summarizeQueue,
} from '@/components/media/converter/conversion-queue';
import {
  ConversionRunner,
  type ConvertTransport,
} from '@/components/media/converter/conversion-runner';
import { ApiError } from '@/lib/query-client';
import type { AdminMediaAsset } from '@/lib/admin-media-client';

const BATCH = '123e4567-e89b-42d3-a456-426614174000';

function file(name: string, sizeBytes = 1000, type = 'image/jpeg'): File {
  return new File([new Uint8Array(sizeBytes)], name, { type, lastModified: 1 });
}

function asset(id: string, originalSizeBytes: number, masterSizeBytes: number): AdminMediaAsset {
  return {
    id,
    fileName: `${id}.jpg`,
    displayName: id,
    altText: null,
    folder: 'products',
    assetRole: 'gallery',
    tags: [],
    thumbnailUrl: `https://cdn.test/${id}-thumb.webp`,
    cardUrl: `https://cdn.test/${id}-card.webp`,
    fullUrl: `https://cdn.test/${id}-full.webp`,
    width: 1600,
    height: 900,
    sizeBytes: masterSizeBytes,
    format: 'webp',
    usageCount: 0,
    status: 'draft',
    masterUrl: `https://cdn.test/${id}-master.webp`,
    masterWidth: 1600,
    masterHeight: 900,
    masterSizeBytes,
    originalSizeBytes,
    encodeQuality: 82,
    createdAt: '2026-11-30T10:00:00.000Z',
    updatedAt: '2026-11-30T10:00:00.000Z',
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('screenFiles', () => {
  it('accepts supported images and explains every rejection', () => {
    const store = createConversionStore(BATCH);
    const { accepted, rejected } = screenFiles(
      [
        file('a.jpg'),
        file('b.png', 10, 'image/png'),
        file('c.gif', 10, 'image/gif'),
        file('d.jpg', 21 * 1024 * 1024),
        file('logo.svg', 10, 'image/svg+xml'),
      ],
      store.getState(),
      'products',
    );
    expect(accepted.map((f) => f.name)).toEqual(['a.jpg', 'b.png']);
    expect(rejected).toEqual([
      { name: 'c.gif', reason: expect.stringMatching(/JPG, PNG, WebP or AVIF/) },
      { name: 'd.jpg', reason: expect.stringMatching(/20 MB/) },
      { name: 'logo.svg', reason: expect.stringMatching(/brand/i) },
    ]);
  });

  it('allows SVG for brands, skips duplicates and caps the batch at 50', () => {
    const store = createConversionStore(BATCH);
    store.addFiles([file('a.jpg')], 'products');
    const svg = screenFiles([file('logo.svg', 10, 'image/svg+xml')], store.getState(), 'brands');
    expect(svg.accepted).toHaveLength(1);

    const again = screenFiles([file('a.jpg')], store.getState(), 'products');
    expect(again.rejected[0]?.reason).toMatch(/already in this batch/);

    const many = Array.from({ length: 55 }, (_, i) => file(`p${i}.jpg`));
    const capped = screenFiles(many, store.getState(), 'products');
    expect(capped.accepted).toHaveLength(49);
    expect(capped.rejected).toHaveLength(6);
    expect(capped.rejected[0]?.reason).toMatch(/50 images/);
  });
});

describe('isRetryable', () => {
  it('retries network failures, timeouts, rate limits and server errors only', () => {
    expect(isRetryable(new TypeError('Failed to fetch'))).toBe(true);
    expect(isRetryable(new ApiError(503, 'busy'))).toBe(true);
    expect(isRetryable(new ApiError(429, 'slow down'))).toBe(true);
    expect(isRetryable(new ApiError(408, 'timeout'))).toBe(true);
    expect(isRetryable(new ApiError(400, 'corrupt'))).toBe(false);
    expect(isRetryable(new ApiError(413, 'too large'))).toBe(false);
    expect(isRetryable(new DOMException('aborted', 'AbortError'))).toBe(false);
  });
});

describe('ConversionRunner', () => {
  function setup(transportImpl: ConvertTransport['convert']) {
    const store = createConversionStore(BATCH);
    const transport: ConvertTransport = { convert: vi.fn(transportImpl) };
    const runner = new ConversionRunner({
      store,
      transport,
      settings: () => ({ folder: 'products', tags: [] }),
      delay: () => Promise.resolve(),
    });
    return { store, transport, runner };
  }

  it(`never has more than ${CONVERT_CONCURRENCY} uploads in flight`, async () => {
    const gates = Array.from({ length: 5 }, () => deferred<AdminMediaAsset>());
    let call = 0;
    let inFlight = 0;
    let peak = 0;
    const { store, runner } = setup(async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      const gate = gates[call++]!;
      try {
        return await gate.promise;
      } finally {
        inFlight -= 1;
      }
    });
    store.addFiles(
      Array.from({ length: 5 }, (_, i) => file(`p${i}.jpg`)),
      'products',
    );

    runner.start();
    await flush();
    expect(inFlight).toBe(3);
    gates.forEach((gate, i) => gate.resolve(asset(`a${i}`, 1000, 100)));
    for (let i = 0; i < 5; i += 1) await flush();

    expect(peak).toBe(CONVERT_CONCURRENCY);
    expect(store.getState().items.every((item) => item.status === 'converted')).toBe(true);
  });

  it('fails a bad file at once and keeps converting the rest', async () => {
    const { store, runner, transport } = setup(async (input) => {
      if (input.file.name === 'bad.jpg') throw new ApiError(400, 'Invalid or corrupt image file');
      return asset(input.file.name, 1000, 100);
    });
    store.addFiles([file('bad.jpg'), file('good.jpg')], 'products');

    runner.start();
    for (let i = 0; i < 4; i += 1) await flush();

    const [bad, good] = store.getState().items;
    expect(bad?.status).toBe('failed');
    expect(bad?.error).toBe('Invalid or corrupt image file');
    expect(good?.status).toBe('converted');
    expect(transport.convert).toHaveBeenCalledTimes(2);
  });

  it('retries a busy server, then fails with the reason after 3 attempts', async () => {
    const { store, runner, transport } = setup(async () => {
      throw new ApiError(503, 'Image processing is busy');
    });
    store.addFiles([file('a.jpg')], 'products');

    runner.start();
    for (let i = 0; i < 10; i += 1) await flush();

    expect(transport.convert).toHaveBeenCalledTimes(3);
    expect(store.getState().items[0]).toMatchObject({
      status: 'failed',
      attempts: 3,
      error: 'Image processing is busy',
    });
  });

  it('sends the same client id on every attempt so retries never duplicate', async () => {
    let attempts = 0;
    const { store, runner, transport } = setup(async (input) => {
      attempts += 1;
      if (attempts === 1) throw new TypeError('Failed to fetch');
      return asset(input.clientId, 1000, 100);
    });
    store.addFiles([file('a.jpg')], 'products');
    runner.start();
    for (let i = 0; i < 6; i += 1) await flush();

    const ids = (transport.convert as ReturnType<typeof vi.fn>).mock.calls.map(
      (call) => (call[0] as { clientId: string }).clientId,
    );
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
    expect(store.getState().items[0]?.status).toBe('converted');
  });

  it('removing an item aborts its upload', async () => {
    let signal: AbortSignal | undefined;
    const { store, runner } = setup(
      (input) =>
        new Promise((_, reject) => {
          signal = input.signal;
          input.signal.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    store.addFiles([file('a.jpg')], 'products');
    runner.start();
    await flush();

    const clientId = store.getState().items[0]!.clientId;
    runner.remove(clientId);
    await flush();
    expect(signal?.aborted).toBe(true);
    expect(store.getState().items).toHaveLength(0);
  });

  it('reports progress, then waits for the server to convert', async () => {
    const gate = deferred<AdminMediaAsset>();
    const { store, runner } = setup(async (input) => {
      input.onProgress(0.5);
      input.onProgress(1);
      return gate.promise;
    });
    store.addFiles([file('a.jpg')], 'products');
    runner.start();
    await flush();
    expect(store.getState().items[0]).toMatchObject({ status: 'converting', progress: 1 });
    gate.resolve(asset('a', 1000, 100));
    await flush();
    expect(store.getState().items[0]?.status).toBe('converted');
  });
});

describe('summarizeQueue', () => {
  it('totals what was uploaded against what will be stored', () => {
    const store = createConversionStore(BATCH);
    store.addFiles([file('a.jpg'), file('b.jpg'), file('c.jpg')], 'products');
    const [a, b] = store.getState().items;
    store.dispatch({
      type: 'succeeded',
      clientId: a!.clientId,
      result: asset('a', 4_000_000, 80_000),
    });
    store.dispatch({
      type: 'succeeded',
      clientId: b!.clientId,
      result: asset('b', 2_000_000, 40_000),
    });

    expect(summarizeQueue(store.getState())).toMatchObject({
      total: 3,
      converted: 2,
      pending: 1,
      failed: 0,
      originalBytes: 6_000_000,
      outputBytes: 120_000,
      savedPercent: 98,
    });
  });
});
