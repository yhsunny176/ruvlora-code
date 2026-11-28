import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  MAX_PRODUCT_TAGS,
  TagChipInput,
  mergeCommaSeparatedTags,
} from '@/components/products/tag-chip-input';

describe('Comma-separated product tags (max 10)', () => {
  it('splits pasted comma-separated keywords into separate trimmed tags', () => {
    const result = mergeCommaSeparatedTags([], 'Winter, Oud ,  Evening,Amber');
    expect(result.tags).toEqual(['Winter', 'Oud', 'Evening', 'Amber']);
    expect(result.skippedForLimit).toBe(0);
  });

  it('ignores empty pieces and case-insensitive duplicates', () => {
    const result = mergeCommaSeparatedTags(['Oud'], 'oud,, ,Musk,MUSK');
    expect(result.tags).toEqual(['Oud', 'Musk']);
  });

  it('caps tags at 10 and reports skipped extras', () => {
    const raw = Array.from({ length: 14 }, (_, i) => `tag${i + 1}`).join(',');
    const result = mergeCommaSeparatedTags([], raw);
    expect(MAX_PRODUCT_TAGS).toBe(10);
    expect(result.tags).toHaveLength(10);
    expect(result.tags[9]).toBe('tag10');
    expect(result.skippedForLimit).toBe(4);
  });

  it('renders the counter and comma hint', () => {
    const html = renderToStaticMarkup(
      <TagChipInput tags={['Winter', 'Oud']} onChange={() => undefined} />,
    );
    expect(html).toContain('2/10');
    expect(html).toContain('Separate tags with commas');
  });
});
