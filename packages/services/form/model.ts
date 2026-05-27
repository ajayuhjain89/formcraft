import { z } from "zod";
import { fieldDefinitionSchema } from "@repo/forms";
import type { SelectForm, SelectFormField } from "@repo/database/schema";
import { SLUG_REGEX } from "../lib/slug";

export const visibilityEnum = z.enum(["PUBLIC", "UNLISTED", "UNPUBLISHED"]);
export type Visibility = z.infer<typeof visibilityEnum>;

export const formSettingsSchema = z
  .object({
    multiPage: z.boolean().optional(),
    showProgressBar: z.boolean().optional(),
    closeMessage: z.string().max(2000).optional(),
    redirectUrl: z.union([z.url(), z.literal("")]).optional(),
    maxResponses: z.number().int().positive().optional(),
    collectEmail: z.boolean().optional(),
    submitLabel: z.string().max(80).optional(),
  })
  .default({});

// ── Inputs ──────────────────────────────────────────────────────────────────
export const createFormInputSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  templateId: z.uuid().optional(),
});

export const updateFormInputSchema = z.object({
  formId: z.uuid(),
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  slug: z.string().min(3).max(80).regex(SLUG_REGEX, "Use lowercase letters, numbers and dashes").optional(),
  visibility: visibilityEnum.optional(),
  theme: z.string().max(40).optional(),
  settings: formSettingsSchema.optional(),
  templateCategory: z.string().max(40).nullable().optional(),
  // string sets a password, null clears it, undefined leaves unchanged
  password: z.string().min(1).max(200).nullable().optional(),
});

// Hard ceiling on field count per form. Anything past this is almost
// certainly an abuse case — a 10,000-question form would bloat both the
// builder render and the public form runner. Real questionnaires never
// exceed ~50 questions; we pick a generous round number above that.
export const MAX_FIELDS_PER_FORM = 200;

export const updateFieldsInputSchema = z.object({
  formId: z.uuid(),
  /**
   * Full snapshot of the form's fields. Use for: initial save, undo across
   * many edits, or callers that don't track diffs. Server replaces the
   * field set: anything present is upserted, anything missing is deleted.
   *
   * For high-frequency autosave during typing, prefer the `{ upserts,
   * deletes }` shape below — it avoids re-sending a 50KB payload on each
   * keystroke.
   */
  fields: z
    .array(fieldDefinitionSchema)
    .max(MAX_FIELDS_PER_FORM, `Forms can contain at most ${MAX_FIELDS_PER_FORM} fields.`)
    .optional(),
  /** Diff-style — added or modified fields. Bounded by the same cap. */
  upserts: z
    .array(fieldDefinitionSchema)
    .max(MAX_FIELDS_PER_FORM, `Forms can contain at most ${MAX_FIELDS_PER_FORM} fields.`)
    .optional(),
  /** Diff-style — ids removed since the last save. */
  deletes: z.array(z.uuid()).max(MAX_FIELDS_PER_FORM).optional(),
});

export const listFormsInputSchema = z.object({
  filter: z.enum(["active", "archived", "all"]).default("active"),
  search: z.string().max(200).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

export const formIdInputSchema = z.object({ formId: z.uuid() });
export const slugInputSchema = z.object({ slug: z.string().min(1).max(80) });
export const verifyPasswordInputSchema = z.object({
  slug: z.string().min(1).max(80),
  password: z.string().min(1).max(200),
});

// ── Outputs ─────────────────────────────────────────────────────────────────
export const formSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  slug: z.string(),
  visibility: visibilityEnum,
  theme: z.string(),
  isTemplate: z.boolean(),
  templateCategory: z.string().nullable(),
  hasPassword: z.boolean(),
  responseCount: z.number(),
  archivedAt: z.string().nullable(),
  publishedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});
export type FormSummary = z.infer<typeof formSummarySchema>;

export const formDetailSchema = formSummarySchema.extend({
  settings: formSettingsSchema,
  fields: z.array(fieldDefinitionSchema),
});
export type FormDetail = z.infer<typeof formDetailSchema>;

export const listFormsOutputSchema = z.object({
  items: z.array(formSummarySchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const publicFormSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  slug: z.string(),
  theme: z.string(),
  settings: formSettingsSchema,
  fields: z.array(fieldDefinitionSchema),
  passwordRequired: z.boolean(),
});
export type PublicForm = z.infer<typeof publicFormSchema>;

export const exploreCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  slug: z.string(),
  theme: z.string(),
  templateCategory: z.string().nullable(),
  fieldCount: z.number(),
  responseCount: z.number(),
});
export type ExploreCard = z.infer<typeof exploreCardSchema>;

export const listExploreInputSchema = z.object({
  category: z.string().max(40).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(60).default(24),
});

// ── DTO mappers (Dates → ISO strings; no tRPC transformer in use) ────────────
function iso(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

export function toFieldDTO(row: SelectFormField) {
  return {
    id: row.id,
    type: row.type,
    label: row.label,
    description: row.description,
    placeholder: row.placeholder,
    required: row.required,
    position: row.position,
    pageIndex: row.pageIndex,
    config: row.config ?? {},
    conditionalLogic: row.conditionalLogic ?? null,
  };
}

export function toFormSummary(form: SelectForm, responseCount: number): FormSummary {
  return {
    id: form.id,
    title: form.title,
    description: form.description ?? null,
    slug: form.slug,
    visibility: form.visibility,
    theme: form.theme,
    isTemplate: form.isTemplate,
    templateCategory: form.templateCategory ?? null,
    hasPassword: !!form.passwordHash,
    responseCount,
    archivedAt: iso(form.archivedAt),
    publishedAt: iso(form.publishedAt),
    createdAt: form.createdAt.toISOString(),
    updatedAt: iso(form.updatedAt),
  };
}

export function toFormDetail(
  form: SelectForm,
  fields: SelectFormField[],
  responseCount: number,
): FormDetail {
  return {
    ...toFormSummary(form, responseCount),
    settings: form.settings ?? {},
    fields: fields.map(toFieldDTO),
  };
}

export function toExploreCard(
  form: SelectForm,
  fieldCount: number,
  responseCount: number,
): ExploreCard {
  return {
    id: form.id,
    title: form.title,
    description: form.description ?? null,
    slug: form.slug,
    theme: form.theme,
    templateCategory: form.templateCategory ?? null,
    fieldCount,
    responseCount,
  };
}

export function toPublicForm(
  form: SelectForm,
  fields: SelectFormField[],
  passwordRequired: boolean,
): PublicForm {
  return {
    id: form.id,
    title: form.title,
    description: form.description ?? null,
    slug: form.slug,
    theme: form.theme,
    settings: form.settings ?? {},
    fields: passwordRequired ? [] : fields.map(toFieldDTO),
    passwordRequired,
  };
}
