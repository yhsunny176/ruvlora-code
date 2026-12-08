import {
  Injectable,
  InternalServerErrorException,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT, jwtVerify } from 'jose';
import { randomUUID } from 'node:crypto';
import type { AuthAppScope } from '../../database/schema';
import { ACCESS_TOKEN_TTL_SECONDS } from './auth-cookies.util';
import type { AuthAssuranceLevel, AuthenticatedUser, UserRole } from './roles.decorator';

const BFF_JWT_ISSUER = 'ruvlora-api';
const DEV_FALLBACK_JWT_SECRET = 'ruvlora_dev_only_hs256_secret_do_not_use_in_production_2026';

export interface SignAccessTokenClaims {
  sub: string;
  appScope: AuthAppScope;
  role: UserRole;
  sessionId: string;
  email?: string | undefined;
  phone?: string | undefined;
  aal?: AuthAssuranceLevel | undefined;
  /** Admin signed in with password only because they turned two-factor off. */
  mfaOff?: boolean | undefined;
  ttlSeconds?: number | undefined;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  constructor(@Optional() private configService?: ConfigService) {}

  async signAccessToken(claims: SignAccessTokenClaims): Promise<string> {
    const secretBytes = this.resolveHmacSecret();
    const audience = claims.appScope === 'admin' ? 'ruvlora-admin' : 'ruvlora-web';
    const ttlSeconds = claims.ttlSeconds ?? ACCESS_TOKEN_TTL_SECONDS;

    const payload: Record<string, unknown> = {
      role: claims.role,
      app_scope: claims.appScope,
      sid: claims.sessionId,
      aal: claims.aal ?? 'aal1',
    };
    if (claims.mfaOff) {
      payload['mfa_off'] = true;
    }
    if (claims.email) {
      payload['email'] = claims.email;
    }
    if (claims.phone) {
      payload['phone'] = claims.phone;
    }

    return new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(claims.sub)
      .setIssuer(BFF_JWT_ISSUER)
      .setAudience(audience)
      .setJti(randomUUID())
      .setIssuedAt()
      .setExpirationTime(`${ttlSeconds}s`)
      .sign(secretBytes);
  }

  /** Only tokens this API signed (HS256) are accepted; anything else is refused. */
  async verifyToken(token: string, expectedScope?: AuthAppScope): Promise<AuthenticatedUser> {
    try {
      const user = await this.verifyBffToken(token, expectedScope);
      this.assertScopeCompatibility(user, expectedScope);
      return user;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.logger.warn(
        `JWT verification failed: ${error instanceof Error ? error.message : error}`,
      );
      throw new UnauthorizedException('Invalid or expired authentication token');
    }
  }

  private async verifyBffToken(
    token: string,
    expectedScope?: AuthAppScope,
  ): Promise<AuthenticatedUser> {
    const secretBytes = this.resolveHmacSecret();
    const verifyOptions = expectedScope
      ? {
          issuer: BFF_JWT_ISSUER,
          audience: expectedScope === 'admin' ? 'ruvlora-admin' : 'ruvlora-web',
          algorithms: ['HS256'],
        }
      : {
          issuer: BFF_JWT_ISSUER,
          algorithms: ['HS256'],
        };

    const { payload } = await jwtVerify(token, secretBytes, verifyOptions);
    if (!payload.sub) {
      throw new UnauthorizedException('Token missing subject');
    }

    const tokenScope = payload['app_scope'] as AuthAppScope | undefined;
    const role = (payload['role'] as UserRole | undefined) ?? 'customer';

    return {
      id: payload.sub,
      email: payload['email'] as string | undefined,
      phone: payload['phone'] as string | undefined,
      role,
      appScope: tokenScope,
      sessionId: payload['sid'] as string | undefined,
      aal: (payload['aal'] as AuthAssuranceLevel | undefined) ?? 'aal1',
      rawClaims: payload as Record<string, unknown>,
    };
  }

  private assertScopeCompatibility(user: AuthenticatedUser, expectedScope?: AuthAppScope): void {
    if (!expectedScope) {
      return;
    }
    if (user.appScope && user.appScope !== expectedScope) {
      throw new UnauthorizedException('Token scope is not valid for this application');
    }
    if (expectedScope === 'admin' && user.role === 'customer') {
      throw new UnauthorizedException('Customer credentials cannot access admin endpoints');
    }
  }

  private resolveHmacSecret(): Uint8Array {
    const configured =
      this.configService?.get<string>('AUTH_JWT_SECRET') || process.env.AUTH_JWT_SECRET || '';

    if (configured.length >= 32) {
      return new TextEncoder().encode(configured);
    }

    if (process.env.NODE_ENV === 'production') {
      this.logger.error('AUTH_JWT_SECRET must be at least 32 characters in production');
      throw new InternalServerErrorException('Authentication signing secret is misconfigured');
    }

    return new TextEncoder().encode(configured || DEV_FALLBACK_JWT_SECRET);
  }
}
