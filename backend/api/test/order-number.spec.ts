import { buildOrderNumber } from '../src/modules/orders/dhaka-time';

describe('buildOrderNumber', () => {
  it('uses the Bangladesh date, not UTC', () => {
    // 20:30 UTC on 8 Dec = 02:30 on 9 Dec in Dhaka.
    expect(buildOrderNumber(new Date('2026-12-08T20:30:00Z'))).toMatch(/^RL-20261209-/);
    expect(buildOrderNumber(new Date('2026-12-08T17:59:00Z'))).toMatch(/^RL-20261208-/);
  });

  it('always ends in 4 letters or digits', () => {
    for (let i = 0; i < 500; i++) {
      expect(buildOrderNumber(new Date())).toMatch(/^RL-\d{8}-[0-9A-Z]{4}$/);
    }
  });
});
