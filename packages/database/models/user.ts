import { pgTable, uuid, varchar, timestamp, boolean, text } from "drizzle-orm/pg-core";
import { userRoleEnum } from "./enums";

export const usersTable = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),

  fullName: varchar("full_name", { length: 80 }).notNull(),

  email: varchar("email", { length: 255 }).notNull().unique(),
  emailVerified: boolean("email_verified").default(false),

  // Nullable: OAuth-only users have no local password.
  passwordHash: text("password_hash"),
  role: userRoleEnum("role").notNull().default("USER"),

  profileImageUrl: text("profile_image_url"),

  // When set, the account is disabled — login is refused and all existing
  // sessions are revoked at the moment of disable. Used by admins to block
  // spammers; the row stays around (we don't delete) so the audit log can
  // still reference it.
  disabledAt: timestamp("disabled_at"),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").$onUpdate(() => new Date()),
});

export type SelectUser = typeof usersTable.$inferSelect;
export type InsertUser = typeof usersTable.$inferInsert;
