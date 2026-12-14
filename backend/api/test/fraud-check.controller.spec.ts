import { BadRequestException, type ArgumentMetadata } from '@nestjs/common';
import { ROLES_KEY } from '../src/modules/auth/roles.decorator';
import { ZodValidationPipe } from '../src/common/pipes/zod-validation.pipe';
import { FraudCheckController } from '../src/modules/fraud-check/fraud-check.controller';
import type { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import { FraudCheckLookupSchema, FraudCheckSettingsSchema } from '@ruvlora/shared';

const rolesOf = (method: keyof FraudCheckController) =>
  Reflect.getMetadata(ROLES_KEY, FraudCheckController.prototype[method]);

describe('FraudCheckController', () => {
  it('gates re-check, lookup and settings view on permission keys; only the owner saves', () => {
    expect(rolesOf('recheck')).toEqual(['owner', 'manager', 'staff']);
    expect(rolesOf('getSettings')).toEqual(['owner', 'manager', 'staff']);
    expect(rolesOf('lookup')).toEqual(['owner', 'manager', 'staff']);
    expect(rolesOf('updateSettings')).toEqual(['owner']);
  });

  it('rejects a bad settings body with 400', () => {
    const pipe = new ZodValidationPipe(FraudCheckSettingsSchema);
    const meta: ArgumentMetadata = { type: 'body' };
    expect(() => pipe.transform({ safeFrom: 50, highBelow: 60, minParcels: 3 }, meta)).toThrow(
      BadRequestException,
    );
    expect(() => pipe.transform({ safeFrom: 80, highBelow: 50, minParcels: 21 }, meta)).toThrow(
      BadRequestException,
    );
  });

  it('normalizes a lookup phone to 01… and rejects a bad one with 400', () => {
    const pipe = new ZodValidationPipe(FraudCheckLookupSchema);
    const meta: ArgumentMetadata = { type: 'body' };
    expect(pipe.transform({ phone: '+880 1712-345678' }, meta)).toEqual({ phone: '01712345678' });
    expect(() => pipe.transform({ phone: '12345' }, meta)).toThrow(BadRequestException);
  });

  it('passes the admin id and client IP to the update', async () => {
    const service = { updateSettings: jest.fn(async (s: unknown) => s) };
    const controller = new FraudCheckController(service as unknown as FraudCheckService);
    const body = { safeFrom: 90, highBelow: 60, minParcels: 5 };
    const req = { user: { id: 'admin-1' }, ip: '203.0.113.9', headers: {} };

    await controller.updateSettings(body, req as never);
    expect(service.updateSettings).toHaveBeenCalledWith(body, 'admin-1', '203.0.113.9');
  });
});
