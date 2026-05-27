import { pgTable, uuid, text, timestamp, integer, index } from "drizzle-orm/pg-core";

/**
 * Passwordless sign-in codes. Lookup keyed by `email` (normalized NFKC +
 * lowercase upstream) rather than `userId` because a code request may be
 * the user's first interaction — no `users` row exists yet, and OTP for
 * existing users still resolves by email. The plaintext code never lives
 * in the DB; only the SHA-256 digest does, so a leaked dump can't sign
 * anyone in. `attempts` counts failed verifies so we can lock the row
 * after a handful of wrong tries, defeating brute force over the
 * (admittedly small) 6-digit space.
 */
export const otpCodesTable = pgTable(
  "otp_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    consumedAt: timestamp("consumed_at"),
    attempts: integer("attempts").notNull().default(0),
  },
  (t) => [index("otp_codes_email_idx").on(t.email, t.expiresAt)],
);

export type SelectOtpCode = typeof otpCodesTable.$inferSelect;
export type InsertOtpCode = typeof otpCodesTable.$inferInsert;
