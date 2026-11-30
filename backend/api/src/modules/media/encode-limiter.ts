import { availableParallelism } from 'node:os';
import { ServiceUnavailableException } from '@nestjs/common';

/** Per-request time budget (waiting + encoding) before the client gets a 503. */
export const ENCODE_TIMEOUT_MS = 30_000;

const MAX_ALLOWED = 8;

/**
 * Concurrent encodes from `MEDIA_ENCODE_CONCURRENCY` (clamped 1-8), else cores - 1 capped at 3.
 * Each encode holds a full decoded image in memory, so this also bounds RAM.
 */
export function resolveEncodeConcurrency(
  env: Record<string, string | undefined> = process.env,
  cores: number = availableParallelism(),
): number {
  const raw = Number.parseInt(env['MEDIA_ENCODE_CONCURRENCY']?.trim() ?? '', 10);
  if (Number.isFinite(raw)) return Math.min(MAX_ALLOWED, Math.max(1, raw));
  return Math.min(3, Math.max(1, cores - 1));
}

interface Waiter {
  readonly start: () => void;
  cancelled: boolean;
}

/**
 * FIFO semaphore around image encodes. A request that is not finished within `timeoutMs`
 * (including time spent queued) is answered with 503. sharp work cannot be cancelled, so a
 * running encode keeps its slot until it really ends; a request still in the queue is dropped.
 */
export class EncodeLimiter {
  private running = 0;
  private readonly queue: Waiter[] = [];

  constructor(
    private readonly max: number,
    private readonly timeoutMs: number = ENCODE_TIMEOUT_MS,
  ) {}

  get active(): number {
    return this.running;
  }

  get waiting(): number {
    return this.queue.length;
  }

  run<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      let settled = false;
      const waiter: Waiter = { start: () => undefined, cancelled: false };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        waiter.cancelled = true;
        const index = this.queue.indexOf(waiter);
        if (index !== -1) this.queue.splice(index, 1);
        reject(
          new ServiceUnavailableException(
            'Image processing is busy or took too long. Please retry this image.',
          ),
        );
      }, this.timeoutMs);

      const execute = (): void => {
        this.running += 1;
        let work: Promise<T>;
        try {
          work = task();
        } catch (error) {
          work = Promise.reject(error);
        }
        work.then(
          (value) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(value);
            }
          },
          (error: unknown) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(error);
            }
          },
        );
        void work
          .catch(() => undefined)
          .finally(() => {
            this.running -= 1;
            this.next();
          });
      };

      if (this.running < this.max) {
        execute();
      } else {
        (waiter as { start: () => void }).start = execute;
        this.queue.push(waiter);
      }
    });
  }

  private next(): void {
    while (this.running < this.max && this.queue.length > 0) {
      const waiter = this.queue.shift()!;
      if (!waiter.cancelled) {
        waiter.start();
        return;
      }
    }
  }
}

/** Process-wide limiter shared by every upload path. */
export const mediaEncodeLimiter = new EncodeLimiter(resolveEncodeConcurrency());
