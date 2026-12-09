import { describe, expect, it } from 'vitest';
import {
  heroBadgeRowsToInput,
  heroBadgesToRows,
  type HeroBadgeRow,
} from '@/lib/admin-hero-badges-client';

const row = (patch: Partial<HeroBadgeRow> = {}): HeroBadgeRow => ({
  key: 'k',
  icon: 'cod',
  title: 'Cash On Delivery',
  text: 'Pay when it reaches you.',
  ...patch,
});

describe('admin hero badges client', () => {
  it('starts from the built-in 4 badges when nothing is saved', () => {
    const rows = heroBadgesToRows(null);
    expect(rows.map((r) => r.icon)).toEqual(['source', 'delivery', 'brands', 'cod']);
    expect(new Set(rows.map((r) => r.key)).size).toBe(4);
  });

  it('keeps order, trims text and drops row keys', () => {
    expect(
      heroBadgeRowsToInput([row({ icon: 'delivery', title: '  Fast  ' }), row({ key: 'x' })]),
    ).toEqual({
      ok: true,
      input: {
        items: [
          { icon: 'delivery', title: 'Fast', text: 'Pay when it reaches you.' },
          { icon: 'cod', title: 'Cash On Delivery', text: 'Pay when it reaches you.' },
        ],
      },
    });
  });

  it('flags empty and too-long fields per row', () => {
    const result = heroBadgeRowsToInput([row(), row({ title: ' ', text: 'x'.repeat(121) })]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(['items.1.text', 'items.1.title']);
  });

  it('requires 1 to 4 badges', () => {
    expect(heroBadgeRowsToInput([])).toEqual({
      ok: false,
      errors: { items: 'Add at least one badge' },
    });
    expect(heroBadgeRowsToInput([row(), row(), row(), row(), row()]).ok).toBe(false);
  });
});
