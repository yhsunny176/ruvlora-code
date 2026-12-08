import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminBlockedEntity } from '@ruvlora/shared';
import {
  blocklistApiSearch,
  blocklistFormToInput,
  blocklistHref,
  parseBlocklistUrl,
} from '@/lib/admin-blocklist-client';
import { BlocklistTable } from '@/components/customers/blocklist-table';
import { isNavHrefActive } from '@/components/layout/nav-config';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const entry = (overrides: Partial<AdminBlockedEntity> = {}): AdminBlockedEntity => ({
  id: '123e4567-e89b-12d3-a456-426614174030',
  type: 'phone',
  value: '01712345678',
  reason: 'Refused 3 parcels',
  blockedBy: null,
  createdAt: '2026-12-01T06:00:00.000Z',
  ...overrides,
});

describe('blocklist URL', () => {
  it('reads the tab, search and page and ignores bad values', () => {
    expect(parseBlocklistUrl(new URLSearchParams('type=ip&q=10.0&page=3'))).toEqual({
      type: 'ip',
      q: '10.0',
      page: 3,
    });
    expect(parseBlocklistUrl(new URLSearchParams('type=email&page=0'))).toEqual({
      type: 'phone',
    });
  });

  it('writes only non-default params', () => {
    expect(blocklistHref({ type: 'phone' })).toBe('/customers/blocklist');
    expect(blocklistHref({ type: 'ip', q: '192', page: 2 })).toBe(
      '/customers/blocklist?type=ip&q=192&page=2',
    );
  });

  it('always sends the tab to the API and turns +880 searches into 01…', () => {
    expect(blocklistApiSearch({ type: 'phone', q: '+880 1712', limit: 20 })).toBe(
      '?type=phone&q=01712&limit=20',
    );
    expect(blocklistApiSearch({ type: 'ip', q: '+880', page: 2 })).toBe('?type=ip&q=%2B880&page=2');
  });
});

describe('blocklistFormToInput', () => {
  it('normalizes a phone to 01… and lowercases IPv6', () => {
    expect(
      blocklistFormToInput({ type: 'phone', value: '+880 1712-345678', reason: ' Fake order ' }),
    ).toEqual({
      ok: true,
      input: { type: 'phone', value: '01712345678', reason: 'Fake order' },
    });
    expect(blocklistFormToInput({ type: 'ip', value: '2001:DB8::1', reason: 'Bot' })).toEqual({
      ok: true,
      input: { type: 'ip', value: '2001:db8::1', reason: 'Bot' },
    });
  });

  it('gives one message per field', () => {
    const phone = blocklistFormToInput({ type: 'phone', value: '12345', reason: '' });
    expect(phone).toEqual({
      ok: false,
      errors: { value: 'Enter a valid Bangladesh mobile number', reason: 'Give a reason' },
    });
    const ip = blocklistFormToInput({ type: 'ip', value: '999.1.1.1', reason: 'x' });
    expect(ip).toEqual({ ok: false, errors: { value: 'Enter a valid IP address' } });
  });
});

describe('BlocklistTable', () => {
  it('shows value, reason and a remove button per entry', () => {
    const html = renderToStaticMarkup(
      <BlocklistTable
        items={[entry(), entry({ id: '123e4567-e89b-12d3-a456-426614174031', reason: null })]}
        onRemove={() => undefined}
      />,
    );
    expect(text(html)).toContain('01712345678');
    expect(text(html)).toContain('Refused 3 parcels');
    expect(text(html)).toContain('No reason given');
    expect(html).toContain('aria-label="Remove 01712345678 from the blocklist"');
  });
});

describe('nav: Customers vs Fraud Blocklist', () => {
  it('highlights only the blocklist item on the blocklist page', () => {
    expect(isNavHrefActive('/customers', '/customers/blocklist', null)).toBe(false);
    expect(isNavHrefActive('/customers/blocklist', '/customers/blocklist', null)).toBe(true);
    expect(isNavHrefActive('/customers', '/customers', null)).toBe(true);
    expect(
      isNavHrefActive('/customers', '/customers/123e4567-e89b-12d3-a456-426614174000', null),
    ).toBe(true);
  });
});
