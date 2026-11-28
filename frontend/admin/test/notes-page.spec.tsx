import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminQueryProvider } from '@/lib/query-client';
import { NoteCategoryGroup, groupNotesByCategory } from '@/components/notes/notes-manager';
import type { AdminFragranceNoteRecord } from '@/lib/admin-products-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/catalog/notes',
  useSearchParams: () => new URLSearchParams(),
}));

const notes: AdminFragranceNoteRecord[] = [
  {
    id: 'n1',
    name: 'Vanilla',
    slug: 'vanilla',
    category: 'Gourmand',
    iconUrl: null,
    usageCount: 0,
  },
  {
    id: 'n2',
    name: 'Bergamot',
    slug: 'bergamot',
    category: 'Citrus',
    iconUrl: null,
    usageCount: 4,
  },
  { id: 'n3', name: 'Lemon', slug: 'lemon', category: 'Citrus', iconUrl: null, usageCount: 0 },
];

function render(readOnly: boolean): string {
  const citrus = groupNotesByCategory(notes).find((g) => g.category === 'Citrus')!;
  return renderToStaticMarkup(
    <AdminQueryProvider>
      <NoteCategoryGroup
        category={citrus.category}
        notes={citrus.notes}
        isReadOnly={readOnly}
        onChanged={vi.fn()}
      />
    </AdminQueryProvider>,
  );
}

describe('Fragrance Notes Management UI', () => {
  it('groups notes by category, sorted by name', () => {
    const groups = groupNotesByCategory(notes);
    expect(groups.map((g) => g.category)).toEqual(['Citrus', 'Gourmand']);
    expect(groups[0]!.notes.map((n) => n.name)).toEqual(['Bergamot', 'Lemon']);
  });

  it('shows usage counts and disables delete for notes in use (owner/manager)', () => {
    const html = render(false);
    expect(html).toContain('Bergamot');
    expect(html).toContain('4 products');
    expect(html).toContain('Edit Bergamot');
    expect(html).toMatch(/aria-label="Delete Bergamot"[^>]*disabled=""/);
    expect(html).not.toMatch(/aria-label="Delete Lemon"[^>]*disabled=""/);
  });

  it('hides mutation actions for staff (read-only)', () => {
    const html = render(true);
    expect(html).toContain('Bergamot');
    expect(html).not.toContain('Edit Bergamot');
    expect(html).not.toContain('Delete Bergamot');
  });
});
