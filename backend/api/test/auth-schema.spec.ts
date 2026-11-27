import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getTableConfig } from 'drizzle-orm/pg-core';
import * as schema from '../src/database/schema';

describe('Auth Drizzle Schema (Task A4a)', () => {
  it('exports all auth tables including admin_users from database/schema', () => {
    expect(schema.customerProfiles).toBeDefined();
    expect(schema.adminUsers).toBeDefined();
    expect(schema.authSessions).toBeDefined();
    expect(schema.authTokens).toBeDefined();
    expect(schema.authAttempts).toBeDefined();
    expect(schema.authAuditLogs).toBeDefined();
  });

  it('defines customer_profiles with unique identifiers, timestamptz columns, and customers FK', () => {
    const config = getTableConfig(schema.customerProfiles);

    expect(config.name).toBe('customer_profiles');

    const colByName = Object.fromEntries(config.columns.map((col) => [col.name, col]));
    expect(colByName['id']?.primary).toBe(true);
    expect(colByName['auth_user_id']?.notNull).toBe(true);
    expect(colByName['auth_user_id']?.isUnique).toBe(true);
    expect(colByName['email']?.notNull).toBe(true);
    expect(colByName['email']?.isUnique).toBe(true);
    expect(colByName['phone']?.notNull).toBe(false);
    expect(colByName['phone']?.isUnique).toBe(true);
    expect(colByName['full_name']?.notNull).toBe(true);
    expect(colByName['is_locked']?.notNull).toBe(true);

    for (const tsCol of [
      'email_verified_at',
      'phone_verified_at',
      'locked_until',
      'created_at',
      'updated_at',
    ]) {
      expect(colByName[tsCol]?.getSQLType()).toContain('with time zone');
    }

    expect(config.foreignKeys.length).toBeGreaterThanOrEqual(1);
    const fkRefs = config.foreignKeys.map((fk) => fk.reference());
    expect(fkRefs.some((ref) => getTableConfig(ref.foreignTable).name === 'customers')).toBe(true);
  });

  it('defines auth_sessions with unique token_hash, family_id index, self-FK, and timestamptz columns', () => {
    const config = getTableConfig(schema.authSessions);

    expect(config.name).toBe('auth_sessions');

    const colByName = Object.fromEntries(config.columns.map((col) => [col.name, col]));
    expect(colByName['user_id']?.notNull).toBe(true);
    expect(colByName['app_scope']?.notNull).toBe(true);
    expect(colByName['family_id']?.notNull).toBe(true);
    expect(colByName['token_hash']?.notNull).toBe(true);
    expect(colByName['token_hash']?.isUnique).toBe(true);
    expect(colByName['remember_me']?.notNull).toBe(true);
    expect(colByName['expires_at']?.notNull).toBe(true);

    for (const tsCol of ['expires_at', 'rotated_at', 'revoked_at', 'created_at']) {
      expect(colByName[tsCol]?.getSQLType()).toContain('with time zone');
    }

    const indexNames = config.indexes.map((idx) => idx.config.name);
    expect(indexNames).toContain('idx_auth_sessions_token_hash');
    expect(indexNames).toContain('idx_auth_sessions_family_id');

    const fkRefs = config.foreignKeys.map((fk) => fk.reference());
    expect(fkRefs.some((ref) => getTableConfig(ref.foreignTable).name === 'auth_sessions')).toBe(
      true,
    );
  });

  it('defines auth_tokens with unique SHA-256 token_hash, purpose/scope columns, and timestamptz columns', () => {
    const config = getTableConfig(schema.authTokens);

    expect(config.name).toBe('auth_tokens');

    const colByName = Object.fromEntries(config.columns.map((col) => [col.name, col]));
    expect(colByName['user_id']?.notNull).toBe(true);
    expect(colByName['app_scope']?.notNull).toBe(true);
    expect(colByName['purpose']?.notNull).toBe(true);
    expect(colByName['token_hash']?.notNull).toBe(true);
    expect(colByName['token_hash']?.isUnique).toBe(true);
    expect(colByName['single_use']?.notNull).toBe(true);
    expect(colByName['expires_at']?.notNull).toBe(true);

    for (const tsCol of ['expires_at', 'used_at', 'created_at']) {
      expect(colByName[tsCol]?.getSQLType()).toContain('with time zone');
    }

    const indexNames = config.indexes.map((idx) => idx.config.name);
    expect(indexNames).toContain('idx_auth_tokens_token_hash');
  });

  it('defines auth_attempts with composite (scope, identifier_hash, ip_address) lookup index', () => {
    const config = getTableConfig(schema.authAttempts);

    expect(config.name).toBe('auth_attempts');

    const colByName = Object.fromEntries(config.columns.map((col) => [col.name, col]));
    expect(colByName['scope']?.notNull).toBe(true);
    expect(colByName['ip_address']?.notNull).toBe(true);
    expect(colByName['failed_count']?.notNull).toBe(true);
    expect(colByName['window_started_at']?.notNull).toBe(true);

    for (const tsCol of ['locked_until', 'window_started_at', 'updated_at']) {
      expect(colByName[tsCol]?.getSQLType()).toContain('with time zone');
    }

    const compositeIndex = config.indexes.find(
      (idx) => idx.config.name === 'idx_auth_attempts_scope_identifier_ip',
    );
    expect(compositeIndex).toBeDefined();
    const indexedColumns = compositeIndex?.config.columns.map((col) =>
      'name' in col ? col.name : '',
    );
    expect(indexedColumns).toEqual(['scope', 'identifier_hash', 'ip_address']);
  });

  it('defines auth_audit_logs with session FK, jsonb metadata, and timestamptz created_at', () => {
    const config = getTableConfig(schema.authAuditLogs);

    expect(config.name).toBe('auth_audit_logs');

    const colByName = Object.fromEntries(config.columns.map((col) => [col.name, col]));
    expect(colByName['user_id']?.notNull).toBe(false);
    expect(colByName['app_scope']?.notNull).toBe(true);
    expect(colByName['event_type']?.notNull).toBe(true);
    expect(colByName['metadata_json']?.getSQLType()).toBe('jsonb');
    expect(colByName['created_at']?.getSQLType()).toContain('with time zone');

    const fkRefs = config.foreignKeys.map((fk) => fk.reference());
    expect(fkRefs.some((ref) => getTableConfig(ref.foreignTable).name === 'auth_sessions')).toBe(
      true,
    );
  });

  it('includes all 5 auth tables, FKs, and lookup indexes in the Drizzle SQL migration', () => {
    const migrationPath = join(
      __dirname,
      '../src/database/migrations/0000_tranquil_sabretooth.sql',
    );
    const sql = readFileSync(migrationPath, 'utf-8');

    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS "pg_trgm"');
    expect(sql).toContain('CREATE TABLE "customer_profiles"');
    expect(sql).toContain('CREATE TABLE "auth_sessions"');
    expect(sql).toContain('CREATE TABLE "auth_tokens"');
    expect(sql).toContain('CREATE TABLE "auth_attempts"');
    expect(sql).toContain('CREATE TABLE "auth_audit_logs"');

    expect(sql).toContain('CONSTRAINT "auth_sessions_token_hash_unique" UNIQUE("token_hash")');
    expect(sql).toContain('CONSTRAINT "auth_tokens_token_hash_unique" UNIQUE("token_hash")');
    expect(sql).toContain('CREATE INDEX "idx_auth_sessions_token_hash"');
    expect(sql).toContain('CREATE INDEX "idx_auth_sessions_family_id"');
    expect(sql).toContain('CREATE INDEX "idx_auth_tokens_token_hash"');
    expect(sql).toContain('CREATE INDEX "idx_auth_attempts_scope_identifier_ip"');
    expect(sql).toContain('FOREIGN KEY ("parent_session_id") REFERENCES "public"."auth_sessions"');
    expect(sql).toContain('FOREIGN KEY ("session_id") REFERENCES "public"."auth_sessions"');
    expect(sql).toContain('FOREIGN KEY ("customer_id") REFERENCES "public"."customers"');
  });
});
