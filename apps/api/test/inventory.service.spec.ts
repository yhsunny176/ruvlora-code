import { BadRequestException, NotFoundException } from '@nestjs/common';
import { InventoryService } from '../src/modules/inventory/inventory.service';
import { db } from '../src/database';
import { inventoryLogs, productVariants } from '../src/database/schema';

describe('InventoryService', () => {
  const variantId = '123e4567-e89b-12d3-a456-426614174020';
  const adminId = '123e4567-e89b-12d3-a456-426614174099';
  let service: InventoryService;

  beforeEach(() => {
    service = new InventoryService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('throws NotFoundException when variant does not exist', async () => {
    const txMock = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => ({
            for: jest.fn().mockResolvedValue([]),
          })),
        })),
      })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(txMock));

    await expect(
      service.adjustStock(
        {
          variantId,
          quantityChange: 5,
          changeType: 'manual_restock',
          note: 'New shipment arrived',
        },
        adminId,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException when adjustment would make stock negative', async () => {
    const txMock = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => ({
            for: jest.fn().mockResolvedValue([{ id: variantId, sku: 'RL-100', stockQuantity: 2 }]),
          })),
        })),
      })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(txMock));

    await expect(
      service.adjustStock(
        {
          variantId,
          quantityChange: -5,
          changeType: 'damage_writeoff',
          note: 'Damaged bottles',
        },
        adminId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('updates stock and inserts inventory log atomically', async () => {
    const updatedSets: Array<{ table: unknown; values: any }> = [];
    const insertedValues: Array<{ table: unknown; values: any }> = [];

    const txMock = {
      select: jest.fn(() => ({
        from: jest.fn(() => ({
          where: jest.fn(() => ({
            for: jest.fn().mockResolvedValue([{ id: variantId, sku: 'RL-100', stockQuantity: 10 }]),
          })),
        })),
      })),
      update: jest.fn((table: unknown) => ({
        set: jest.fn((values: any) => {
          updatedSets.push({ table, values });
          return { where: jest.fn().mockResolvedValue(undefined) };
        }),
      })),
      insert: jest.fn((table: unknown) => ({
        values: jest.fn((values: any) => {
          insertedValues.push({ table, values });
          return { returning: jest.fn().mockResolvedValue([{ id: 'log-1' }]) };
        }),
      })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(txMock));

    const result = await service.adjustStock(
      {
        variantId,
        quantityChange: 5,
        changeType: 'manual_restock',
        note: 'Supplier restock',
      },
      adminId,
    );

    expect(result).toEqual({
      variantId,
      sku: 'RL-100',
      previousStock: 10,
      newStock: 15,
      logId: 'log-1',
    });
    expect(updatedSets.find((u) => u.table === productVariants)?.values.stockQuantity).toBe(15);
    expect(insertedValues.find((i) => i.table === inventoryLogs)?.values).toMatchObject({
      variantId,
      changeType: 'manual_restock',
      quantityChange: 5,
      previousStock: 10,
      newStock: 15,
      referenceId: adminId,
    });
  });
});
