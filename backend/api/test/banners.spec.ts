import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BannersService, toAdminBanner } from '../src/modules/banners/banners.service';
import { db } from '../src/database';
import { banners } from '../src/database/schema';

const id = '123e4567-e89b-12d3-a456-426614174001';
const id2 = '123e4567-e89b-12d3-a456-426614174002';
const now = new Date('2026-12-09T10:00:00Z');

type Row = typeof banners.$inferSelect;

const row = (overrides: Partial<Row> = {}): Row => ({
  id,
  title: 'Winter Collection',
  subtitle: null,
  linkUrl: '/shop',
  desktopImageUrl: 'https://media.example.com/a.webp',
  mobileImageUrl: null,
  buttonText: 'Shop Now',
  displayLocation: 'hero',
  sortOrder: 0,
  isActive: true,
  validFrom: null,
  validUntil: null,
  ...overrides,
});

/** Drizzle-like chain: builder methods return itself; awaiting yields `result`. */
function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['where', 'limit', 'orderBy', 'for']) c[m] = () => c;
  c.returning = () => Promise.resolve(result);
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

describe('toAdminBanner', () => {
  it('labels live, scheduled, expired and inactive', () => {
    expect(toAdminBanner(row(), now).status).toBe('live');
    expect(toAdminBanner(row({ isActive: false }), now).status).toBe('inactive');
    expect(toAdminBanner(row({ validFrom: new Date('2026-12-10T00:00:00Z') }), now).status).toBe(
      'scheduled',
    );
    expect(toAdminBanner(row({ validUntil: new Date('2026-12-01T00:00:00Z') }), now).status).toBe(
      'expired',
    );
  });
});

describe('BannersService', () => {
  let selectResults: unknown[][];
  let inserted: Record<string, unknown>[];
  let updated: Record<string, unknown>[];
  let deletedCount: number;

  beforeEach(() => {
    selectResults = [];
    inserted = [];
    updated = [];
    deletedCount = 1;

    const select = () => ({ from: () => chain(selectResults.shift() ?? []) });
    const update = () => ({
      set: (values: Record<string, unknown>) => {
        updated.push(values);
        return chain([row(values as Partial<Row>)]);
      },
    });
    jest.spyOn(db, 'select').mockImplementation(select as never);
    jest.spyOn(db, 'update').mockImplementation(update as never);
    jest.spyOn(db, 'insert').mockImplementation(
      () =>
        ({
          values: (values: Record<string, unknown>) => {
            inserted.push(values);
            return chain([row(values as Partial<Row>)]);
          },
        }) as never,
    );
    jest
      .spyOn(db, 'delete')
      .mockImplementation(() => ({ where: () => chain(deletedCount ? [{ id }] : []) }) as never);
    jest
      .spyOn(db, 'transaction')
      .mockImplementation((async (cb: (tx: unknown) => unknown) =>
        cb({ select, update })) as never);
  });

  afterEach(() => jest.restoreAllMocks());

  const service = () => new BannersService();

  it('appends a new banner to the end of its location', async () => {
    selectResults = [[{ max: 2 }]];
    await service().create({
      title: 'New',
      subtitle: null,
      linkUrl: null,
      buttonText: null,
      desktopImageUrl: '/banner/a.webp',
      mobileImageUrl: null,
      displayLocation: 'hero',
      isActive: true,
      validFrom: null,
      validUntil: null,
    });
    expect(inserted[0]).toMatchObject({ title: 'New', displayLocation: 'hero', sortOrder: 3 });
  });

  it('starts at 0 in an empty location', async () => {
    selectResults = [[{ max: null }]];
    await service().create({
      title: 'First',
      subtitle: null,
      linkUrl: null,
      buttonText: null,
      desktopImageUrl: '/banner/a.webp',
      mobileImageUrl: null,
      displayLocation: 'promotion',
      isActive: true,
      validFrom: null,
      validUntil: null,
    });
    expect(inserted[0]).toMatchObject({ sortOrder: 0 });
  });

  it('rejects an update whose end date lands before the stored start date', async () => {
    selectResults = [[row({ validFrom: new Date('2026-12-20T00:00:00Z') })]];
    await expect(
      service().update(id, { validUntil: '2026-12-10T00:00:00.000Z' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updated).toHaveLength(0);
  });

  it('moves a banner to the end of its new location', async () => {
    selectResults = [[row()], [{ max: 4 }]];
    await service().update(id, { displayLocation: 'promotion' });
    expect(updated[0]).toMatchObject({ displayLocation: 'promotion', sortOrder: 5 });
  });

  it('404s an unknown banner', async () => {
    selectResults = [[]];
    await expect(service().update(id, { title: 'x' })).rejects.toBeInstanceOf(NotFoundException);
    deletedCount = 0;
    await expect(service().remove(id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('reorders a whole location inside one transaction', async () => {
    selectResults = [[{ id }, { id: id2 }]];
    await service().reorder({ displayLocation: 'hero', ids: [id2, id] });
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(updated).toEqual([{ sortOrder: 0 }, { sortOrder: 1 }]);
  });

  it('asks the storefront to refresh its banners after a change', async () => {
    process.env.REVALIDATE_SECRET = 'x'.repeat(24);
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(null));
    try {
      selectResults = [[{ id }]];
      await service().setActive(id, false);
      await service().remove(id);
      await service().reorder({ displayLocation: 'hero', ids: [id] });
      const urls = fetchSpy.mock.calls.map(([url]) => String(url));
      expect(urls).toHaveLength(3);
      expect(urls.every((url) => url.endsWith('/api/revalidate?tag=banners'))).toBe(true);
    } finally {
      delete process.env.REVALIDATE_SECRET;
    }
  });

  it('refuses a reorder that misses or adds banners', async () => {
    selectResults = [[{ id }, { id: id2 }]];
    await expect(service().reorder({ displayLocation: 'hero', ids: [id] })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(updated).toHaveLength(0);
  });
});
