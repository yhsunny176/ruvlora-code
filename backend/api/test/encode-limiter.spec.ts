import { ServiceUnavailableException } from '@nestjs/common';
import { EncodeLimiter, resolveEncodeConcurrency } from '../src/modules/media/encode-limiter';

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const flush = (): Promise<void> => new Promise((r) => setImmediate(r));

describe('EncodeLimiter', () => {
  it('runs at most `max` encodes at once and starts waiting ones in order', async () => {
    const limiter = new EncodeLimiter(2, 10_000);
    const gates = [deferred<string>(), deferred<string>(), deferred<string>()];
    const started: number[] = [];
    const runs = gates.map((gate, i) =>
      limiter.run(() => {
        started.push(i);
        return gate.promise;
      }),
    );

    await flush();
    expect(started).toEqual([0, 1]);
    expect(limiter.active).toBe(2);
    expect(limiter.waiting).toBe(1);

    gates[0]!.resolve('a');
    await runs[0];
    await flush();
    expect(started).toEqual([0, 1, 2]);

    gates[1]!.resolve('b');
    gates[2]!.resolve('c');
    await expect(Promise.all(runs)).resolves.toEqual(['a', 'b', 'c']);
    expect(limiter.active).toBe(0);
  });

  it('frees the slot when an encode fails', async () => {
    const limiter = new EncodeLimiter(1, 10_000);
    await expect(limiter.run(() => Promise.reject(new Error('bad image')))).rejects.toThrow(
      'bad image',
    );
    await expect(limiter.run(() => Promise.resolve('next'))).resolves.toBe('next');
  });

  it('answers 503 on timeout but keeps the slot until the encode really ends', async () => {
    jest.useFakeTimers();
    try {
      const limiter = new EncodeLimiter(1, 1_000);
      const slow = deferred<string>();
      const first = limiter.run(() => slow.promise);
      const firstSettled = first.catch((error: unknown) => error);

      jest.advanceTimersByTime(1_001);
      expect(await firstSettled).toBeInstanceOf(ServiceUnavailableException);
      // sharp cannot be cancelled: the slot stays taken so the CPU is not oversubscribed.
      expect(limiter.active).toBe(1);

      slow.resolve('late');
      await jest.runOnlyPendingTimersAsync();
      expect(limiter.active).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('times out a request that waited too long for a slot, and drops it from the queue', async () => {
    jest.useFakeTimers();
    try {
      const limiter = new EncodeLimiter(1, 1_000);
      const busy = deferred<string>();
      void limiter.run(() => busy.promise).catch(() => undefined);
      let ran = false;
      const queued = limiter
        .run(async () => {
          ran = true;
          return 'x';
        })
        .catch((error: unknown) => error);

      jest.advanceTimersByTime(1_001);
      expect(await queued).toBeInstanceOf(ServiceUnavailableException);
      expect(limiter.waiting).toBe(0);

      busy.resolve('done');
      await jest.runOnlyPendingTimersAsync();
      expect(ran).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('resolveEncodeConcurrency', () => {
  it('reads MEDIA_ENCODE_CONCURRENCY and clamps it to 1-8', () => {
    expect(resolveEncodeConcurrency({ MEDIA_ENCODE_CONCURRENCY: '2' }, 16)).toBe(2);
    expect(resolveEncodeConcurrency({ MEDIA_ENCODE_CONCURRENCY: '0' }, 16)).toBe(1);
    expect(resolveEncodeConcurrency({ MEDIA_ENCODE_CONCURRENCY: '99' }, 16)).toBe(8);
  });

  it('defaults to cores minus one, at most 3, at least 1', () => {
    expect(resolveEncodeConcurrency({}, 16)).toBe(3);
    expect(resolveEncodeConcurrency({}, 2)).toBe(1);
    expect(resolveEncodeConcurrency({}, 1)).toBe(1);
    expect(resolveEncodeConcurrency({ MEDIA_ENCODE_CONCURRENCY: 'abc' }, 4)).toBe(3);
  });
});
