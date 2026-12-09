import { describe, expect, it } from 'vitest';
import { DEFAULT_HOMEPAGE_SETTINGS } from '@ruvlora/shared';
import { homepageRowsToInput, homepageToRows } from '@/lib/admin-homepage-client';

describe('admin homepage client', () => {
  it('starts from the built-in order with every section visible', () => {
    const rows = homepageToRows(null);
    expect(rows.map((r) => r.id)).toEqual(DEFAULT_HOMEPAGE_SETTINGS.sections.map((s) => s.id));
    expect(rows.every((r) => r.visible && r.title === '')).toBe(true);
  });

  it('keeps the saved order and appends sections the saved list lacks', () => {
    const rows = homepageToRows({ sections: [{ id: 'women', title: 'For Her', visible: false }] });
    expect(rows[0]).toEqual({ id: 'women', title: 'For Her', visible: false });
    expect(rows).toHaveLength(DEFAULT_HOMEPAGE_SETTINGS.sections.length);
  });

  it('turns a blank title into null (built-in title) and trims the rest', () => {
    const rows = homepageToRows(null).map((r) =>
      r.id === 'men' ? { ...r, title: '  For Him ' } : r,
    );
    const result = homepageRowsToInput(rows);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.input.sections.find((s) => s.id === 'men')?.title).toBe('For Him');
    expect(result.input.sections.find((s) => s.id === 'women')?.title).toBeNull();
  });

  it('reports a too-long title on its row', () => {
    const rows = homepageToRows(null).map((r) =>
      r.id === 'seasonal' ? { ...r, title: 'x'.repeat(61) } : r,
    );
    const result = homepageRowsToInput(rows);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const index = rows.findIndex((r) => r.id === 'seasonal');
    expect(result.errors[`sections.${index}.title`]).toBeTruthy();
  });
});
