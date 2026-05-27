import { pgTable, uuid, timestamp, text, jsonb, index } from "drizzle-orm/pg-core";
import { formsTable } from "./form";

export interface ResponseMetadata {
  ipHash?: string;
  userAgent?: string;
  durationMs?: number;
  referrer?: string;
}

export const responsesTable = pgTable(
  "responses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    formId: uuid("form_id")
      .notNull()
      .references(() => formsTable.id, { onDelete: "cascade" }),
    respondentEmail: text("respondent_email"),
    metadata: jsonb("metadata").$type<ResponseMetadata>().notNull().default({}),
    submittedAt: timestamp("submitted_at").defaultNow().notNull(),
    // Null until the respondent reaches the end (partial vs complete).
    completedAt: timestamp("completed_at"),
  },
  (t) => [index("responses_form_id_idx").on(t.formId, t.submittedAt)],
);

export type SelectResponse = typeof responsesTable.$inferSelect;
export type InsertResponse = typeof responsesTable.$inferInsert;
