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
    transaction: jest.fn(),
  },
}));

const mockedDb = db as unknown as {
  select: jest.Mock;
  insert: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
  transaction: jest.Mock;
};

describe('Settings Module (Delivery Zones, Site Settings & 301 Redirects)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('DeliveryZonesService', () => {
    let service: DeliveryZonesService;

    beforeEach(() => {
      service = new DeliveryZonesService();
      // Zone updates run in a transaction; the mock tx is the db mock itself.
      mockedDb.transaction.mockImplementation(async (fn: (t: typeof mockedDb) => unknown) =>
        fn(mockedDb),
      );
    });

    const mockActiveZoneIds = (ids: string[]) => {
      const forMock = jest.fn().mockResolvedValue(ids.map((id) => ({ id })));
      mockedDb.select.mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({ for: forMock }),
        }),
      });
      return forMock;
    };

    it('refuses to deactivate the last active zone with 400 and updates nothing', async () => {
      const zoneId = '11111111-1111-1111-1111-111111111111';
      const forMock = mockActiveZoneIds([zoneId]);

      await expect(service.updateZone(zoneId, { isActive: false })).rejects.toThrow(
        BadRequestException,
      );
      expect(forMock).toHaveBeenCalledWith('update');
      expect(mockedDb.update).not.toHaveBeenCalled();
    });

    it('deactivates a zone while another zone stays active', async () => {
      const zoneId = '11111111-1111-1111-1111-111111111111';
      mockActiveZoneIds([zoneId, '22222222-2222-2222-2222-222222222222']);
      const returningMock = jest.fn().mockResolvedValue([{ id: zoneId, isActive: false }]);
      const setMock = jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({ returning: returningMock }),
      });
      mockedDb.update.mockReturnValue({ set: setMock });

      const result = await service.updateZone(zoneId, { isActive: false });

      expect(result.isActive).toBe(false);
      expect(setMock).toHaveBeenCalledWith({ isActive: false });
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

    it('creates a zone active with no coverage text when those are left out', async () => {
      const returningMock = jest.fn().mockResolvedValue([{ id: 'z1' }]);
      const valuesMock = jest.fn().mockReturnValue({ returning: returningMock });
      mockedDb.insert.mockReturnValue({ values: valuesMock });

      await expect(
        service.createZone({
          name: 'Outside Dhaka',
          charge: 150,
          estimatedDeliveryDays: '3-5 Days',
        }),
      ).resolves.toEqual({ id: 'z1' });
      expect(valuesMock).toHaveBeenCalledWith({
        name: 'Outside Dhaka',
        charge: '150.00',
        coverageAreas: null,
        estimatedDeliveryDays: '3-5 Days',
        isActive: true,
      });
    });

    it('creates an inactive zone with coverage text when they are sent', async () => {
      const valuesMock = jest
        .fn()
        .mockReturnValue({ returning: jest.fn().mockResolvedValue([{ id: 'z2' }]) });
      mockedDb.insert.mockReturnValue({ values: valuesMock });

      await service.createZone({
        name: 'Hill Tracts',
        charge: 200.5,
        coverageAreas: 'Rangamati, Bandarban',
        estimatedDeliveryDays: '5-7 Days',
        isActive: false,
      });
      expect(valuesMock).toHaveBeenCalledWith(
        expect.objectContaining({
          charge: '200.50',
          coverageAreas: 'Rangamati, Bandarban',
          isActive: false,
        }),
      );
    });

    it('lists inactive zones too for admin, cheapest first', async () => {
      const zones = [
        { id: 'a', isActive: false },
        { id: 'b', isActive: true },
      ];
      const orderByMock = jest.fn().mockResolvedValue(zones);
      const fromMock = jest.fn().mockReturnValue({ orderBy: orderByMock });
      mockedDb.select.mockReturnValue({ from: fromMock });

      await expect(service.listAllZones()).resolves.toEqual(zones);
      expect(fromMock.mock.results[0]?.value).not.toHaveProperty('where');
    });

    it('renames a zone and changes its days without the last-active check', async () => {
      const setMock = jest.fn().mockReturnValue({
        where: jest
          .fn()
          .mockReturnValue({ returning: jest.fn().mockResolvedValue([{ id: 'z1' }]) }),
      });
      mockedDb.update.mockReturnValue({ set: setMock });

      await service.updateZone('z1', { name: 'Dhaka City', estimatedDeliveryDays: '1 Day' });
      expect(setMock).toHaveBeenCalledWith({ name: 'Dhaka City', estimatedDeliveryDays: '1 Day' });
      expect(mockedDb.select).not.toHaveBeenCalled();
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
    const owner = { id: '44444444-4444-4444-4444-444444444444', role: 'owner' as const };
    const manager = { id: '55555555-5555-5555-5555-555555555555', role: 'manager' as const };
    const validFooter = {
      tagline: 'Luxury fragrances',
      phone: '+8801751832763',
      addressLines: ['Bashundhara R/A, 1219', 'Dhaka, Bangladesh'],
      socialLinks: [{ network: 'facebook', url: 'https://www.facebook.com/ruvlora' }],
      informationLinks: [{ label: 'Privacy Policy', href: '/privacy-policy' }],
      usefulLinks: [{ label: 'All Perfumes', href: '/shop' }],
    };
    const validGeneral = {
      storeName: 'Ruvlora',
      logoUrl: null,
      supportPhone: '+8801751832763',
      supportEmail: '',
      address: 'Dhaka',
      invoiceAddress: null,
    };

    // Mocks db.transaction: before-row select, upsert returning, audit insert.
    const mockTransaction = (beforeValue: unknown) => {
      const auditValues = jest.fn().mockResolvedValue(undefined);
      const upsertValues = jest.fn().mockReturnValue({
        onConflictDoUpdate: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([{ id: 'row-1', key: 'footer' }]),
        }),
      });
      const tx = {
        select: jest.fn().mockReturnValue({
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              for: jest
                .fn()
                .mockResolvedValue(beforeValue === undefined ? [] : [{ value: beforeValue }]),
            }),
          }),
        }),
        insert: jest
          .fn()
          .mockReturnValueOnce({ values: upsertValues })
          .mockReturnValueOnce({ values: auditValues }),
      };
      mockedDb.transaction.mockImplementation(async (fn: (t: typeof tx) => unknown) => fn(tx));
      return { upsertValues, auditValues };
    };

    const mockPublicRows = (rows: { key: string; valueJson: unknown }[]) => {
      mockedDb.select.mockReturnValue({
        from: jest.fn().mockReturnValue({ where: jest.fn().mockResolvedValue(rows) }),
      });
    };

    beforeEach(() => {
      service = new SettingsService();
    });

    it('returns only valid public keys and omits invalid or admin-only ones', async () => {
      mockPublicRows([
        { key: 'footer', valueJson: validFooter },
        {
          key: 'menu',
          valueJson: {
            items: [{ id: 'x', label: 'X', href: 'javascript:alert(1)', visible: true }],
          },
        },
        { key: 'fraud_check', valueJson: { safeFrom: 10 } },
      ]);

      const result = await service.getPublicSettings();

      expect(result).toEqual({ footer: validFooter });
    });

    it('rejects an unknown key with 400 and writes nothing', async () => {
      await expect(service.upsertSetting('branding', {}, owner, '1.2.3.4')).rejects.toThrow(
        BadRequestException,
      );
      expect(mockedDb.transaction).not.toHaveBeenCalled();
    });

    it('rejects an invalid body with field errors', async () => {
      const error = await service
        .upsertSetting(
          'footer',
          { ...validFooter, usefulLinks: [{ label: 'Bad', href: 'javascript:alert(1)' }] },
          owner,
          '1.2.3.4',
        )
        .catch((e: BadRequestException) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toMatchObject({
        errors: [{ field: 'usefulLinks.0.href' }],
      });
    });

    it('forbids a manager from writing general or seo', async () => {
      for (const key of ['general', 'seo']) {
        await expect(service.upsertSetting(key, validGeneral, manager, '1.2.3.4')).rejects.toThrow(
          ForbiddenException,
        );
      }
      expect(mockedDb.transaction).not.toHaveBeenCalled();
    });

    it('lets a manager write content and audits before/after with the IP', async () => {
      const { upsertValues, auditValues } = mockTransaction({ tagline: 'old' });

      await service.upsertSetting(' Footer ', validFooter, manager, '203.0.113.9');

      expect(upsertValues).toHaveBeenCalledWith(
        expect.objectContaining({ key: 'footer', valueJson: validFooter, updatedBy: manager.id }),
      );
      expect(auditValues).toHaveBeenCalledWith({
        adminId: manager.id,
        action: 'settings.update',
        entity: 'site_settings',
        entityId: 'row-1',
        diffJson: { key: 'footer', before: { tagline: 'old' }, after: validFooter },
        ipAddress: '203.0.113.9',
      });
    });

    it('lets the owner write general and normalises empty strings to null', async () => {
      const { auditValues } = mockTransaction(undefined);

      await service.upsertSetting('general', validGeneral, owner, '1.2.3.4');

      expect(auditValues).toHaveBeenCalledWith(
        expect.objectContaining({
          diffJson: {
            key: 'general',
            before: null,
            after: { ...validGeneral, supportEmail: null },
          },
        }),
      );
    });

    it('revalidates the storefront site-settings tag once per successful write only', async () => {
      process.env.REVALIDATE_SECRET = 'x'.repeat(24);
      const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(null));
      try {
        mockTransaction(undefined);
        await service.upsertSetting('footer', validFooter, manager, '1.2.3.4');
        await service.upsertSetting('menu', { items: 'bad' }, manager, '1.2.3.4').catch(() => {});

        expect(fetchSpy).toHaveBeenCalledTimes(1);
        expect(String(fetchSpy.mock.calls[0][0])).toMatch(/\/api\/revalidate\?tag=site-settings$/);
        expect(fetchSpy.mock.calls[0][1]).toMatchObject({
          method: 'POST',
          headers: { 'x-revalidate-secret': 'x'.repeat(24) },
        });
      } finally {
        fetchSpy.mockRestore();
        delete process.env.REVALIDATE_SECRET;
      }
    });

    it('saves an image-only popup', async () => {
      const { upsertValues } = mockTransaction(undefined);
      const popup = {
        id: '66666666-6666-4666-8666-666666666666',
        name: 'Eid sale',
        imageUrl: 'https://media.example.com/a.webp',
        ctaLabel: null,
        ctaLink: '/shop',
        pages: ['all'],
        trigger: { type: 'delay', seconds: 8 },
        frequency: { type: 'days', days: 7 },
        startsAt: null,
        endsAt: null,
        isActive: true,
      };

      await service.upsertSetting('popups', { items: [popup] }, manager, '1.2.3.4');

      expect(upsertValues).toHaveBeenCalled();
    });

    it('refuses the reserved fraud_check key in any spelling', async () => {
      for (const key of ['fraud_check', ' FRAUD_CHECK ']) {
        await expect(
          service.upsertSetting(
            key,
            { safeFrom: 10, highBelow: 5, minParcels: 0 },
            owner,
            '1.2.3.4',
          ),
        ).rejects.toThrow(ForbiddenException);
      }
      expect(mockedDb.transaction).not.toHaveBeenCalled();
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

    /** Queues the rows each `select().from().where().limit()` call resolves with, in order. */
    const mockSelectRows = (...results: unknown[][]) => {
      for (const rows of results) {
        mockedDb.select.mockReturnValueOnce({
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({ limit: jest.fn().mockResolvedValue(rows) }),
          }),
        });
      }
    };
    const mockInsertReturning = () => {
      const valuesMock = jest.fn().mockReturnValue({
        returning: jest.fn().mockResolvedValue([{ id: 'new-id' }]),
      });
      mockedDb.insert.mockReturnValue({ values: valuesMock });
      return valuesMock;
    };
    const mockUpdateReturning = (rows: unknown[]) => {
      const setMock = jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({ returning: jest.fn().mockResolvedValue(rows) }),
      });
      mockedDb.update.mockReturnValue({ set: setMock });
      return setMock;
    };
    const ruleAtoB = {
      id: '44444444-4444-4444-4444-444444444444',
      sourcePath: '/a',
      targetPath: '/b',
    };

    it('rejects a create that closes a two-hop loop (B -> A while A -> B exists)', async () => {
      mockSelectRows([], [{ id: ruleAtoB.id }]);

      await expect(
        service.createRedirect({
          sourcePath: '/b/',
          targetPath: '/a',
          statusCode: 301,
          isActive: true,
        }),
      ).rejects.toThrow('/b → /a → /b');
      expect(mockedDb.insert).not.toHaveBeenCalled();
    });

    it('creates a redirect when no loop exists', async () => {
      mockSelectRows([], []);
      const valuesMock = mockInsertReturning();

      await service.createRedirect({
        sourcePath: '/old',
        targetPath: '/new/',
        statusCode: 302,
        isActive: true,
      });

      expect(valuesMock).toHaveBeenCalledWith({
        sourcePath: '/old',
        targetPath: '/new',
        statusCode: 302,
        isActive: true,
      });
    });

    it('rejects an update that only changes the target to the existing source', async () => {
      mockSelectRows([ruleAtoB]);

      await expect(service.updateRedirect(ruleAtoB.id, { targetPath: '/a/' })).rejects.toThrow(
        BadRequestException,
      );
      expect(mockedDb.update).not.toHaveBeenCalled();
    });

    it('rejects an update that closes a two-hop loop with another rule', async () => {
      mockSelectRows([{ ...ruleAtoB, targetPath: '/c' }], [{ id: 'rule-b-to-a' }]);

      await expect(service.updateRedirect(ruleAtoB.id, { targetPath: '/b' })).rejects.toThrow(
        'redirect loop',
      );
      expect(mockedDb.update).not.toHaveBeenCalled();
    });

    it('updates only the sent fields once the loop check passes', async () => {
      mockSelectRows([ruleAtoB], []);
      const setMock = mockUpdateReturning([{ ...ruleAtoB, targetPath: '/c' }]);

      await service.updateRedirect(ruleAtoB.id, { targetPath: '/c' });

      expect(setMock).toHaveBeenCalledWith({ targetPath: '/c' });
    });

    it('toggling active skips the loop check', async () => {
      mockSelectRows([ruleAtoB]);
      const setMock = mockUpdateReturning([{ ...ruleAtoB, isActive: false }]);

      await service.updateRedirect(ruleAtoB.id, { isActive: false });

      expect(mockedDb.select).toHaveBeenCalledTimes(1);
      expect(setMock).toHaveBeenCalledWith({ isActive: false });
    });

    it('returns 404 when updating a missing redirect', async () => {
      mockSelectRows([]);

      await expect(service.updateRedirect(ruleAtoB.id, { isActive: false })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('maps a duplicate source on update to 409', async () => {
      mockSelectRows([ruleAtoB], []);
      mockedDb.update.mockReturnValue({
        set: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            returning: jest.fn().mockRejectedValue({ code: '23505' }),
          }),
        }),
      });

      await expect(service.updateRedirect(ruleAtoB.id, { sourcePath: '/taken' })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('SettingsController', () => {
    it('routes public endpoints to the corresponding services', async () => {
      const mockZonesService = {
        getActiveZones: jest.fn().mockResolvedValue([{ name: 'Inside Dhaka', charge: '80.00' }]),
      } as unknown as DeliveryZonesService;
      const mockSettingsService = {
        getPublicSettings: jest.fn().mockResolvedValue({ general: { storeName: 'Ruvlora' } }),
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
        general: { storeName: 'Ruvlora' },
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
