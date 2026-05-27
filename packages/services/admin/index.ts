import { db, eq, count, desc, inArray } from "@repo/database";
import {
  usersTable,
  formsTable,
  responsesTable,
  formEventsTable,
  sessionsTable,
  emailVerificationTokensTable,
  passwordResetTokensTable,
  otpCodesTable,
} from "@repo/database/schema";
import { ForbiddenError, NotFoundError } from "../lib/errors";

class AdminService {
  async stats() {
    const [users, forms, responses, views] = await Promise.all([
      db.select({ c: count() }).from(usersTable),
      db.select({ c: count() }).from(formsTable),
      db.select({ c: count() }).from(responsesTable),
      db.select({ c: count() }).from(formEventsTable).where(eq(formEventsTable.type, "VIEW")),
    ]);
    return {
      totalUsers: Number(users[0]?.c ?? 0),
      totalForms: Number(forms[0]?.c ?? 0),
      totalResponses: Number(responses[0]?.c ?? 0),
      totalViews: Number(views[0]?.c ?? 0),
    };
  }

  async listUsers(page: number, pageSize: number) {
    const totalRow = await db.select({ c: count() }).from(usersTable);
    const total = Number(totalRow[0]?.c ?? 0);
    const rows = await db
      .select({
        id: usersTable.id,
        fullName: usersTable.fullName,
        email: usersTable.email,
        role: usersTable.role,
        createdAt: usersTable.createdAt,
        disabledAt: usersTable.disabledAt,
      })
      .from(usersTable)
      .orderBy(desc(usersTable.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const formCounts = new Map<string, number>();
    const ids = rows.map((r) => r.id);
    if (ids.length) {
      const counts = await db
        .select({ userId: formsTable.userId, c: count() })
        .from(formsTable)
        .where(inArray(formsTable.userId, ids))
        .groupBy(formsTable.userId);
      for (const c of counts) formCounts.set(c.userId, Number(c.c));
    }

    return {
      items: rows.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        email: r.email,
        role: r.role,
        formCount: formCounts.get(r.id) ?? 0,
        createdAt: (r.createdAt ?? new Date()).toISOString(),
        disabledAt: r.disabledAt ? r.disabledAt.toISOString() : null,
      })),
      total,
      page,
      pageSize,
    };
  }

  /**
   * Disable an account. Sets `disabledAt` and revokes every active session
   * so the user is kicked out immediately. Cannot disable yourself (lock-
   * out defense) or another admin (escalation guard) — admins demote each
   * other through role changes first if needed.
   */
  async disableUser(
    actingUserId: string,
    targetUserId: string,
  ): Promise<{ id: string; disabledAt: string }> {
    if (actingUserId === targetUserId) {
      throw new ForbiddenError("You can't disable your own account.");
    }
    const target = (
      await db.select().from(usersTable).where(eq(usersTable.id, targetUserId)).limit(1)
    )[0];
    if (!target) throw new NotFoundError("User not found.");
    if (target.role === "ADMIN") {
      throw new ForbiddenError("Demote the user from admin before disabling.");
    }

    const now = new Date();
    const updated = (
      await db
        .update(usersTable)
        .set({ disabledAt: now })
        .where(eq(usersTable.id, targetUserId))
        .returning({ id: usersTable.id, disabledAt: usersTable.disabledAt })
    )[0];
    if (!updated) throw new NotFoundError("User not found.");

    // Clean cutoff — every credential the disabled user could still hold is
    // invalidated here, so a later re-enable doesn't accidentally activate
    // a stale token that was minted before the disable.
    //
    //   - active sessions: hard kick (login already refuses, this is belt+braces)
    //   - email-verification tokens: pending verify-email links die
    //   - password-reset tokens: any in-flight reset is invalidated
    //   - OTP codes: the 10-minute window we'd otherwise have to wait out
    //
    // OTP codes are keyed by email rather than user id, so we look up the
    // user's email once. The other tables key by user id directly.
    await Promise.all([
      db.delete(sessionsTable).where(eq(sessionsTable.userId, targetUserId)),
      db
        .delete(emailVerificationTokensTable)
        .where(eq(emailVerificationTokensTable.userId, targetUserId)),
      db
        .delete(passwordResetTokensTable)
        .where(eq(passwordResetTokensTable.userId, targetUserId)),
      db.delete(otpCodesTable).where(eq(otpCodesTable.email, target.email)),
    ]);

    return {
      id: updated.id,
      disabledAt: (updated.disabledAt ?? now).toISOString(),
    };
  }

  /** Re-enable a disabled account. No-op if it was already enabled. */
  async enableUser(actingUserId: string, targetUserId: string): Promise<{ id: string }> {
    if (actingUserId === targetUserId) {
      // Symmetric guard with disable, even though enabling yourself is
      // harmless — keeps the routes mirror-image and avoids surprises.
      throw new ForbiddenError("You can't toggle your own account.");
    }
    const updated = (
      await db
        .update(usersTable)
        .set({ disabledAt: null })
        .where(eq(usersTable.id, targetUserId))
        .returning({ id: usersTable.id })
    )[0];
    if (!updated) throw new NotFoundError("User not found.");
    return { id: updated.id };
  }

  async listAllForms(page: number, pageSize: number) {
    const totalRow = await db.select({ c: count() }).from(formsTable);
    const total = Number(totalRow[0]?.c ?? 0);
    const rows = await db
      .select({
        id: formsTable.id,
        title: formsTable.title,
        slug: formsTable.slug,
        visibility: formsTable.visibility,
        createdAt: formsTable.createdAt,
        ownerEmail: usersTable.email,
      })
      .from(formsTable)
      .innerJoin(usersTable, eq(formsTable.userId, usersTable.id))
      .orderBy(desc(formsTable.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const respCounts = new Map<string, number>();
    const ids = rows.map((r) => r.id);
    if (ids.length) {
      const counts = await db
        .select({ formId: responsesTable.formId, c: count() })
        .from(responsesTable)
        .where(inArray(responsesTable.formId, ids))
        .groupBy(responsesTable.formId);
      for (const c of counts) respCounts.set(c.formId, Number(c.c));
    }

    return {
      items: rows.map((r) => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        visibility: r.visibility,
        ownerEmail: r.ownerEmail,
        responseCount: respCounts.get(r.id) ?? 0,
        createdAt: r.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
    };
  }
}

export default AdminService;
