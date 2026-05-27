import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import type { FieldConfig, ConditionalLogic } from "@repo/forms";
import { formsTable } from "./form";
import { fieldTypeEnum } from "./enums";

export const formFieldsTable = pgTable(
  "form_fields",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    formId: uuid("form_id")
      .notNull()
      .references(() => formsTable.id, { onDelete: "cascade" }),
    type: fieldTypeEnum("type").notNull(),
    label: text("label").notNull(),
    description: text("description"),
    placeholder: text("placeholder"),
    required: boolean("required").notNull().default(false),
    position: integer("position").notNull().default(0),
    pageIndex: integer("page_index").notNull().default(0),
    config: jsonb("config").$type<FieldConfig>().notNull().default({}),
    conditionalLogic: jsonb("conditional_logic").$type<ConditionalLogic | null>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("form_fields_form_id_idx").on(t.formId, t.position)],
);

export type SelectFormField = typeof formFieldsTable.$inferSelect;
export type InsertFormField = typeof formFieldsTable.$inferInsert;
