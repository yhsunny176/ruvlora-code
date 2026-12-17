import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '../../database';
import { addCustomerPhone, findCustomerIdByPhone } from '../customers/customer-contacts';
import {
  customerProfiles,
  customers,
  type AuthAppScope,
  type AuthSession,
  type CustomerProfile,
} from '../../database/schema';
import * as sessions from './auth-sessions.repository';

export const CUSTOMER_AUTH_REPO_PORT = Symbol('CUSTOMER_AUTH_REPO_PORT');

export interface CustomerAuthRepositoryPort {
  findProfileByEmail(email: string): Promise<CustomerProfile | null>;
  findProfileByPhone(phone: string): Promise<CustomerProfile | null>;
  findProfileById(id: string): Promise<CustomerProfile | null>;
  createCustomerProfile(input: {
    email: string;
    phone: string | null;
    passwordHash: string;
    fullName: string;
  }): Promise<CustomerProfile>;
  markEmailVerified(userId: string, now: Date): Promise<CustomerProfile | null>;
  createSession(input: {
    userId: string;
    appScope: AuthAppScope;
    familyId: string;
    parentSessionId?: string | null | undefined;
    tokenHash: string;
    parentTokenHash?: string | null | undefined;
    rememberMe: boolean;
    mfaVerified: boolean;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
    expiresAt: Date;
  }): Promise<AuthSession>;
  findSessionByTokenHash(tokenHash: string, appScope: AuthAppScope): Promise<AuthSession | null>;
  findSessionById(id: string, appScope: AuthAppScope): Promise<AuthSession | null>;
  rotateSessionAtomic(params: {
    currentSessionId: string;
    now: Date;
    nextSession: {
      userId: string;
      appScope: AuthAppScope;
      familyId: string;
      tokenHash: string;
      parentTokenHash: string;
      rememberMe: boolean;
      mfaVerified: boolean;
      ipAddress?: string | null | undefined;
      userAgent?: string | null | undefined;
      expiresAt: Date;
    };
  }): Promise<AuthSession | null>;
  revokeSessionByTokenHash(
    tokenHash: string,
    appScope: AuthAppScope,
    now: Date,
  ): Promise<AuthSession | null>;
  revokeSessionFamily(familyId: string, now: Date): Promise<number>;
  revokeAllUserSessions(userId: string, appScope: AuthAppScope, now: Date): Promise<number>;
  /**
   * Updates the customer's display name and (optionally) phone number, mirroring the change onto a
   * linked COD `customers` record when present. Returns `null` when the profile no longer exists.
   */
  updateProfileDetails(params: {
    userId: string;
    fullName: string;
    phone: string | null;
    phoneChanged: boolean;
    now: Date;
  }): Promise<CustomerProfile | null>;
}

export class DrizzleCustomerAuthRepository implements CustomerAuthRepositoryPort {
  async findProfileByEmail(email: string): Promise<CustomerProfile | null> {
    const rows = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.email, email))
      .limit(1);
    return rows[0] ?? null;
  }

  async findProfileByPhone(phone: string): Promise<CustomerProfile | null> {
    const rows = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.phone, phone))
      .limit(1);
    return rows[0] ?? null;
  }

  async findProfileById(id: string): Promise<CustomerProfile | null> {
    const rows = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async createCustomerProfile(input: {
    email: string;
    phone: string | null;
    passwordHash: string;
    fullName: string;
  }): Promise<CustomerProfile> {
    return db.transaction(async (tx) => {
      const authUserId = randomUUID();
      let linkedCustomerId: string | null = null;

      if (input.phone) {
        // Any of a customer's numbers links the account (01… or +880…).
        const ownerId = await findCustomerIdByPhone(tx, input.phone);
        const existingCustomer = ownerId
          ? await tx.select().from(customers).where(eq(customers.id, ownerId)).limit(1)
          : [];

        if (existingCustomer[0]) {
          linkedCustomerId = existingCustomer[0].id;
          if (!existingCustomer[0].authUserId) {
            await tx
              .update(customers)
              .set({ authUserId, email: existingCustomer[0].email ?? input.email })
              .where(eq(customers.id, existingCustomer[0].id));
          }
        }
      }

      const inserted = await tx
        .insert(customerProfiles)
        .values({
          authUserId,
          customerId: linkedCustomerId,
          email: input.email,
          phone: input.phone,
          passwordHash: input.passwordHash,
          fullName: input.fullName,
        })
        .returning();

      if (!inserted[0]) {
        throw new Error('Failed to insert customer profile');
      }
      return inserted[0];
    });
  }

  async markEmailVerified(userId: string, now: Date): Promise<CustomerProfile | null> {
    const existing = await this.findProfileById(userId);
    if (!existing) {
      return null;
    }
    if (existing.emailVerifiedAt) {
      return existing;
    }

    const updated = await db
      .update(customerProfiles)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(eq(customerProfiles.id, userId))
      .returning();

    return updated[0] ?? null;
  }

  readonly createSession = sessions.createSession;
  readonly findSessionByTokenHash = sessions.findSessionByTokenHash;
  readonly findSessionById = sessions.findSessionById;
  readonly rotateSessionAtomic = sessions.rotateSessionAtomic;
  readonly revokeSessionByTokenHash = sessions.revokeSessionByTokenHash;
  readonly revokeSessionFamily = sessions.revokeSessionFamily;
  readonly revokeAllUserSessions = sessions.revokeAllUserSessions;

  async updateProfileDetails(params: {
    userId: string;
    fullName: string;
    phone: string | null;
    phoneChanged: boolean;
    now: Date;
  }): Promise<CustomerProfile | null> {
    return db.transaction(async (tx) => {
      const profileChanges: Partial<typeof customerProfiles.$inferInsert> = {
        fullName: params.fullName,
        updatedAt: params.now,
      };
      if (params.phoneChanged) {
        profileChanges.phone = params.phone;
        // A new number must be re-verified once SMS OTP (Phase 6) ships
        profileChanges.phoneVerifiedAt = null;
      }

      const updated = await tx
        .update(customerProfiles)
        .set(profileChanges)
        .where(eq(customerProfiles.id, params.userId))
        .returning();

      const profile = updated[0];
      if (!profile) {
        return null;
      }

      if (profile.customerId) {
        const customerChanges: Partial<typeof customers.$inferInsert> = {
          fullName: params.fullName,
          updatedAt: params.now,
        };

        // A new account number becomes the customer's primary number, unless another customer
        // owns it (then the admin can merge them). Old numbers stay on the customer.
        if (params.phoneChanged && params.phone) {
          const ownerId = await findCustomerIdByPhone(tx, params.phone);
          if (!ownerId || ownerId === profile.customerId) {
            await addCustomerPhone(tx, profile.customerId, {
              phone: params.phone,
              isPrimary: true,
            });
          }
        }

        await tx.update(customers).set(customerChanges).where(eq(customers.id, profile.customerId));
      }

      return profile;
    });
  }
}
