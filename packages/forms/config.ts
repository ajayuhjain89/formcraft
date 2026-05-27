import { z } from "zod";

/** A selectable option for choice-based fields. */
export const optionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(200),
  value: z.string().min(1).max(200),
});
export type FieldOption = z.infer<typeof optionSchema>;

/** Hard cap on options per choice field. Above this is creator abuse. */
export const MAX_OPTIONS_PER_FIELD = 100;

/**
 * Per-field configuration. A single permissive object (stored as jsonb) whose
 * keys are interpreted per field type by the validator/renderer. Unknown keys
 * are stripped by Zod's default object behavior.
 */
export const fieldConfigSchema = z.object({
  // text
  minLength: z.number().int().nonnegative().optional(),
  maxLength: z.number().int().positive().optional(),
  regex: z.string().optional(),
  // number
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().positive().optional(),
  integer: z.boolean().optional(),
  // choice (single/multi/dropdown)
  options: z.array(optionSchema).max(MAX_OPTIONS_PER_FIELD).optional(),
  minSelections: z.number().int().nonnegative().optional(),
  maxSelections: z.number().int().positive().optional(),
  // rating
  maxRating: z.number().int().min(2).max(10).optional(),
  ratingIcon: z.enum(["star", "heart", "thumb"]).optional(),
  // date (ISO "YYYY-MM-DD")
  dateMin: z.string().optional(),
  dateMax: z.string().optional(),
});
export type FieldConfig = z.infer<typeof fieldConfigSchema>;
