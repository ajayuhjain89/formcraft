import { db, eq, and, ne } from "@repo/database";
import { sessionsTable, usersTable } from "@repo/database/schema";
import { generateToken, sha256 } from "../lib/crypto";

export const SESSION_COOKIE_NAME = "fc_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export type UserRole = "USER" | "ADMIN";

export interface SessionUser {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  role: UserRole;
  profileImageUrl: string | null;
}

export interface CreatedSession {
  id: string;
  token: string;
  expiresAt: Date;
}

export interface ValidatedSession {
  user: SessionUser;
  sessionId: string;
  expiresAt: Date;
}

class SessionService {
  async create(
    userId: string,
    meta?: { userAgent?: string | null; ipHash?: string | null },
  ): Promise<CreatedSession> {
    const token = generateToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const rows = await db
      .insert(sessionsTable)
      .values({
        userId,
        tokenHash: sha256(token),
        expiresAt,
        userAgent: meta?.userAgent ?? null,
        ipHash: meta?.ipHash ?? null,
      })
      .returning({ id: sessionsTable.id });
    const row = rows[0];
    if (!row) throw new Error("Failed to create session");
    return { id: row.id, token, expiresAt };
  }

  async validate(token: string): Promise<ValidatedSession | null> {
    const tokenHash = sha256(token);
    const rows = await db
      .select({
        sessionId: sessionsTable.id,
        expiresAt: sessionsTable.expiresAt,
        userId: usersTable.id,
        email: usersTable.email,
        emailVerified: usersTable.emailVerified,
        fullName: usersTable.fullName,
        role: usersTable.role,
        profileImageUrl: usersTable.profileImageUrl,
        disabledAt: usersTable.disabledAt,
      })
      .from(sessionsTable)
      .innerJoin(usersTable, eq(sessionsTable.userId, usersTable.id))
      .where(eq(sessionsTable.tokenHash, tokenHash))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    if (row.expiresAt.getTime() < Date.now()) {
      await this.revokeByHash(tokenHash);
      return null;
    }
    // Defense in depth — disableUser revokes sessions atomically, but a
    // future code path or manual SQL could leave a row pointing at a
    // disabled account. We refuse here too so no path lets a disabled
    // user appear authenticated to the rest of the system.
    if (row.disabledAt) {
      await this.revokeByHash(tokenHash);
      return null;
    }

    await db
      .update(sessionsTable)
      .set({ lastUsedAt: new Date() })
      .where(eq(sessionsTable.id, row.sessionId));

    return {
      sessionId: row.sessionId,
      expiresAt: row.expiresAt,
      user: {
        id: row.userId,
        email: row.email,
        emailVerified: !!row.emailVerified,
        fullName: row.fullName,
        role: row.role,
        profileImageUrl: row.profileImageUrl ?? null,
      },
    };
  }

  async revoke(token: string): Promise<void> {
    await this.revokeByHash(sha256(token));
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await db.delete(sessionsTable).where(eq(sessionsTable.userId, userId));
  }

  /**
   * List every active session for `userId`, sorted by recency. Used by the
   * Settings UI to render a device list with a per-session "Sign out" action.
   * Marks one entry as `current` when the caller passes the cookie token so
   * the UI can disable the "log this device out" action that would log the
   * user out of the very page they're using.
   */
  async listForUser(
    userId: string,
    currentToken: string | null,
  ): Promise<
    Array<{
      id: string;
      userAgent: string | null;
      ipHash: string | null;
      createdAt: Date;
      lastUsedAt: Date;
      expiresAt: Date;
      current: boolean;
    }>
  > {
    const rows = await db
      .select({
        id: sessionsTable.id,
        userAgent: sessionsTable.userAgent,
        ipHash: sessionsTable.ipHash,
        createdAt: sessionsTable.createdAt,
        lastUsedAt: sessionsTable.lastUsedAt,
        expiresAt: sessionsTable.expiresAt,
        tokenHash: sessionsTable.tokenHash,
      })
      .from(sessionsTable)
      .where(eq(sessionsTable.userId, userId));
    const currentHash = currentToken ? sha256(currentToken) : null;
    return rows
      .map(({ tokenHash, ...rest }) => ({ ...rest, current: tokenHash === currentHash }))
      .sort((a, b) => b.lastUsedAt.getTime() - a.lastUsedAt.getTime());
  }

  /**
   * Revoke a single session by id. Scoped to the caller's user id so a user
   * can never reach another user's session — the WHERE clause is the only
   * authorization gate.
   */
  async revokeById(userId: string, sessionId: string): Promise<{ revoked: boolean }> {
    const result = await db
      .delete(sessionsTable)
      .where(and(eq(sessionsTable.userId, userId), eq(sessionsTable.id, sessionId)))
      .returning({ id: sessionsTable.id });
    return { revoked: result.length > 0 };
  }

  /**
   * Sign out every other device — keep `keepToken` alive so the UI can stay
   * authenticated through the operation. Returns the count of sessions that
   * were terminated.
   */
  async revokeAllForUserExcept(userId: string, keepToken: string): Promise<{ revoked: number }> {
    const keepHash = sha256(keepToken);
    const result = await db
      .delete(sessionsTable)
      .where(
        and(
          eq(sessionsTable.userId, userId),
          ne(sessionsTable.tokenHash, keepHash),
        ),
      )
      .returning({ id: sessionsTable.id });
    return { revoked: result.length };
  }

  private async revokeByHash(tokenHash: string): Promise<void> {
    await db.delete(sessionsTable).where(eq(sessionsTable.tokenHash, tokenHash));
  }
}

export default SessionService;
