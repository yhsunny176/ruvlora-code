import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { AuthenticatedUser, UserRole } from './roles.decorator';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private jwksClient: JWTVerifyGetKey | null = null;
  private supabaseUrl: string;

  constructor(private configService: ConfigService) {
    this.supabaseUrl =
      this.configService.get<string>('NEXT_PUBLIC_SUPABASE_URL') ||
      process.env.SUPABASE_URL ||
      '';

    if (this.supabaseUrl) {
      try {
        const jwksUrl = new URL(
          '/auth/v1/.well-known/jwks.json',
          this.supabaseUrl,
        );
        this.jwksClient = createRemoteJWKSet(jwksUrl, {
          cacheMaxAge: 3600000, // 1 hour key cache
          cooldownDuration: 30000, // 30 sec cooldown
        });
        this.logger.log(`Initialized JWKS client for Supabase: ${jwksUrl.origin}`);
      } catch (err) {
        this.logger.warn(`Failed to parse Supabase URL for JWKS: ${err}`);
      }
    }
  }

  async verifyToken(token: string): Promise<AuthenticatedUser> {
    try {
      if (!this.jwksClient) {
        // Fallback for local development or testing with mock token
        return this.parseUnverifiedFallback(token);
      }

      const { payload } = await jwtVerify(token, this.jwksClient, {
        issuer: `${this.supabaseUrl}/auth/v1`,
      });

      const appMetadata = (payload['app_metadata'] as Record<string, unknown>) || {};
      const userMetadata = (payload['user_metadata'] as Record<string, unknown>) || {};

      const role =
        (appMetadata['role'] as UserRole) ||
        (userMetadata['role'] as UserRole) ||
        (payload['role'] as UserRole) ||
        'customer';

      return {
        id: payload.sub as string,
        email: payload['email'] as string | undefined,
        phone: payload['phone'] as string | undefined,
        role,
        rawClaims: payload as Record<string, unknown>,
      };
    } catch (error) {
      this.logger.warn(`JWT verification failed: ${error instanceof Error ? error.message : error}`);
      throw new UnauthorizedException('Invalid or expired authentication token');
    }
  }

  private parseUnverifiedFallback(token: string): AuthenticatedUser {
    if (process.env.NODE_ENV === 'production') {
      throw new UnauthorizedException('JWKS service unconfigured in production');
    }

    try {
      const parts = token.split('.');
      if (parts.length !== 3 || !parts[1]) {
        throw new Error('Malformed token');
      }

      const payload = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf-8'),
      );

      return {
        id: payload.sub || 'test-user-id',
        email: payload.email,
        phone: payload.phone,
        role: payload.role || 'customer',
        rawClaims: payload,
      };
    } catch {
      throw new UnauthorizedException('Invalid token structure');
    }
  }
}
