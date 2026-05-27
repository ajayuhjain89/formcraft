import { z } from "zod";
import { FIELD_TYPES } from "./fieldTypes";
import { fieldConfigSchema } from "./config";
import { conditionalLogicSchema } from "./conditional";

/**
 * Canonical shape of a single form field/question. Shared by the builder
 * (save payload), the public form read, the renderer, and the validator.
 */
export const fieldDefinitionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(FIELD_TYPES),
  label: z.string().min(1, "Label is required"),
  description: z.string().nullish(),
  placeholder: z.string().nullish(),
  required: z.boolean().default(false),
  position: z.number().int().nonnegative(),
  pageIndex: z.number().int().nonnegative().default(0),
  config: fieldConfigSchema.default({}),
  conditionalLogic: conditionalLogicSchema.nullish(),
});

export type FieldDefinition = z.infer<typeof fieldDefinitionSchema>;
export type FieldDefinitionInput = z.input<typeof fieldDefinitionSchema>;
