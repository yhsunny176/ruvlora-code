import { MediaService } from '../src/modules/media/media.service';
import { R2StorageClient } from '../src/modules/media/r2-storage.client';
import { db } from '../src/database';

jest.mock('../src/database', () => ({
  db: { insert: jest.fn(), select: jest.fn(), update: jest.fn(), delete: jest.fn() },
}));

const mockDb = db as unknown as { select: jest.Mock; update: jest.Mock; delete: jest.Mock };
const batchId = '123e4567-e89b-42d3-a456-426614174000';

function draft(id: string, withMaster = true) {
  return {
    id,
    thumbnailKey: `products/${id}-thumb.webp`,
    cardKey: `products/${id}-card.webp`,
    fullKey: `products/${id}-full.webp`,
    masterKey: withMaster ? `products/${id}-master.webp` : `products/${id}-full.webp`,
  };
}

describe('media batches', () => {
  let r2: { upload: jest.Mock; delete: jest.Mock };
  let service: MediaService;

  beforeEach(() => {
    jest.clearAllMocks();
    r2 = { upload: jest.fn(), delete: jest.fn().mockResolvedValue(undefined) };
    service = new MediaService(r2 as unknown as R2StorageClient);
  });

  describe('commitBatch', () => {
    it('marks the batch drafts as saved and reports how many', async () => {
      const set = jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }]),
        }),
      });
      mockDb.update.mockReturnValue({ set });

      await expect(service.commitBatch(batchId)).resolves.toEqual({ committed: 2 });
      expect(set).toHaveBeenCalledWith(expect.objectContaining({ status: 'ready' }));
    });

    it('can save only some files of the batch', async () => {
      const where = jest.fn().mockReturnValue({
        returning: jest.fn().mockResolvedValue([{ id: 'a' }]),
      });
      mockDb.update.mockReturnValue({ set: jest.fn().mockReturnValue({ where }) });
      await expect(
        service.commitBatch(batchId, ['11111111-1111-4111-8111-111111111111']),
      ).resolves.toEqual({ committed: 1 });
      expect(where).toHaveBeenCalledTimes(1);
    });
  });

  describe('discardBatch', () => {
    it('deletes every file of the unsaved drafts, then the rows', async () => {
      mockDb.select.mockReturnValueOnce({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue([draft('a'), draft('b', false)]),
        }),
      });
      const deleteWhere = jest.fn().mockResolvedValue(undefined);
      mockDb.delete.mockReturnValue({ where: deleteWhere });

      await expect(service.discardBatch(batchId)).resolves.toEqual({ discarded: 2 });
      const keys = r2.delete.mock.calls.map((call) => call[0]);
      expect(keys).toEqual(
        expect.arrayContaining(['products/a-master.webp', 'products/b-full.webp']),
      );
      expect(keys).toHaveLength(7); // a: 4 files, b: 3 (its master is the full copy)
      expect(deleteWhere).toHaveBeenCalledTimes(1);
    });

    it('does nothing when the batch has no drafts left', async () => {
      mockDb.select.mockReturnValueOnce({
        from: jest.fn().mockReturnValue({ where: jest.fn().mockResolvedValue([]) }),
      });
      await expect(service.discardBatch(batchId)).resolves.toEqual({ discarded: 0 });
      expect(r2.delete).not.toHaveBeenCalled();
      expect(mockDb.delete).not.toHaveBeenCalled();
    });

    it('keeps the rows when R2 deletion fails, so a later sweep can retry', async () => {
      mockDb.select.mockReturnValueOnce({
        from: jest.fn().mockReturnValue({ where: jest.fn().mockResolvedValue([draft('a')]) }),
      });
      r2.delete.mockRejectedValueOnce(new Error('R2 down'));
      await expect(service.discardBatch(batchId)).rejects.toThrow('R2 down');
      expect(mockDb.delete).not.toHaveBeenCalled();
    });
  });

  describe('sweepStaleDrafts', () => {
    it('removes drafts older than the cut-off, in bounded chunks', async () => {
      const limit = jest.fn().mockResolvedValue([draft('old')]);
      mockDb.select.mockReturnValueOnce({
        from: jest.fn().mockReturnValue({ where: jest.fn().mockReturnValue({ limit }) }),
      });
      mockDb.delete.mockReturnValue({ where: jest.fn().mockResolvedValue(undefined) });

      await expect(service.sweepStaleDrafts(new Date('2026-11-30T10:00:00Z'))).resolves.toBe(1);
      expect(limit).toHaveBeenCalledWith(200);
      expect(r2.delete).toHaveBeenCalledWith('products/old-master.webp');
    });
  });
});
