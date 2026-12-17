import { describe, expect, it } from 'vitest';
import { uploadEach } from '../src/lib/admin-media-client';

describe('uploadEach', () => {
  it('keeps the files that uploaded when a later one fails', async () => {
    const result = await uploadEach(['a', 'bad', 'c'], async (name) => {
      if (name === 'bad') throw new Error('too big');
      return name.toUpperCase();
    });
    expect(result.uploaded).toEqual(['A', 'C']);
    expect(result.failed).toBe(1);
    expect((result.firstError as Error).message).toBe('too big');
  });

  it('reports no failure when every file uploads', async () => {
    const result = await uploadEach([1, 2], async (n) => n * 2);
    expect(result).toEqual({ uploaded: [2, 4], failed: 0, firstError: undefined });
  });
});
