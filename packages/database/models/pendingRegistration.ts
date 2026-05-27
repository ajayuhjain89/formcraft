import { pgTable, uuid, text, timestamp, integer, index } from "drizzle-orm/pg-core";

/**
 * Pending sign-up state. A row is created when a user submits the sign-up
 * form; it holds the full_name + password_hash + email + OTP code hash they
 * still have to confirm. On `verifyPendingRegistration`, the row is consumed
 * and the matching `users` record is created.
 *
 * Kept separate from `otp_codes` (which served the now-deprecated passwordless
 * sign-in path) so the verify-then-create flow doesn't mix with other OTP
 * usage. The plaintext code never lives in the DB; only the SHA-256 digest
 * does, so a leaked dump can't sign anyone up. `attempts` is bounded so a
 * script can't walk the (small) 6-digit space.
 */
export const pendingRegistrationsTable = pgTable(
  "pending_registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    fullName: text("full_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    attempts: integer("attempts").notNull().default(0),
  },
  (t) => [index("pending_registrations_expires_idx").on(t.expiresAt)],
);

export type SelectPendingRegistration = typeof pendingRegistrationsTable.$inferSelect;
export type InsertPendingRegistration = typeof pendingRegistrationsTable.$inferInsert;
