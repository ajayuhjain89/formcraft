import { pgTable, uuid, timestamp, text, index } from "drizzle-orm/pg-core";
import { formsTable } from "./form";
import { formEventTypeEnum } from "./enums";

// Lightweight funnel events (VIEW → START → SUBMIT) powering time-series analytics.
export const formEventsTable = pgTable(
  "form_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    formId: uuid("form_id")
      .notNull()
      .references(() => formsTable.id, { onDelete: "cascade" }),
    type: formEventTypeEnum("type").notNull(),
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("form_events_form_id_idx").on(t.formId, t.type, t.createdAt)],
);

export type SelectFormEvent = typeof formEventsTable.$inferSelect;
export type InsertFormEvent = typeof formEventsTable.$inferInsert;
