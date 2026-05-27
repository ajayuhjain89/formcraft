import {
  pgTable,
  uuid,
  text,
  varchar,
  timestamp,
  boolean,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./user";
import { formVisibilityEnum } from "./enums";

export interface FormSettings {
  multiPage?: boolean;
  showProgressBar?: boolean;
  closeMessage?: string;
  redirectUrl?: string;
  maxResponses?: number;
  collectEmail?: boolean;
  submitLabel?: string;
}

export const formsTable = pgTable(
  "forms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description"),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    visibility: formVisibilityEnum("visibility").notNull().default("UNPUBLISHED"),
    theme: text("theme").notNull().default("default"),
    settings: jsonb("settings").$type<FormSettings>().notNull().default({}),
    // Nullable: only set for password-protected forms.
    passwordHash: text("password_hash"),
    isTemplate: boolean("is_template").notNull().default(false),
    templateCategory: text("template_category"),
    archivedAt: timestamp("archived_at"),
    publishedAt: timestamp("published_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("forms_user_id_idx").on(t.userId),
    index("forms_visibility_idx").on(t.visibility),
    // Dashboard list + dashboard analytics query exactly this combination,
    // ordered by `updatedAt desc`. The compound index makes that query an
    // index scan instead of a per-row filter at scale.
    index("forms_dashboard_idx").on(t.userId, t.isTemplate, t.archivedAt, t.updatedAt),
  ],
);

export type SelectForm = typeof formsTable.$inferSelect;
export type InsertForm = typeof formsTable.$inferInsert;
