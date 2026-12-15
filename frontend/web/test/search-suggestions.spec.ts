import { describe, expect, it, vi } from 'vitest';
import type { PublicProductSummary } from '@ruvlora/shared';
import {
  SUGGESTION_LIMIT,
  createSuggestionSearch,
  normalizeSuggestionTerm,
  splitHighlight,
} from '@/lib/search-suggestions';

const summary = (name: string): PublicProductSummary => ({
  id: '22222222-2222-4222-8222-222222222222',
  name,
  slug: name.toLowerCase().replace(/\s+/g, '-'),
  brand: { name: 'Lattafa', slug: 'lattafa', category: 'middle-eastern' },
  concentration: 'EDP',
  gender: 'unisex',
  scentFamily: 'Gourmand',
  price: 1800,
  compareAtPrice: null,
  sizesMl: [100],
  defaultVariant: null,
  primaryImage: null,
  stockState: 'in_stock',
  isFeatured: false,
  isNewArrival: false,
  isBestSeller: false,
  createdAt: '2026-11-01T00:00:00.000Z',
});

const listBody = (names: string[], total = names.length) => ({
  data: names.map(summary),
  meta: { page: 1, limit: SUGGESTION_LIMIT, total, totalPages: 1 },
});

const okFetch = (body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));

describe('normalizeSuggestionTerm', () => {
  it('trims, collapses spaces and caps the length; short terms give null', () => {
    expect(normalizeSuggestionTerm('  Khamrah   Qahwa ')).toBe('khamrah qahwa');
    expect(normalizeSuggestionTerm(' k ')).toBeNull();
    expect(normalizeSuggestionTerm('x'.repeat(200))).toHaveLength(120);
  });
});

describe('createSuggestionSearch', () => {
  it('asks the proxied API for a few products matching the term', async () => {
    const fetchImpl = okFetch(listBody(['Khamrah', 'Khamrah Qahwa'], 9));
    const search = createSuggestionSearch({ fetchImpl });

    const result = await search('Kham');

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const url = String((fetchImpl.mock.calls[0] as unknown[])[0]);
    expect(url).toBe(`/api/v1/catalog/products?search=kham&limit=${SUGGESTION_LIMIT}`);
    expect(result).toMatchObject({ ok: true, data: { total: 9 } });
    if (result.ok)
      expect(result.data.items.map((item) => item.name)).toEqual(['Khamrah', 'Khamrah Qahwa']);
  });

  it('serves a repeated term from the cache without a second request', async () => {
    const fetchImpl = okFetch(listBody(['Khamrah']));
    const search = createSuggestionSearch({ fetchImpl });

    await search('kham');
    await search('  KHAM ');

    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('reports errors and does not cache them', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response('{"nope":1}', { status: 200 }))
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(listBody([])), { status: 200 }));
    const search = createSuggestionSearch({ fetchImpl });

    expect(await search('oud')).toEqual({ ok: false, error: 'invalid_response' });
    expect(await search('oud')).toEqual({ ok: false, error: 'unavailable' });
    expect(await search('oud')).toMatchObject({ ok: true, data: { items: [], total: 0 } });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('passes the caller abort signal to fetch', async () => {
    const fetchImpl = okFetch(listBody([]));
    const search = createSuggestionSearch({ fetchImpl });
    const controller = new AbortController();

    await search('oud', controller.signal);
    controller.abort();

    const init = (fetchImpl.mock.calls[0] as unknown[])[1] as RequestInit;
    expect(init.signal?.aborted).toBe(true);
  });

  it('never requests terms under two characters', async () => {
    const fetchImpl = okFetch(listBody([]));
    const search = createSuggestionSearch({ fetchImpl });

    expect(await search(' o ')).toEqual({ ok: true, data: { items: [], total: 0 } });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('splitHighlight', () => {
  it('marks every case-insensitive match of the term', () => {
    expect(splitHighlight('Amber Oud Gold', 'oud')).toEqual([
      { text: 'Amber ', match: false },
      { text: 'Oud', match: true },
      { text: ' Gold', match: false },
    ]);
  });

  it('marks each typed word, wherever it appears', () => {
    expect(splitHighlight('Rasasi Hawas Ice EDP', 'rasasi ice')).toEqual([
      { text: 'Rasasi', match: true },
      { text: ' Hawas ', match: false },
      { text: 'Ice', match: true },
      { text: ' EDP', match: false },
    ]);
  });

  it('treats regex characters literally and returns plain text when nothing matches', () => {
    expect(splitHighlight('Hawas (Ice)', '(ice)')).toEqual([
      { text: 'Hawas ', match: false },
      { text: '(Ice)', match: true },
    ]);
    expect(splitHighlight('Haramain', 'haramian')).toEqual([{ text: 'Haramain', match: false }]);
  });
});
