import { ConflictException, NotFoundException } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/node-postgres';
import { brands } from '../src/database/schema';
import { BrandsService } from '../src/modules/catalog/brands.service';
import { db } from '../src/database';

jest.mock('../src/database', () => ({ db: { select: jest.fn(), update: jest.fn() } }));
jest.mock('../src/common/revalidate', () => ({ revalidateStorefront: jest.fn() }));

const ID = '11111111-1111-4111-8111-111111111111';
const mockDb = db as unknown as { select: jest.Mock; update: jest.Mock };
const sqlDb = drizzle.mock();

/** select() chains that resolve to the given rows, one per call. */
function selectReturns(...results: unknown[][]) {
  for (const rows of results) {
    const chain = { from: () => chain, where: () => chain, limit: () => Promise.resolve(rows) };
    mockDb.select.mockReturnValueOnce(chain);
  }
}

describe('BrandsService.update', () => {
  let setArg: Record<string, unknown> | undefined;
  beforeEach(() => {
    jest.clearAllMocks();
    mockDb.update.mockReturnValue({
      set: (v: Record<string, unknown>) => {
        setArg = v;
        return { where: () => ({ returning: () => Promise.resolve([{ id: ID }]) }) };
      },
    });
  });

  it('writes only the fields that were sent', async () => {
    selectReturns([{ id: ID, slug: 'old' }]);
    await new BrandsService().update(ID, { name: 'Lattafa', isActive: false });
    const { sql, params } = sqlDb.update(brands).set(setArg!).where(undefined).toSQL();
    expect(sql).toMatch(/^update "brands" set "name" = \$1, "is_active" = \$2, "updated_at" = \$3/);
    expect(params.slice(0, 2)).toEqual(['Lattafa', false]);
  });

  it('404s for an unknown brand', async () => {
    selectReturns([]);
    await expect(new BrandsService().update(ID, { name: 'x' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('409s when the new slug belongs to another brand', async () => {
    selectReturns([{ id: ID, slug: 'old' }], [{ id: 'other' }]);
    await expect(new BrandsService().update(ID, { slug: 'taken' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(mockDb.update).not.toHaveBeenCalled();
  });
});
