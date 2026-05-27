import { pgTable, uuid, text, timestamp, unique } from "drizzle-orm/pg-core";
import { usersTable } from "./user";
import { oauthProviderEnum } from "./enums";

export const oauthAccountsTable = pgTable(
  "oauth_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    provider: oauthProviderEnum("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [unique("oauth_provider_account_unique").on(t.provider, t.providerAccountId)],
);

export type SelectOAuthAccount = typeof oauthAccountsTable.$inferSelect;
export type InsertOAuthAccount = typeof oauthAccountsTable.$inferInsert;
