import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  NoteTierInputs,
  notesForTier,
  replaceTierNotes,
} from '@/components/products/note-tier-inputs';

describe('NoteTierInputs (comma-separated fragrance notes)', () => {
  const notes = [
    { name: 'Bergamot', noteType: 'top' as const },
    { name: 'Rose', noteType: 'heart' as const },
    { name: 'Oud', noteType: 'base' as const },
  ];

  it('extracts note names for a tier', () => {
    expect(notesForTier(notes, 'top')).toEqual(['Bergamot']);
    expect(notesForTier(notes, 'base')).toEqual(['Oud']);
  });

  it('replaces only the targeted tier and keeps the others', () => {
    const next = replaceTierNotes(notes, 'heart', ['Jasmine', 'Peony']);
    expect(next).toEqual([
      { name: 'Bergamot', noteType: 'top' },
      { name: 'Oud', noteType: 'base' },
      { name: 'Jasmine', noteType: 'heart' },
      { name: 'Peony', noteType: 'heart' },
    ]);
  });

  it('renders Top, Heart and Base inputs with existing notes as chips', () => {
    const html = renderToStaticMarkup(<NoteTierInputs notes={notes} onChange={vi.fn()} />);
    expect(html).toContain('Top Notes');
    expect(html).toContain('Heart Notes');
    expect(html).toContain('Base Notes');
    expect(html).toContain('Bergamot');
    expect(html).toContain('Oud');
  });
});
