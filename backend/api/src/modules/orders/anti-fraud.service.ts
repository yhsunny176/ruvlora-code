import { Injectable, Logger, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq, or, and, inArray } from 'drizzle-orm';
import { blockedPhoneSpellings } from '@ruvlora/shared';
import { db } from '../../database';
import { blockedEntities } from '../../database/schema';

@Injectable()
export class AntiFraudService {
  private readonly logger = new Logger(AntiFraudService.name);
  private turnstileSecret: string;

  constructor(private configService: ConfigService) {
    this.turnstileSecret =
      this.configService.get<string>('CLOUDFLARE_TURNSTILE_SECRET_KEY') ||
      process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY ||
      '';
  }

  async verifyTurnstileToken(token: string, ip: string): Promise<boolean> {
    // Test bypass strictly limited to automated test environment (NEVER production)
    if (process.env.NODE_ENV === 'test') {
      return true;
    }

    if (!this.turnstileSecret) {
      if (process.env.NODE_ENV === 'production') {
        this.logger.error('Turnstile secret key missing in production environment');
        return false;
      }
      return true;
    }

    try {
      const formData = new URLSearchParams();
      formData.append('secret', this.turnstileSecret);
      formData.append('response', token);
      if (ip) {
        formData.append('remoteip', ip);
      }

      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: formData,
      });

      const result = (await response.json()) as { success: boolean; 'error-codes'?: string[] };

      if (!result.success) {
        this.logger.warn(
          `Turnstile verification failed for IP ${ip}: ${result['error-codes']?.join(', ')}`,
        );
        return false;
      }

      return true;
    } catch (err) {
      this.logger.error(`Error connecting to Cloudflare Turnstile: ${err}`);
      return false;
    }
  }

  async checkBlocklist(phone: string, ip: string): Promise<void> {
    const conditions = [];
    if (phone) {
      conditions.push(
        and(
          eq(blockedEntities.type, 'phone'),
          inArray(blockedEntities.value, blockedPhoneSpellings(phone)),
        ),
      );
    }
    if (ip) {
      conditions.push(and(eq(blockedEntities.type, 'ip'), eq(blockedEntities.value, ip)));
    }

    if (conditions.length === 0) return;

    const blocked = await db
      .select()
      .from(blockedEntities)
      .where(or(...conditions))
      .limit(1);

    if (blocked.length > 0) {
      const reason = blocked[0]?.reason || 'Suspicious order activity detected';
      this.logger.warn(
        `Rejected order from blocked entity: ${blocked[0]?.type}=${blocked[0]?.value} (Reason: ${reason})`,
      );
      throw new ForbiddenException(`Order cannot be placed: ${reason}`);
    }
  }

  /**
   * Blocklist entry for a phone, matching both stored spellings (01… and +8801…).
   * Used by manual orders, where only the owner may override a block.
   */
  async findBlockedPhone(phone: string): Promise<{ reason: string } | null> {
    const [blocked] = await db
      .select({ reason: blockedEntities.reason })
      .from(blockedEntities)
      .where(
        and(
          eq(blockedEntities.type, 'phone'),
          inArray(blockedEntities.value, blockedPhoneSpellings(phone)),
        ),
      )
      .limit(1);
    return blocked ? { reason: blocked.reason || 'Suspicious order activity' } : null;
  }
}
