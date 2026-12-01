import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  index,
  check,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { customers } from './orders';

export type AuthAppScope = 'web' | 'admin';

export type AdminRole = 'owner' | 'manager' | 'staff';

export type AuthTokenPurpose = 'email_verify' | 'password_reset' | 'mfa_challenge';

export type AuthAttemptScope =
  | 'web_login'
  | 'admin_login'
  | 'admin_mfa'
  | 'forgot_password'
  | 'register'
  | 'resend_verification';

export type AuthAuditEventType =
  | 'register_completed'
  | 'login_success'
  | 'login_failed'
  | 'lockout_triggered'
  | 'mfa_enrolled'
  | 'mfa_verified'
  | 'mfa_failed'
  | 'mfa_disabled'
  | 'trusted_device_used'
  | 'trusted_devices_revoked'
  | 'email_verified'
  | 'verification_resent'
  | 'password_reset_requested'
  | 'password_reset_completed'
  | 'refresh_rotated'
  | 'refresh_reuse_detected'
  | 'logout'
  | 'logout_all'
  | 'profile_updated';

// Customer Profiles (Authenticated Storefront Accounts)
export const customerProfiles = pgTable(
  'customer_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    authUserId: uuid('auth_user_id').notNull().unique(),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    email: varchar('email', { length: 255 }).notNull().unique(),
    phone: varchar('phone', { length: 20 }).unique(), // E.164 +8801XXXXXXXXX (nullable on registration)
    passwordHash: text('password_hash'),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    phoneVerifiedAt: timestamp('phone_verified_at', { withTimezone: true }), // Reserved for Phase 6 SMS OTP
    isLocked: boolean('is_locked').default(false).notNull(),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_customer_profiles_email').on(table.email),
    index('idx_customer_profiles_phone').on(table.phone),
    index('idx_customer_profiles_auth_user_id').on(table.authUserId),
    index('idx_customer_profiles_customer_id').on(table.customerId),
  ],
);

// Admin Users (Owner-Provisioned Operations Desk Accounts; TOTP MFA on by default, each admin may turn it off)
export const adminUsers = pgTable(
  'admin_users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    role: varchar('role', { length: 20 }).$type<AdminRole>().default('staff').notNull(),
    totpSecretEncrypted: text('totp_secret_encrypted'),
    mfaEnrolledAt: timestamp('mfa_enrolled_at', { withTimezone: true }),
    // false = password-only sign-in (the admin turned two-factor off on the Account page).
    mfaEnabled: boolean('mfa_enabled').default(true).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    isLocked: boolean('is_locked').default(false).notNull(),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_admin_users_email').on(table.email),
    index('idx_admin_users_role_active').on(table.role, table.isActive),
    check('chk_admin_users_role', sql`${table.role} in ('owner', 'manager', 'staff')`),
  ],
);

// Admin Trusted Devices ("Remember this device": skip the TOTP step on one browser for 30 days)
export const adminTrustedDevices = pgTable(
  'admin_trusted_devices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminId: uuid('admin_id')
      .notNull()
      .references(() => adminUsers.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_admin_trusted_devices_admin').on(table.adminId)],
);

// Auth Sessions (SHA-256 Rotating Refresh Token Families)
export const authSessions = pgTable(
  'auth_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    appScope: varchar('app_scope', { length: 16 }).$type<AuthAppScope>().notNull(),
    familyId: uuid('family_id').notNull(),
    parentSessionId: uuid('parent_session_id').references((): AnyPgColumn => authSessions.id, {
      onDelete: 'set null',
    }),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    parentTokenHash: varchar('parent_token_hash', { length: 64 }),
    rememberMe: boolean('remember_me').default(false).notNull(),
    mfaVerified: boolean('mfa_verified').default(false).notNull(),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    rotatedAt: timestamp('rotated_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_auth_sessions_token_hash').on(table.tokenHash),
    index('idx_auth_sessions_family_id').on(table.familyId),
    index('idx_auth_sessions_user_scope').on(table.userId, table.appScope),
    index('idx_auth_sessions_expires_at').on(table.expiresAt),
    check('chk_auth_sessions_app_scope', sql`${table.appScope} in ('web', 'admin')`),
  ],
);

