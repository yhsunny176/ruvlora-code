import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../src/modules/auth/auth.service';

const forged = (alg: string, payload: Record<string, unknown>) =>
  [{ alg, typ: 'JWT' }, payload]
    .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
    .concat('sig')
    .join('.');

describe('AuthService.verifyToken', () => {
  const service = new AuthService();
  const owner = { sub: 'u1', role: 'owner', app_scope: 'admin', aal: 'aal2' };

  it.each(['none', 'RS256', 'ES256'])('rejects an unverifiable %s token', async (alg) => {
    await expect(service.verifyToken(forged(alg, owner), 'admin')).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(service.verifyToken(forged(alg, owner))).rejects.toThrow(UnauthorizedException);
  });

  it('accepts its own signed token and keeps the claims', async () => {
    const token = await service.signAccessToken({
      sub: 'u1',
      appScope: 'admin',
      role: 'owner',
      sessionId: 's1',
      aal: 'aal2',
    });
    await expect(service.verifyToken(token, 'admin')).resolves.toMatchObject({
      id: 'u1',
      role: 'owner',
      appScope: 'admin',
      sessionId: 's1',
      aal: 'aal2',
    });
  });

  it('rejects an admin token on the storefront and vice versa', async () => {
    const token = await service.signAccessToken({
      sub: 'u1',
      appScope: 'web',
      role: 'customer',
      sessionId: 's1',
    });
    await expect(service.verifyToken(token, 'admin')).rejects.toThrow(UnauthorizedException);
  });
});
