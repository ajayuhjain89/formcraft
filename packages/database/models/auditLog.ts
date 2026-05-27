import { pgTable, uuid, text, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { usersTable } from "./user";

/**
 * Append-only record of consequential mutations. Powers compliance review,
 * incident forensics, and admin-action transparency. Designed to grow
 * append-only — never UPDATE or DELETE rows; archive cold partitions if
 * volume becomes a concern.
 *
 * `userId` is the actor (nullable for system / unauthenticated events).
 * `targetType` + `targetId` identify the object affected; freeform string
 * pairs let us log heterogeneous targets (forms, users, sessions, etc.)
 * without a discriminated FK explosion. `payload` carries anything action-
 * specific the reviewer might want (old/new values, reason, IP, etc.).
 */
export const auditLogTable = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => usersTable.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("audit_log_user_id_idx").on(t.userId, t.createdAt),
    index("audit_log_target_idx").on(t.targetType, t.targetId, t.createdAt),
    index("audit_log_action_idx").on(t.action, t.createdAt),
  ],
);

export type SelectAuditLog = typeof auditLogTable.$inferSelect;
export type InsertAuditLog = typeof auditLogTable.$inferInsert;
