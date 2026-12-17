import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TablePagination, clampPage } from '@/components/ui/table-pagination';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const noop = () => undefined;

describe('clampPage', () => {
  it('returns the last page when the current page is past it', () => {
    expect(clampPage(4, 3)).toBe(3);
  });

  it('returns page 1 when the list is empty (totalPages 0)', () => {
    expect(clampPage(2, 0)).toBe(1);
  });

  it('returns null when no move is needed or the total is unknown', () => {
    expect(clampPage(3, 3)).toBeNull();
    expect(clampPage(1, 0)).toBeNull();
    expect(clampPage(5, undefined)).toBeNull();
  });
});

describe('TablePagination', () => {
  it('renders nothing for a single page', () => {
    const html = renderToStaticMarkup(
      <TablePagination page={1} limit={20} total={5} totalPages={1} onPageChange={noop} />,
    );
    expect(html).toBe('');
  });

  it('shows the range and page count, disabling Previous on page 1', () => {
    const html = renderToStaticMarkup(
      <TablePagination page={1} limit={20} total={45} totalPages={3} onPageChange={noop} />,
    );
    expect(text(html)).toContain('1–20 of 45');
    expect(text(html)).toContain('Page 1 of 3');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Previous page"/);
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*aria-label="Next page"/);
  });

  it('caps the range at the total and disables Next on the last page', () => {
    const html = renderToStaticMarkup(
      <TablePagination page={3} limit={20} total={45} totalPages={3} onPageChange={noop} />,
    );
    expect(text(html)).toContain('41–45 of 45');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Next page"/);
  });

  it('disables both buttons while busy', () => {
    const html = renderToStaticMarkup(
      <TablePagination page={2} limit={20} total={45} totalPages={3} busy onPageChange={noop} />,
    );
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });
});
