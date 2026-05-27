import { pgTable, uuid, text, timestamp, index } from "drizzle-orm/pg-core";
import { usersTable } from "./user";

/**
 * Single-use password-reset tokens. Same shape and rationale as the email
 * verification table: random opaque token, only the SHA-256 hash stored,
 * self-expiring, marked `usedAt` once consumed (so a stolen-then-replayed
 * link fails). Reset rate-limiting lives in the route layer, not here.
 */
export const passwordResetTokensTable = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    usedAt: timestamp("used_at"),
  },
  (t) => [index("password_reset_user_id_idx").on(t.userId)],
);

export type SelectPasswordResetToken = typeof passwordResetTokensTable.$inferSelect;
export type InsertPasswordResetToken = typeof passwordResetTokensTable.$inferInsert;
