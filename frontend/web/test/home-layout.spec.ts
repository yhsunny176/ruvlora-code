import { describe, expect, it } from 'vitest';
import { DEFAULT_HOMEPAGE_SETTINGS } from '@ruvlora/shared';
import { resolveHomeSections } from '@/lib/home-layout';

describe('resolveHomeSections', () => {
  it('falls back to the built-in order when nothing is saved', () => {
    expect(resolveHomeSections(undefined).map((s) => s.id)).toEqual(
      DEFAULT_HOMEPAGE_SETTINGS.sections.map((s) => s.id),
    );
  });

  it('keeps the saved order and titles and drops hidden sections', () => {
    const sections = resolveHomeSections({
      sections: DEFAULT_HOMEPAGE_SETTINGS.sections
        .map((s) => (s.id === 'men' ? { ...s, title: 'For Him' } : s))
        .map((s) => (s.id === 'seasonal' ? { ...s, visible: false } : s))
        .reverse(),
    });
    const ids = sections.map((s) => s.id);
    expect(ids).not.toContain('seasonal');
    expect(ids[0]).toBe('reviews');
    expect(ids.at(-1)).toBe('brand_marquee');
    expect(sections.find((s) => s.id === 'men')?.title).toBe('For Him');
  });

  it('appends sections the saved list does not mention, visible, in built-in order', () => {
    const ids = resolveHomeSections({
      sections: [{ id: 'women', title: null, visible: true }],
    }).map((s) => s.id);
    expect(ids[0]).toBe('women');
    expect(ids).toHaveLength(DEFAULT_HOMEPAGE_SETTINGS.sections.length);
  });
});
