import { describe, expect, it } from 'vitest';
import { isFinalOrderStatus } from '@/hooks/use-poll-while-visible';

describe('isFinalOrderStatus', () => {
  it('stops polling only for statuses that never change again', () => {
    for (const s of ['delivered', 'cancelled', 'returned'])
      expect(isFinalOrderStatus(s)).toBe(true);
    for (const s of ['pending', 'confirmed', 'processing', 'shipped'])
      expect(isFinalOrderStatus(s)).toBe(false);
  });
});
