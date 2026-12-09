import { describe, expect, it } from 'vitest';
import { menuRowsToInput, menuToRows, type MenuRow } from '@/lib/admin-menu-client';

const row = (patch: Partial<MenuRow>): MenuRow => ({
  key: 'k',
  id: null,
  label: 'Gifts',
  href: '/shop?tag=gift',
  visible: true,
  ...patch,
});

describe('admin menu client', () => {
  it('starts from the built-in 7 items when nothing is saved', () => {
    const rows = menuToRows(null);
    expect(rows.map((r) => r.id)).toEqual([
      'home',
      'all-perfumes',
      'new-arrivals',
      'brands',
      'men',
      'women',
      'sale',
    ]);
    expect(rows.every((r) => r.key === r.id && r.visible)).toBe(true);
  });

  it('keeps saved ids and order, and gives new rows a unique id from the label', () => {
    const result = menuRowsToInput([
      row({ key: 'a', label: 'Gift Sets!' }),
      row({ id: 'brands', key: 'brands', label: 'Our Brands', href: '/brands', visible: false }),
      row({ key: 'b', label: 'Gift Sets' }),
      row({ key: 'c', label: '★★' }),
    ]);
    expect(result).toEqual({
      ok: true,
      input: {
        items: [
          { id: 'gift-sets', label: 'Gift Sets!', href: '/shop?tag=gift', visible: true },
          { id: 'brands', label: 'Our Brands', href: '/brands', visible: false },
          { id: 'gift-sets-2', label: 'Gift Sets', href: '/shop?tag=gift', visible: true },
          { id: 'link', label: '★★', href: '/shop?tag=gift', visible: true },
        ],
      },
    });
  });

  it('reports row errors by position, including unsafe links', () => {
    const result = menuRowsToInput([
      row({ id: 'home', label: 'Home', href: '/' }),
      row({ label: '', href: 'javascript:alert(1)' }),
    ]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors['items.1.label']).toBeDefined();
    expect(result.errors['items.1.href']).toMatch(/site path/);
    expect(result.errors['items.0.label']).toBeUndefined();
  });
});
