import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { and, asc, eq, inArray, isNull, max, ne } from 'drizzle-orm';
import type { AdminUserCreate, AdminUserListItem, AdminUserUpdate } from '@ruvlora/shared';
import { db } from '../../database';
import {
  adminTrustedDevices,
  adminUsers,
  auditLogs,
  authAuditLogs,
  authSessions,
  authTokens,
  type AuthAuditEventType,
} from '../../database/schema';
import { isUniqueViolation } from '../../common/pg-errors';
import { AuthMailerService } from '../auth/auth-mailer.service';
import { AuthSecurityService } from '../auth/auth-security.service';

/** Set-password links for new admins stay valid this long. */
export const ADMIN_INVITE_TTL_HOURS = 24;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Actor = { id: string; ipAddress: string | null };

const SIGN_IN_EVENTS: AuthAuditEventType[] = [
  'login_success',
  'mfa_verified',
  'trusted_device_used',
];

/**
 * Owner-only management of admin accounts. The owner never acts on their own account here
 * (that is the Account page), and the store can never be left without an active owner.
 * Any change that affects access signs the admin out everywhere; their current access token
 * still works until it expires (at most 15 minutes), then refresh re-checks the account.
 */
@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name);

  constructor(
    private readonly security: AuthSecurityService,
    private readonly mailer: AuthMailerService,
  ) {}

  async list(): Promise<AdminUserListItem[]> {
    // Two queries: a correlated subquery here renders the outer id unqualified and never matches.
    const [admins, logins] = await Promise.all([
      db.select().from(adminUsers).orderBy(asc(adminUsers.createdAt)),
      db
        .select({ userId: authAuditLogs.userId, last: max(authAuditLogs.createdAt) })
        .from(authAuditLogs)
        .where(
          and(
            eq(authAuditLogs.appScope, 'admin'),
            inArray(authAuditLogs.eventType, SIGN_IN_EVENTS),
          ),
        )
        .groupBy(authAuditLogs.userId),
    ]);
    const lastLoginBy = new Map(logins.map((l) => [l.userId, l.last]));
    return admins.map((admin) => ({
      id: admin.id,
      email: admin.email,
      fullName: admin.fullName,
      role: admin.role,
      isActive: admin.isActive,
      mfaEnabled: admin.mfaEnabled,
      mfaEnrolled: admin.mfaEnrolledAt !== null,
      lastLoginAt: lastLoginBy.get(admin.id)?.toISOString() ?? null,
      createdAt: admin.createdAt.toISOString(),
    }));
  }

  /** Creates the account with an unknown random password and emails a set-password link. */
  async create(input: AdminUserCreate, actor: Actor): Promise<{ id: string; emailSent: boolean }> {
    const passwordHash = await this.security.hashPassword(randomBytes(32).toString('hex'));
    let id: string;
    try {
      id = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(adminUsers)
          .values({ email: input.email, fullName: input.fullName, role: input.role, passwordHash })
          .returning({ id: adminUsers.id });
        await this.audit(tx, actor, 'admin_user.create', row!.id, {
          email: input.email,
          role: input.role,
        });
        return row!.id;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('An admin with this email already exists.');
      }
      throw error;
    }
    const emailSent = await this.sendSetPasswordLink(id, input.email, input.fullName);
    return { id, emailSent };
  }

  async update(id: string, input: AdminUserUpdate, actor: Actor): Promise<{ id: string }> {
    this.refuseSelf(id, actor);
    await db.transaction(async (tx) => {
      const target = await this.lockAdmin(tx, id);
      const losesOwner =
        target.role === 'owner' &&
        target.isActive &&
        ((input.role !== undefined && input.role !== 'owner') || input.isActive === false);
      if (losesOwner) await this.assertAnotherActiveOwner(tx, id);

      const changes = {
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      };
      await tx
        .update(adminUsers)
        .set({ ...changes, updatedAt: new Date() })
        .where(eq(adminUsers.id, id));
      await this.signOutEverywhere(tx, id);
      await this.audit(tx, actor, 'admin_user.update', id, {
        before: { role: target.role, isActive: target.isActive },
        after: changes,
      });
    });
    return { id };
  }

  /**
   * Permanently removes the account. Orders and history keep the old admin id (no foreign key),
   * so the audit row records who it was.
   */
  async remove(id: string, actor: Actor): Promise<{ id: string }> {
    this.refuseSelf(id, actor);
    await db.transaction(async (tx) => {
      const target = await this.lockAdmin(tx, id);
      if (target.role === 'owner' && target.isActive) await this.assertAnotherActiveOwner(tx, id);
      await this.signOutEverywhere(tx, id);
      // Void unused set-password links so a deleted admin's invite can't be used.
      await tx
        .update(authTokens)
        .set({ usedAt: new Date() })
        .where(
          and(
            eq(authTokens.userId, id),
            eq(authTokens.appScope, 'admin'),
            isNull(authTokens.usedAt),
          ),
        );
      await tx.delete(adminUsers).where(eq(adminUsers.id, id));
      await this.audit(tx, actor, 'admin_user.delete', id, {
        email: target.email,
        fullName: target.fullName,
        role: target.role,
      });
    });
    return { id };
  }

  /** Clears the authenticator; two-factor stays required, so the next sign-in sets it up again. */
  async resetTwoFactor(id: string, actor: Actor): Promise<{ id: string }> {
    this.refuseSelf(id, actor);
    await db.transaction(async (tx) => {
      await this.lockAdmin(tx, id);
      await tx
        .update(adminUsers)
        .set({
          mfaEnabled: true,
          totpSecretEncrypted: null,
          mfaEnrolledAt: null,
          updatedAt: new Date(),
        })
        .where(eq(adminUsers.id, id));
      await this.signOutEverywhere(tx, id);
      await this.audit(tx, actor, 'admin_user.reset_mfa', id, null);
    });
    return { id };
  }

  async signOut(id: string, actor: Actor): Promise<{ id: string }> {
    this.refuseSelf(id, actor);
    await db.transaction(async (tx) => {
      await this.lockAdmin(tx, id);
      await this.signOutEverywhere(tx, id);
      await this.audit(tx, actor, 'admin_user.sign_out', id, null);
    });
    return { id };
  }

  /** New set-password link (lost invite or forgotten password). Active accounts only. */
  async resendSetPasswordLink(id: string, actor: Actor): Promise<{ emailSent: boolean }> {
    this.refuseSelf(id, actor);
    const [target] = await db.select().from(adminUsers).where(eq(adminUsers.id, id)).limit(1);
    if (!target) throw new NotFoundException('Admin not found.');
    if (!target.isActive) {
      throw new BadRequestException('Turn this account on before sending a password link.');
    }
    await db
      .insert(auditLogs)
      .values(this.auditRow(actor, 'admin_user.send_password_link', id, null));
    return { emailSent: await this.sendSetPasswordLink(id, target.email, target.fullName) };
  }

  private refuseSelf(id: string, actor: Actor): void {
    if (id === actor.id) {
      throw new BadRequestException('Use the Account page to change your own account.');
    }
  }

  private async lockAdmin(tx: Tx, id: string) {
    const [target] = await tx.select().from(adminUsers).where(eq(adminUsers.id, id)).for('update');
    if (!target) throw new NotFoundException('Admin not found.');
    return target;
  }

  /** Locks every other active owner so two owners cannot demote each other at once. */
  private async assertAnotherActiveOwner(tx: Tx, id: string): Promise<void> {
    const others = await tx
      .select({ id: adminUsers.id })
      .from(adminUsers)
      .where(
        and(eq(adminUsers.role, 'owner'), eq(adminUsers.isActive, true), ne(adminUsers.id, id)),
      )
      .for('update');
    if (others.length === 0) {
      throw new ConflictException('The store must keep at least one active owner.');
    }
  }

  private async signOutEverywhere(tx: Tx, id: string): Promise<void> {
    const now = new Date();
    await tx
      .update(authSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(authSessions.userId, id),
          eq(authSessions.appScope, 'admin'),
          isNull(authSessions.revokedAt),
        ),
      );
    await tx
      .update(adminTrustedDevices)
      .set({ revokedAt: now })
      .where(and(eq(adminTrustedDevices.adminId, id), isNull(adminTrustedDevices.revokedAt)));
  }

  private auditRow(actor: Actor, action: string, entityId: string, diff: unknown) {
    return {
      adminId: actor.id,
      action,
      entity: 'admin_user',
      entityId,
      diffJson: diff,
      ipAddress: actor.ipAddress,
    };
  }

  private async audit(tx: Tx, actor: Actor, action: string, id: string, diff: unknown) {
    await tx.insert(auditLogs).values(this.auditRow(actor, action, id, diff));
  }

  private async sendSetPasswordLink(id: string, email: string, fullName: string): Promise<boolean> {
    const token = await this.security.issueToken({
      userId: id,
      appScope: 'admin',
      purpose: 'password_reset',
      ttlMs: ADMIN_INVITE_TTL_HOURS * 60 * 60 * 1000,
    });
    const base = (process.env.ADMIN_URL || 'http://localhost:3001').replace(/\/+$/, '');
    try {
      const result = await this.mailer.sendAdminInvite({
        to: email,
        fullName,
        setPasswordUrl: `${base}/reset-password?token=${encodeURIComponent(token.rawToken)}`,
        expiresInHours: ADMIN_INVITE_TTL_HOURS,
      });
      return result.delivered;
    } catch (error) {
      // The account exists either way; the owner can resend the link from the page.
      this.logger.error(`Admin invite email failed for ${id}: ${String(error)}`);
      return false;
    }
  }
}
