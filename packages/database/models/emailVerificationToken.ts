import { pgTable, uuid, text, timestamp, index } from "drizzle-orm/pg-core";
import { usersTable } from "./user";

/**
 * Single-use email-verification tokens. Tokens are random opaque strings;
 * only the SHA-256 hash is stored so that even a DB dump can't be used to
 * verify someone else's email. Tokens self-expire (default 24h) and are
 * deleted once used.
 *
 * The `email` column records which address this token is meant to verify —
 * future "change email" flows can issue a token tied to the new address
 * without touching `users.email` until the new value is confirmed.
 */
export const emailVerificationTokensTable = pgTable(
  "email_verification_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    email: text("email").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    usedAt: timestamp("used_at"),
  },
  (t) => [index("email_verification_user_id_idx").on(t.userId)],
);

export type SelectEmailVerificationToken = typeof emailVerificationTokensTable.$inferSelect;
export type InsertEmailVerificationToken = typeof emailVerificationTokensTable.$inferInsert;
