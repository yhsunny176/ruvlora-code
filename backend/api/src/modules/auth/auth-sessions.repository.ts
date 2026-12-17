import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../../database';
import { authSessions, type AuthAppScope, type AuthSession } from '../../database/schema';

/** Refresh-session store shared by admin and storefront auth; every lookup is keyed by app scope. */

export interface NewAuthSession {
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
}

export type RotatedAuthSession = Omit<NewAuthSession, 'parentSessionId' | 'parentTokenHash'> & {
  parentTokenHash: string;
};

const sessionRow = (input: NewAuthSession) => ({
  userId: input.userId,
  appScope: input.appScope,
  familyId: input.familyId,
  parentSessionId: input.parentSessionId ?? null,
  tokenHash: input.tokenHash,
  parentTokenHash: input.parentTokenHash ?? null,
  rememberMe: input.rememberMe,
  mfaVerified: input.mfaVerified,
  ipAddress: input.ipAddress ?? null,
  userAgent: input.userAgent ?? null,
  expiresAt: input.expiresAt,
});

export async function createSession(input: NewAuthSession): Promise<AuthSession> {
  const rows = await db.insert(authSessions).values(sessionRow(input)).returning();
  if (!rows[0]) {
    throw new Error(`Failed to insert ${input.appScope} auth session`);
  }
  return rows[0];
}

export async function findSessionByTokenHash(
  tokenHash: string,
  appScope: AuthAppScope,
): Promise<AuthSession | null> {
  const rows = await db
    .select()
    .from(authSessions)
    .where(and(eq(authSessions.tokenHash, tokenHash), eq(authSessions.appScope, appScope)))
    .limit(1);
  return rows[0] ?? null;
}

export async function findSessionById(
  id: string,
  appScope: AuthAppScope,
): Promise<AuthSession | null> {
  const rows = await db
    .select()
    .from(authSessions)
    .where(and(eq(authSessions.id, id), eq(authSessions.appScope, appScope)))
    .limit(1);
  return rows[0] ?? null;
}

/** Marks the live session rotated and inserts its child in one transaction; null if it was not live. */
export async function rotateSessionAtomic(params: {
  currentSessionId: string;
  now: Date;
  nextSession: RotatedAuthSession;
}): Promise<AuthSession | null> {
  return db.transaction(async (tx) => {
    const marked = await tx
      .update(authSessions)
      .set({ rotatedAt: params.now })
      .where(
        and(
          eq(authSessions.id, params.currentSessionId),
          eq(authSessions.appScope, params.nextSession.appScope),
          isNull(authSessions.rotatedAt),
          isNull(authSessions.revokedAt),
          gt(authSessions.expiresAt, params.now),
        ),
      )
      .returning();

    if (!marked[0]) {
      return null;
    }

    const inserted = await tx
      .insert(authSessions)
      .values(sessionRow({ ...params.nextSession, parentSessionId: marked[0].id }))
      .returning();
    return inserted[0] ?? null;
  });
}

export async function revokeSessionByTokenHash(
  tokenHash: string,
  appScope: AuthAppScope,
  now: Date,
): Promise<AuthSession | null> {
  const rows = await db
    .update(authSessions)
    .set({ revokedAt: now })
    .where(
      and(
        eq(authSessions.tokenHash, tokenHash),
        eq(authSessions.appScope, appScope),
        isNull(authSessions.revokedAt),
      ),
    )
    .returning();
  return rows[0] ?? null;
}

export async function revokeSessionFamily(familyId: string, now: Date): Promise<number> {
  const rows = await db
    .update(authSessions)
    .set({ revokedAt: now })
    .where(and(eq(authSessions.familyId, familyId), isNull(authSessions.revokedAt)))
    .returning({ id: authSessions.id });
  return rows.length;
}

export async function revokeAllUserSessions(
  userId: string,
  appScope: AuthAppScope,
  now: Date,
): Promise<number> {
  const rows = await db
    .update(authSessions)
    .set({ revokedAt: now })
    .where(
      and(
        eq(authSessions.userId, userId),
        eq(authSessions.appScope, appScope),
        isNull(authSessions.revokedAt),
      ),
    )
    .returning({ id: authSessions.id });
  return rows.length;
}