// Auth Tokens (SHA-256 Single-Use Email Verification, Password Reset & MFA Challenge Tokens)
export const authTokens = pgTable(
  'auth_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    appScope: varchar('app_scope', { length: 16 }).$type<AuthAppScope>().notNull(),
    purpose: varchar('purpose', { length: 32 }).$type<AuthTokenPurpose>().notNull(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    singleUse: boolean('single_use').default(true).notNull(),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_auth_tokens_token_hash').on(table.tokenHash),
    index('idx_auth_tokens_user_purpose').on(table.userId, table.appScope, table.purpose),
    index('idx_auth_tokens_expires_at').on(table.expiresAt),
    check('chk_auth_tokens_app_scope', sql`${table.appScope} in ('web', 'admin')`),
    check(
      'chk_auth_tokens_purpose',
      sql`${table.purpose} in ('email_verify', 'password_reset', 'mfa_challenge')`,
    ),
  ],
);

// Auth Attempts (Dual-Key IP + Normalized Identifier Brute-Force Tracker & Progressive Lockout)
export const authAttempts = pgTable(
  'auth_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    scope: varchar('scope', { length: 32 }).$type<AuthAttemptScope>().notNull(),
    identifierHash: varchar('identifier_hash', { length: 64 }),
    ipAddress: varchar('ip_address', { length: 45 }).notNull(),
    failedCount: integer('failed_count').default(0).notNull(),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_auth_attempts_scope_identifier_ip').on(
      table.scope,
      table.identifierHash,
      table.ipAddress,
    ),
    index('idx_auth_attempts_scope_ip').on(table.scope, table.ipAddress),
    index('idx_auth_attempts_scope_identifier').on(table.scope, table.identifierHash),
    check('chk_auth_attempts_failed_count_nonneg', sql`${table.failedCount} >= 0`),
  ],
);

// Auth Audit Logs (Immutable Security Event Ledger)
export const authAuditLogs = pgTable(
  'auth_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id'),
    sessionId: uuid('session_id').references(() => authSessions.id, { onDelete: 'set null' }),
    appScope: varchar('app_scope', { length: 16 }).$type<AuthAppScope>().notNull(),
    eventType: varchar('event_type', { length: 64 }).$type<AuthAuditEventType>().notNull(),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_auth_audit_logs_user_created').on(table.userId, table.createdAt),
    index('idx_auth_audit_logs_event_created').on(table.appScope, table.eventType, table.createdAt),
    index('idx_auth_audit_logs_session_id').on(table.sessionId),
    check('chk_auth_audit_logs_app_scope', sql`${table.appScope} in ('web', 'admin')`),
  ],
);

export type CustomerProfile = typeof customerProfiles.$inferSelect;
export type NewCustomerProfile = typeof customerProfiles.$inferInsert;

export type AdminUser = typeof adminUsers.$inferSelect;
export type NewAdminUser = typeof adminUsers.$inferInsert;

export type AdminTrustedDevice = typeof adminTrustedDevices.$inferSelect;

export type AuthSession = typeof authSessions.$inferSelect;
export type NewAuthSession = typeof authSessions.$inferInsert;

export type AuthToken = typeof authTokens.$inferSelect;
export type NewAuthToken = typeof authTokens.$inferInsert;

export type AuthAttempt = typeof authAttempts.$inferSelect;
export type NewAuthAttempt = typeof authAttempts.$inferInsert;

export type AuthAuditLog = typeof authAuditLogs.$inferSelect;
export type NewAuthAuditLog = typeof authAuditLogs.$inferInsert;
