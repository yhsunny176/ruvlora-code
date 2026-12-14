import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminBanner } from '@ruvlora/shared';
import { BannersTable } from '@/components/banners/banners-table';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const banner = (overrides: Partial<AdminBanner> = {}): AdminBanner => ({
  id: '123e4567-e89b-12d3-a456-426614174001',
  title: 'Winter Collection',
  subtitle: 'New scents',
  linkUrl: '/shop',
  buttonText: 'Shop Now',
  desktopImageUrl: 'https://media.example.com/a.webp',
  mobileImageUrl: null,
  displayLocation: 'hero',
  sortOrder: 0,
  isActive: true,
  validFrom: null,
  validUntil: '2026-12-31T17:59:59.000Z',
  status: 'scheduled',
  ...overrides,
});

const render = (items: AdminBanner[], reordering = false) =>
  renderToStaticMarkup(
    <BannersTable
      items={items}
      pendingIds={new Set()}
      reordering={reordering}
      onEdit={() => undefined}
      onDelete={() => undefined}
      onToggleActive={() => undefined}
      onReorder={() => undefined}
    />,
  );

describe('BannersTable', () => {
  it('shows title, link, schedule and status', () => {
    const out = text(render([banner()]));
    expect(out).toContain('Winter Collection');
    expect(out).toContain('Shop Now → /shop');
    expect(out).toContain('Until 31/12/26');
    expect(out).toContain('Scheduled');
  });

  it('labels each drag handle with its position', () => {
    const html = render([banner(), banner({ id: 'b', title: 'Eid Sale' })]);
    expect(html).toContain('aria-label="Reorder Winter Collection, position 1"');
    expect(html).toContain('aria-label="Reorder Eid Sale, position 2"');
  });

  it('disables the handles while an order is saving', () => {
    const html = render([banner()], true);
    expect(html).toMatch(
      /aria-label="Reorder Winter Collection, position 1"[^>]*disabled|disabled[^>]*aria-label="Reorder Winter Collection/,
    );
  });
});
