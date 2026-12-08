import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DeliveryZonesService } from '../src/modules/settings/delivery-zones.service';
import { SettingsService } from '../src/modules/settings/settings.service';
import { RedirectsService } from '../src/modules/settings/redirects.service';
import { SettingsController } from '../src/modules/settings/settings.controller';
import { db } from '../src/database';

jest.mock('../src/database', () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
}));

const mockedDb = db as unknown as {
  select: jest.Mock;
  insert: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
};

describe('Settings Module (Delivery Zones, Site Settings & 301 Redirects)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('DeliveryZonesService', () => {
    let service: DeliveryZonesService;

    beforeEach(() => {
      service = new DeliveryZonesService();
    });

    it('returns active delivery zones with charges', async () => {
      const activeZones = [
        {
          id: '11111111-1111-1111-1111-111111111111',
          name: 'Inside Dhaka',
          charge: '80.00',
          coverageAreas: 'Dhaka North & South City Corporation',
          estimatedDeliveryDays: '1-2 Days',
          isActive: true,
        },
        {
          id: '22222222-2222-2222-2222-222222222222',
          name: 'Sub-Dhaka / Suburban Metro',
          charge: '120.00',
          coverageAreas: 'Savar, Gazipur, Keraniganj, Narayanganj',
          estimatedDeliveryDays: '2-3 Days',
          isActive: true,
        },
      ];

      const orderByMock = jest.fn().mockResolvedValue(activeZones);
      const whereMock = jest.fn().mockReturnValue({ orderBy: orderByMock });
      const fromMock = jest.fn().mockReturnValue({ where: whereMock });
      mockedDb.select.mockReturnValue({ from: fromMock });

      const result = await service.getActiveZones();

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('Inside Dhaka');
      expect(result[0].charge).toBe('80.00');
    });

    it('updates a delivery zone charge and returns the updated record', async () => {
      const zoneId = '11111111-1111-1111-1111-111111111111';
      const updatedZone = {
        id: zoneId,
        name: 'Inside Dhaka',
        charge: '90.00',
        coverageAreas: 'Dhaka Metro',
        estimatedDeliveryDays: '1-2 Days',
        isActive: true,
      };

      const returningMock = jest.fn().mockResolvedValue([updatedZone]);
      const whereMock = jest.fn().mockReturnValue({ returning: returningMock });
      const setMock = jest.fn().mockReturnValue({ where: whereMock });
      mockedDb.update.mockReturnValue({ set: setMock });

      const result = await service.updateZone(zoneId, {
        charge: 90,
        coverageAreas: 'Dhaka Metro',
      });

      expect(result.charge).toBe('90.00');
      expect(setMock).toHaveBeenCalledWith(
        expect.objectContaining({
          charge: '90.00',
          coverageAreas: 'Dhaka Metro',
        }),
      );
    });

    it('throws NotFoundException when updating a non-existent delivery zone', async () => {
      const returningMock = jest.fn().mockResolvedValue([]);
      const whereMock = jest.fn().mockReturnValue({ returning: returningMock });
      const setMock = jest.fn().mockReturnValue({ where: whereMock });
      mockedDb.update.mockReturnValue({ set: setMock });

      await expect(
        service.updateZone('99999999-9999-9999-9999-999999999999', { charge: 100 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('SettingsService', () => {
    let service: SettingsService;

    beforeEach(() => {
      service = new SettingsService();
    });

    it('returns default branding, title templates, and null tracking IDs when DB is empty', async () => {
      const fromMock = jest.fn().mockResolvedValue([]);
      mockedDb.select.mockReturnValue({ from: fromMock });

      const result = await service.getPublicSettings();

      expect(result.branding.storeName).toBe('Ruvlora');
      expect(result.seo.titleTemplate).toBe('%s | Ruvlora');
      expect(result.tracking).toEqual({
        ga4MeasurementId: null,
        metaPixelId: null,
        gtmContainerId: null,
      });
    });

    it('returns stored settings and strips invalid tracking IDs', async () => {
      const rows = [
        {
          key: 'branding',
          valueJson: { storeName: 'Ruvlora Atelier', tagline: 'Extrait de Parfum' },
        },
        {
          key: 'seo',
          valueJson: { titleTemplate: '%s — Ruvlora' },
        },
        {
          key: 'tracking',
          valueJson: {
            ga4MeasurementId: 'G-ABCD1234',
            metaPixelId: 'invalid-pixel',
            gtmContainerId: 'GTM-XYZ123',
          },
        },
      ];

      const fromMock = jest.fn().mockResolvedValue(rows);
      mockedDb.select.mockReturnValue({ from: fromMock });

      const result = await service.getPublicSettings();

      expect(result.branding.storeName).toBe('Ruvlora Atelier');
      expect(result.seo.titleTemplate).toBe('%s — Ruvlora');
      expect(result.tracking.ga4MeasurementId).toBe('G-ABCD1234');
      expect(result.tracking.metaPixelId).toBeNull();
      expect(result.tracking.gtmContainerId).toBe('GTM-XYZ123');
    });

    it('refuses the reserved fraud_check key in any spelling', async () => {
      for (const key of ['fraud_check', ' FRAUD_CHECK ']) {
        await expect(
          service.upsertSetting(key, { safeFrom: 10, highBelow: 5, minParcels: 0 }, 'admin-uuid-1'),
        ).rejects.toThrow(ForbiddenException);
      }
      expect(mockedDb.insert).not.toHaveBeenCalled();
    });

    it('rejects invalid tracking IDs on upsertSetting', async () => {
      await expect(
        service.upsertSetting('tracking', { ga4MeasurementId: 'INVALID-ID' }, 'admin-uuid-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('RedirectsService', () => {
    let service: RedirectsService;

    beforeEach(() => {
      service = new RedirectsService();
    });

    it('resolves an active 301 redirect with normalized path and increments hitCount', async () => {
      const redirectRow = {
        id: '33333333-3333-3333-3333-333333333333',
        sourcePath: '/perfumes/old-oud',
        targetPath: '/perfumes/royal-oud-extrait',
        statusCode: 301,
        isActive: true,
        hitCount: 5,
      };

      const limitMock = jest.fn().mockResolvedValue([redirectRow]);
      const whereMock = jest.fn().mockReturnValue({ limit: limitMock });
      const fromMock = jest.fn().mockReturnValue({ where: whereMock });
      mockedDb.select.mockReturnValue({ from: fromMock });

      const updateWhereMock = jest.fn().mockResolvedValue(undefined);
      const setMock = jest.fn().mockReturnValue({ where: updateWhereMock });
      mockedDb.update.mockReturnValue({ set: setMock });

      const result = await service.resolveRedirect('  /perfumes/old-oud/  ');

      expect(result).toEqual({
        matched: true,
        sourcePath: '/perfumes/old-oud',
        targetUrl: '/perfumes/royal-oud-extrait',
        statusCode: 301,
      });
      expect(mockedDb.update).toHaveBeenCalledTimes(1);
    });

    it('returns matched: false when no active redirect exists', async () => {
      const limitMock = jest.fn().mockResolvedValue([]);
      const whereMock = jest.fn().mockReturnValue({ limit: limitMock });
      const fromMock = jest.fn().mockReturnValue({ where: whereMock });
      mockedDb.select.mockReturnValue({ from: fromMock });

      const result = await service.resolveRedirect('/non-existent-path');

      expect(result).toEqual({
        matched: false,
        sourcePath: '/non-existent-path',
        targetUrl: null,
        statusCode: null,
      });
    });

    it('rejects self-redirects when creating a redirect', async () => {
      await expect(
        service.createRedirect({
          sourcePath: '/same-path/',
          targetPath: '/same-path',
          statusCode: 301,
          isActive: true,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws ConflictException when sourcePath already exists', async () => {
      const limitMock = jest.fn().mockResolvedValue([{ id: 'existing-id' }]);
      const whereMock = jest.fn().mockReturnValue({ limit: limitMock });
      const fromMock = jest.fn().mockReturnValue({ where: whereMock });
      mockedDb.select.mockReturnValue({ from: fromMock });

      await expect(
        service.createRedirect({
          sourcePath: '/old-slug',
          targetPath: '/new-slug',
          statusCode: 301,
          isActive: true,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('SettingsController', () => {
    it('routes public endpoints to the corresponding services', async () => {
      const mockZonesService = {
        getActiveZones: jest.fn().mockResolvedValue([{ name: 'Inside Dhaka', charge: '80.00' }]),
      } as unknown as DeliveryZonesService;
      const mockSettingsService = {
        getPublicSettings: jest.fn().mockResolvedValue({ branding: { storeName: 'Ruvlora' } }),
      } as unknown as SettingsService;
      const mockRedirectsService = {
        resolveRedirect: jest.fn().mockResolvedValue({
          matched: true,
          sourcePath: '/a',
          targetUrl: '/b',
          statusCode: 301,
        }),
      } as unknown as RedirectsService;

      const controller = new SettingsController(
        mockZonesService,
        mockSettingsService,
        mockRedirectsService,
      );

      await expect(controller.getActiveDeliveryZones()).resolves.toEqual([
        { name: 'Inside Dhaka', charge: '80.00' },
      ]);
      await expect(controller.getPublicSettings()).resolves.toEqual({
        branding: { storeName: 'Ruvlora' },
      });
      await expect(controller.resolveRedirect('/a')).resolves.toEqual({
        matched: true,
        sourcePath: '/a',
        targetUrl: '/b',
        statusCode: 301,
      });
      await expect(controller.resolveRedirect('')).rejects.toThrow(BadRequestException);
    });
  });
});
