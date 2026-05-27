import { db, eq, and, desc, sql } from "@repo/database";
import { auditLogTable, type SelectAuditLog } from "@repo/database/schema";

/**
 * Append-only audit log writer. Callers fire-and-forget where possible —
 * a failed `log` should not propagate up to the caller because the user's
 * action already completed; the audit miss is logged but isn't allowed to
 * fail the request. Read endpoints stream descending by `createdAt`.
 */

export interface AuditEntry {
  /** Actor performing the action (nullable for system / anonymous events). */
  userId: string | null;
  /** Stable action name. Examples: "form.delete", "admin.user.disable". */
  action: string;
  /** Object the action affected. Type is freeform — e.g., "form", "user". */
  targetType?: string | null;
  targetId?: string | null;
  /** Action-specific extras. Keep small (< 1KB) and don't store secrets. */
  payload?: Record<string, unknown>;
  /** Hashed IP at time of action (already-HMAC'd value from context). */
  ipHash?: string | null;
}

class AuditService {
  /**
   * Write a single audit entry. Returns the inserted row id on success.
   * Throws on DB failure; callers that don't want to fail the originating
   * request should wrap in try/catch and `logger.warn` the error.
   */
  async log(entry: AuditEntry): Promise<string> {
    const rows = await db
      .insert(auditLogTable)
      .values({
        userId: entry.userId,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        payload: entry.payload ?? {},
        ipHash: entry.ipHash ?? null,
      })
      .returning({ id: auditLogTable.id });
    const row = rows[0];
    if (!row) throw new Error("Audit insert returned no row");
    return row.id;
  }

  /**
   * List the most recent audit entries. Filterable by actor and/or target;
   * paginated by limit + cursor (cursor is the `createdAt` ISO string).
   */
  async list(opts: {
    userId?: string;
    targetType?: string;
    targetId?: string;
    action?: string;
    limit?: number;
    cursor?: string | null;
  }): Promise<{
    items: Array<SelectAuditLog & { createdAt: Date }>;
    nextCursor: string | null;
  }> {
    const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
    const wheres = [];
    if (opts.userId) wheres.push(eq(auditLogTable.userId, opts.userId));
    if (opts.targetType) wheres.push(eq(auditLogTable.targetType, opts.targetType));
    if (opts.targetId) wheres.push(eq(auditLogTable.targetId, opts.targetId));
    if (opts.action) wheres.push(eq(auditLogTable.action, opts.action));
    if (opts.cursor) {
      const dt = new Date(opts.cursor);
      if (!Number.isNaN(dt.getTime())) {
        wheres.push(sql`${auditLogTable.createdAt} < ${dt}`);
      }
    }

    const rows = await db
      .select()
      .from(auditLogTable)
      .where(wheres.length ? and(...wheres) : undefined)
      .orderBy(desc(auditLogTable.createdAt))
      .limit(limit + 1);

    const items = rows.slice(0, limit);
    const nextCursor =
      rows.length > limit ? (items[items.length - 1]?.createdAt.toISOString() ?? null) : null;
    return { items, nextCursor };
  }
}

export default AuditService;
