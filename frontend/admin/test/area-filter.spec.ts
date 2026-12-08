import { describe, expect, it } from 'vitest';
import { filterAreas } from '@/lib/area-filter';

const areas = ['Badda', 'Dhanmondi', 'Gulshan', 'Savar', 'Uttara East', 'Uttara West', 'Wari'];

describe('filterAreas', () => {
  it('lists every area when nothing is typed', () => {
    expect(filterAreas(areas, '')).toEqual(areas);
    expect(filterAreas(areas, '  ')).toEqual(areas);
  });

  it('matches anywhere in the name, ignoring case, with name starts first', () => {
    expect(filterAreas(areas, 'ar')).toEqual(['Savar', 'Uttara East', 'Uttara West', 'Wari']);
    expect(filterAreas(areas, 'gu')).toEqual(['Gulshan']);
    expect(filterAreas(areas, 'w')).toEqual(['Wari', 'Uttara West']);
    expect(filterAreas(areas, 'a')).toEqual(areas.filter((a) => a.toLowerCase().includes('a')));
    expect(filterAreas(areas, 'UTT')).toEqual(['Uttara East', 'Uttara West']);
    expect(filterAreas(areas, 'west')).toEqual(['Uttara West']);
  });

  it('lists every area again once the text is exactly one of them', () => {
    expect(filterAreas(areas, 'savar')).toEqual(areas);
  });

  it('returns nothing when no area matches', () => {
    expect(filterAreas(areas, 'zzz')).toEqual([]);
  });
});
