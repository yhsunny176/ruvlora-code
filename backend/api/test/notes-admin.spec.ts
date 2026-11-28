import { ConflictException, NotFoundException } from '@nestjs/common';
import { NotesController } from '../src/modules/catalog/notes.controller';
import { db } from '../src/database';

jest.mock('../src/database', () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
}));

const NOTE_ID = '123e4567-e89b-12d3-a456-426614174010';

/** Builds a thenable chain: every builder method returns the chain; awaiting resolves `rows`. */
function chain(rows: unknown[]): Record<string, jest.Mock> & PromiseLike<unknown[]> {
  const c: Record<string, unknown> = {};
  for (const m of ['from', 'where', 'limit', 'orderBy', 'groupBy', 'set', 'values', 'returning']) {
    c[m] = jest.fn(() => c);
  }
  c.then = (res: (v: unknown[]) => unknown, rej: (e: unknown) => unknown) =>
    Promise.resolve(rows).then(res, rej);
  return c as never;
}

describe('NotesController (admin management)', () => {
  let controller: NotesController;
  const mdb = db as unknown as Record<string, jest.Mock>;

  beforeEach(() => {
    jest.resetAllMocks();
    controller = new NotesController();
  });

  it('listAdminNotes returns notes with usage counts', async () => {
    mdb.select
      .mockReturnValueOnce(
        chain([{ id: NOTE_ID, name: 'Bergamot', slug: 'bergamot', category: 'Citrus' }]),
      )
      .mockReturnValueOnce(chain([{ noteId: NOTE_ID, count: 3 }]));

    const result = await controller.listAdminNotes();
    expect(result).toEqual([
      { id: NOTE_ID, name: 'Bergamot', slug: 'bergamot', category: 'Citrus', usageCount: 3 },
    ]);
  });

  it('updateNote throws NotFoundException for unknown id', async () => {
    mdb.select.mockReturnValueOnce(chain([]));
    await expect(controller.updateNote(NOTE_ID, { name: 'X Note' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updateNote throws ConflictException when slug belongs to another note', async () => {
    mdb.select
      .mockReturnValueOnce(chain([{ id: NOTE_ID, slug: 'old' }]))
      .mockReturnValueOnce(chain([{ id: 'other-id' }]));
    await expect(controller.updateNote(NOTE_ID, { slug: 'taken' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('updateNote returns the updated row', async () => {
    mdb.select.mockReturnValueOnce(chain([{ id: NOTE_ID, slug: 'old' }]));
    mdb.update.mockReturnValueOnce(chain([{ id: NOTE_ID, name: 'Neroli', slug: 'old' }]));
    const result = await controller.updateNote(NOTE_ID, { name: 'Neroli' });
    expect(result).toEqual({ id: NOTE_ID, name: 'Neroli', slug: 'old' });
  });

  it('deleteNote returns 409 when linked to products', async () => {
    mdb.select
      .mockReturnValueOnce(chain([{ id: NOTE_ID }]))
      .mockReturnValueOnce(chain([{ count: 2 }]));
    await expect(controller.deleteNote(NOTE_ID)).rejects.toBeInstanceOf(ConflictException);
    expect(mdb.delete).not.toHaveBeenCalled();
  });

  it('deleteNote removes an unused note', async () => {
    mdb.select
      .mockReturnValueOnce(chain([{ id: NOTE_ID }]))
      .mockReturnValueOnce(chain([{ count: 0 }]));
    mdb.delete.mockReturnValueOnce(chain([]));
    await expect(controller.deleteNote(NOTE_ID)).resolves.toEqual({ deleted: true, id: NOTE_ID });
  });
});
